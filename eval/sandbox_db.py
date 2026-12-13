"""Create and remove a new local PostgreSQL database for each benchmark run."""

import os
import uuid
from contextlib import contextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

BACKEND = Path(__file__).resolve().parents[1] / "backend"


class MissingProviderKey(ValueError):
    """The selected live provider requires a backend key."""


@contextmanager
def isolated_database(provider: str):
    from app.config import Settings, get_settings

    settings = Settings(_env_file=BACKEND / ".env")
    active_provider = settings.llm_provider if provider == "configured" else provider
    if active_provider == "groq" and not settings.groq_api_key.strip():
        raise MissingProviderKey(
            "Set GROQ_API_KEY in backend/.env or the backend environment."
        )
    if active_provider == "gemini" and not settings.gemini_api_key.strip():
        raise MissingProviderKey(
            "Set GEMINI_API_KEY in backend/.env or the backend environment."
        )
    base = make_url(settings.database_url)
    if base.host not in {
        "localhost",
        "127.0.0.1",
        "::1",
    } or not base.drivername.startswith("postgresql"):
        raise ValueError("Evaluation requires a local PostgreSQL connection.")
    if base.query:
        raise ValueError(
            "Use a direct local PostgreSQL URL without connection overrides."
        )
    name = f"tenor_eval_{uuid.uuid4().hex}"
    target = base.set(database=name).render_as_string(hide_password=False)
    admin = create_engine(base.set(database="postgres"), isolation_level="AUTOCOMMIT")
    previous = {key: os.environ.get(key) for key in ("DATABASE_URL", "LLM_PROVIDER")}
    try:
        with admin.connect() as connection:
            connection.execute(text(f'CREATE DATABASE "{name}"'))
        try:
            os.environ["DATABASE_URL"] = target
            os.environ["LLM_PROVIDER"] = active_provider
            get_settings.cache_clear()
            config = Config(str(BACKEND / "alembic.ini"))
            config.attributes["database_url"] = target.replace("%", "%%")
            config.set_main_option("script_location", str(BACKEND / "migrations"))
            command.upgrade(config, "head")

            from app.db import SessionLocal, engine

            try:
                yield SessionLocal, get_settings()
            finally:
                engine.dispose()
        finally:
            with admin.connect() as connection:
                connection.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
    finally:
        for key, value in previous.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        get_settings.cache_clear()
        admin.dispose()
