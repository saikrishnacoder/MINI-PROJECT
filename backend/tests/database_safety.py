"""Keep pytest's database operations separate from application data."""

import re

from sqlalchemy import Connection, text
from sqlalchemy.engine import URL, make_url


def test_target(application: str, explicit: str | None) -> URL:
    base = make_url(application)
    target = make_url(explicit) if explicit else base.set(database=f"{base.database}_test")
    if (
        target.drivername not in {"postgresql", "postgres", "postgresql+psycopg"}
        or target.host not in {"localhost", "127.0.0.1", "::1"}
        or target.query
        or not base.database
        or not re.fullmatch(r"[a-zA-Z_][a-zA-Z_0-9]{0,57}_test", target.database or "")
        or target.database == base.database
    ):
        raise ValueError(
            "Unsafe TEST_DATABASE_URL. Use a separate local PostgreSQL database ending "
            "in _test, without connection overrides."
        )
    return target.set(drivername="postgresql+psycopg")


def verify_connection(connection: Connection, database: str, schema: str | None = None) -> None:
    actual_db, actual_schema = connection.execute(
        text("SELECT current_database(), current_schema()")
    ).one()
    if actual_db != database or (schema is not None and actual_schema != schema):
        raise RuntimeError("Refusing to modify an unexpected database or schema.")
