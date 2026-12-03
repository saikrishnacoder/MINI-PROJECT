"""Shared pytest fixtures: one clean schema per session, rollback per test."""

import os
from collections.abc import Generator
from pathlib import Path

import pytest

# Settings are required at import time, so point the tests at the compose database
# before app.config is imported. Real deployments still read the environment.
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://tenor:tenor@127.0.0.1:5432/tenor")
os.environ.setdefault(
    "TEST_DATABASE_URL", "postgresql+psycopg://tenor:tenor@127.0.0.1:5432/tenor_test"
)
os.environ.setdefault("JWT_SECRET", "test-only-secret")

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from sqlalchemy import Engine, create_engine, text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import Base  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def engine() -> Generator[Engine, None, None]:
    """Build the schema from the Alembic migrations, once per session.

    Running the migrations instead of ``Base.metadata.create_all`` means the
    database triggers from the append-only revision exist in tests too.
    """
    settings = get_settings()
    test_engine = create_engine(settings.test_database_url or settings.database_url)

    Base.metadata.drop_all(test_engine)
    with test_engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
        connection.execute(text("DROP FUNCTION IF EXISTS reject_append_only_mutation()"))

    alembic_config = Config(str(BACKEND_DIR / "alembic.ini"))
    alembic_config.attributes["database_url"] = str(test_engine.url)
    command.upgrade(alembic_config, "head")

    yield test_engine

    test_engine.dispose()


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
