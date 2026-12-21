"""Shared pytest fixtures: one clean schema per session, rollback per test."""

import contextlib
import os
import re
from collections.abc import Generator
from pathlib import Path

import pytest
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.orm import Session

BACKEND_DIR = Path(__file__).resolve().parents[1]
_FALLBACK_DATABASE_URL = "postgresql+psycopg://tenor:tenor@127.0.0.1:5432/tenor"


def _testing_database_url() -> str:
    """The throwaway database the suite owns: TEST_DATABASE_URL, else <database>_test."""
    explicit = os.environ.get("TEST_DATABASE_URL")
    base = make_url(os.environ.get("DATABASE_URL") or _FALLBACK_DATABASE_URL)
    target = make_url(explicit) if explicit else base.set(database=f"{base.database}_test")
    if (
        not base.database
        or target.database == base.database
        or not re.fullmatch(r"[A-Za-z0-9_-]{1,58}_test", target.database or "")
    ):
        raise pytest.UsageError("Use a separate disposable database with a name ending in _test")
    return target.render_as_string(hide_password=False)


def _ensure_database(url: URL) -> None:
    """Create the test database on first run instead of relying on external setup."""
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as connection:
            exists = connection.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"), {"name": url.database}
            ).scalar()
            if not exists:
                with contextlib.suppress(ProgrammingError):  # lost a race to another run
                    connection.execute(text(f'CREATE DATABASE "{url.database}"'))
    finally:
        admin.dispose()


# Settings are required at import time, so point the tests at the throwaway test
# database before app.config is imported: the app engine created by app.db is built
# from DATABASE_URL, and the TestClient-based suites must never write to the real
# database. Real deployments still read the environment untouched.
_TEST_DATABASE_URL = _testing_database_url()
_ensure_database(make_url(_TEST_DATABASE_URL))
os.environ["TEST_DATABASE_URL"] = _TEST_DATABASE_URL
os.environ["DATABASE_URL"] = _TEST_DATABASE_URL
# Even workspaces configured for live AI must run the test suite offline.
os.environ["LLM_PROVIDER"] = "fake"
os.environ["ENVIRONMENT"] = "test"
os.environ["VERCEL"] = "0"
os.environ["UPSTASH_REDIS_REST_URL"] = ""
os.environ["UPSTASH_REDIS_REST_TOKEN"] = ""
os.environ.setdefault("JWT_SECRET", "test-only-secret-for-isolated-tenor-tests")
os.environ.setdefault("AUTH_ATTEMPTS_PER_MINUTE", "10000")

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import Base  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def engine() -> Generator[Engine, None, None]:
    """Build the schema from the Alembic migrations, once per session.

    Running the migrations instead of ``Base.metadata.create_all`` means the
    database triggers from the append-only revision exist in tests too. It is
    autouse because the TestClient-based suites talk to the same database through
    the app's own engine and must not depend on another test having run first.
    """
    settings = get_settings()
    test_engine = create_engine(settings.test_database_url or settings.database_url)

    with test_engine.begin() as connection:
        if (
            connection.scalar(text("SELECT current_database()"))
            != make_url(_TEST_DATABASE_URL).database
        ):
            raise pytest.UsageError("Connected database does not match the requested test database")
        Base.metadata.drop_all(connection)
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
        connection.execute(text("DROP FUNCTION IF EXISTS reject_append_only_mutation()"))
        connection.execute(text("DROP FUNCTION IF EXISTS check_sealed_baseline_membership()"))

    alembic_config = Config(str(BACKEND_DIR / "alembic.ini"))
    alembic_config.attributes["database_url"] = test_engine.url.render_as_string(
        hide_password=False
    )
    command.upgrade(alembic_config, "head")

    yield test_engine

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
