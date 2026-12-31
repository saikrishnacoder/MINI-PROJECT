"""Database engine and session dependency."""

from collections.abc import Generator

from sqlalchemy import MetaData, create_engine, event, text
from sqlalchemy.engine import URL, Connection, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings

NAMING_CONVENTION = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    """Base class for SQLAlchemy 2.0 mappings."""

    metadata = MetaData(naming_convention=NAMING_CONVENTION)


def postgres_url(value: str) -> URL:
    """Use the installed psycopg driver with standard provider connection URLs."""
    url = make_url(value)
    if url.drivername in {"postgres", "postgresql"}:
        return url.set(drivername="postgresql+psycopg")
    return url


def set_local_schema(connection: Connection, schema: str) -> None:
    name = connection.dialect.identifier_preparer.quote_identifier(schema)
    connection.execute(text(f"SET LOCAL search_path TO {name}"))


settings = get_settings()
url = postgres_url(settings.database_url)
# Bound connection and pool waits during outages, respecting provider URL settings.
connect_args = {} if "connect_timeout" in url.query else {"connect_timeout": 5}
if url.port == 6543 and (url.host or "").endswith((".supabase.com", ".supabase.co")):
    # Supavisor owns the pool in transaction mode and does not support prepared statements.
    engine = create_engine(
        url, poolclass=NullPool, connect_args={**connect_args, "prepare_threshold": None}
    )
else:
    engine = create_engine(
        url,
        pool_pre_ping=True,
        pool_timeout=5,
        pool_size=settings.database_pool_size,
        max_overflow=settings.database_pool_overflow,
        connect_args=connect_args,
    )

if settings.database_schema:
    schema = settings.database_schema

    @event.listens_for(engine, "begin")
    def select_application_schema(connection: Connection) -> None:
        set_local_schema(connection, schema)


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_session() -> Generator[Session, None, None]:
    """Yield a transaction that API dependencies close before sending the response."""
    session = SessionLocal()
    try:
        yield session
        if session.in_transaction():
            session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
