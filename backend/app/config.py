"""Application settings loaded from environment variables."""

from functools import lru_cache

from pydantic import Field, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration, sourced from the environment and `backend/.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Tenor API"
    environment: str = "development"

    database_url: str = Field(min_length=1)
    test_database_url: str | None = None

    jwt_secret: str = Field(min_length=1)
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30

    cors_origins: list[str] = ["http://localhost:5173"]

    #: "fake", "openai" or "anthropic". Tests and CI run against "fake".
    llm_provider: str = "fake"
    llm_api_key: str = ""
    llm_model: str = ""
    llm_base_url: str = ""
    #: Wall-clock limit for one provider call, in seconds.
    llm_timeout_seconds: float = 30.0
    #: Upper bound on the rendered prompt; longer input is rejected, not truncated.
    llm_max_prompt_chars: int = 20_000


@lru_cache
def get_settings() -> Settings:
    """Return cached settings, failing fast with an actionable message."""
    try:
        return Settings()
    except ValidationError as exc:
        missing = sorted(
            {str(error["loc"][0]).upper() for error in exc.errors() if error["type"] == "missing"}
        )
        if missing:
            raise RuntimeError(
                "Missing required environment variable(s): "
                + ", ".join(missing)
                + ". Copy backend/.env.example to backend/.env and set them."
            ) from exc
        raise
