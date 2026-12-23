"""Shared pytest fixtures: one clean schema per session, rollback per test."""

import os
from collections.abc import Generator
from pathlib import Path
from uuid import uuid4

import pytest
from database_safety import test_target, verify_connection
from dotenv import dotenv_values
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema, DropSchema

BACKEND_DIR = Path(__file__).resolve().parents[1]
_FALLBACK_DATABASE_URL = "postgresql+psycopg://tenor:tenor@127.0.0.1:5432/tenor"


def _ensure_database(url: URL) -> None:
    """Create the test database on first run instead of relying on external setup."""
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as connection:
            exists = connection.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"), {"name": url.database}
            ).scalar()
            if not exists:
                name = connection.dialect.identifier_preparer.quote_identifier(url.database)
                connection.exec_driver_sql(f"CREATE DATABASE {name}")
    finally:
        admin.dispose()


# Settings are required at import time, so point the tests at the throwaway test
# database before app.config is imported: the app engine created by app.db is built
# from DATABASE_URL, and the TestClient-based suites must never write to the real
# database. Real deployments still read the environment untouched.
_env = {**dotenv_values(BACKEND_DIR / ".env"), **os.environ}
_target = test_target(
    _env.get("DATABASE_URL") or _FALLBACK_DATABASE_URL, _env.get("TEST_DATABASE_URL")
)
_schema = f"pytest_{uuid4().hex}"
# Direct SQLAlchemy engines used by some tests must also see the isolated schema.
_TEST_DATABASE_URL = _target.update_query_dict(
    {"options": f"-csearch_path={_schema}"}
).render_as_string(hide_password=False)
os.environ["DATABASE_SCHEMA"] = _schema
os.environ["TEST_DATABASE_URL"] = _TEST_DATABASE_URL
os.environ["DATABASE_URL"] = _TEST_DATABASE_URL
# Even workspaces configured for live AI must run the test suite offline.
os.environ["LLM_PROVIDER"] = "fake"
os.environ["ENVIRONMENT"] = "test"
os.environ["VERCEL"] = "0"
# Never deliver registration or reset mail to an operator's configured provider.
os.environ["INVITATION_SMTP_HOST"] = ""
os.environ["INVITATION_SMTP_USER"] = ""
os.environ["INVITATION_SMTP_PASSWORD"] = ""
os.environ["UPSTASH_REDIS_REST_URL"] = ""
os.environ["UPSTASH_REDIS_REST_TOKEN"] = ""
os.environ.setdefault("JWT_SECRET", "test-only-secret-never-used-in-production")
os.environ.setdefault("AUTH_ATTEMPTS_PER_MINUTE", "10000")

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402

from app.db import Base  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def engine() -> Generator[Engine, None, None]:
    """Build the schema from the Alembic migrations, once per session.

    Running the migrations instead of ``Base.metadata.create_all`` means the
    database triggers from the append-only revision exist in tests too. It is
    autouse because the TestClient-based suites talk to the same database through
    the app's own engine and must not depend on another test having run first.
    """
    _ensure_database(_target)
    test_engine = create_engine(_TEST_DATABASE_URL)
    with test_engine.begin() as connection:
        verify_connection(connection, _target.database)
        connection.execute(CreateSchema(_schema))
    try:
        alembic_config = Config(str(BACKEND_DIR / "alembic.ini"))
        alembic_config.attributes["database_url"] = _TEST_DATABASE_URL
        command.upgrade(alembic_config, "head")
        yield test_engine
    finally:
        with test_engine.begin() as connection:
            verify_connection(connection, _target.database, _schema)
            connection.execute(DropSchema(_schema, cascade=True))
        test_engine.dispose()


@pytest.fixture(scope="module", autouse=True)
def clean_database(engine: Engine) -> Generator[None, None, None]:
    """Remove committed rows between modules.

    Requests made with ``TestClient`` commit for real, so without this a module
    would see rows left by an earlier one. Tests inside a module may share the
    users their module-scoped fixtures register.
    """
    yield
    tables = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        verify_connection(connection, _target.database, _schema)
        connection.execute(text(f"TRUNCATE TABLE {tables} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db_session(engine: Engine) -> Generator[Session, None, None]:
    """Yield a session inside an outer transaction that is always rolled back."""
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()
