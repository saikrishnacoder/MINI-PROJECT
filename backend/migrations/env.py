"""Alembic environment."""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

from app.config import get_settings
from app.db import postgres_url
from app.models import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name, disable_existing_loggers=False)

settings = get_settings()
url = postgres_url(config.attributes.get("database_url") or settings.database_url)
options = {"version_table_schema": settings.database_schema} if settings.database_schema else {}
target_metadata = Base.metadata


def include_name(name: str | None, type_: str, _parent_names: dict[str, str | None]) -> bool:
    # Reflection through the private schema's search path omits the schema name.
    # Alembic's own version table is excluded from application schema comparisons.
    return type_ != "table" or name != "alembic_version"


def run_migrations_offline() -> None:
    """Run migrations without a database connection."""
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        **options,
    )

    with context.begin_transaction():
        select_schema()
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations against a live database connection."""
    connectable = create_engine(url, poolclass=pool.NullPool)

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_name=include_name,
            **options,
        )

        with context.begin_transaction():
            select_schema()
            context.run_migrations()


def select_schema() -> None:
    if settings.database_schema:
        # Settings restrict the value to a Postgres identifier.
        context.execute(f'CREATE SCHEMA IF NOT EXISTS "{settings.database_schema}"')
        context.execute(f'SET LOCAL search_path TO "{settings.database_schema}"')


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
