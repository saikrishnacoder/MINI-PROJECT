"""Application settings loaded from environment variables."""

from functools import lru_cache
from typing import Literal
from urllib.parse import urlsplit

from pydantic import EmailStr, Field, HttpUrl, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration, sourced from the environment and `backend/.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        hide_input_in_errors=True,
    )

    app_name: str = "Tenor API"
    environment: str = "production"

    database_url: str = Field(min_length=1, repr=False)
    database_schema: str | None = Field(default=None, pattern=r"^[a-z_][a-z0-9_]{0,62}$")
    database_pool_size: int = Field(default=5, ge=1)
    database_pool_overflow: int = Field(default=10, ge=0)
    test_database_url: str | None = Field(default=None, repr=False)

    jwt_secret: str = Field(min_length=1, repr=False)
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_minutes: int = Field(default=30, gt=0)
    auth_attempts_per_minute: int = Field(default=30, gt=0)
    project_ai_per_minute: int = Field(default=12, ge=1, le=120)
    slow_request_ms: int = Field(default=500, gt=0)
    analytics_enabled: bool = False
    invitation_site_url: HttpUrl | None = None
    invitation_from: EmailStr | None = None
    invitation_smtp_host: str = ""
    invitation_smtp_port: int = Field(default=587, gt=0, le=65535)
    invitation_smtp_starttls: bool = True
    invitation_smtp_user: str = ""
    invitation_smtp_password: str = Field(default="", repr=False)
    vercel: bool = False
    upstash_redis_rest_url: str = Field(default="", repr=False)
    upstash_redis_rest_token: str = Field(default="", repr=False)

    cors_origins: list[str] = ["http://localhost:5173"]

    #: Tests and CI use "fake". Live providers include Gemini, Groq, OpenAI and Anthropic.
    llm_provider: str = "fake"
    llm_api_key: str = Field(default="", repr=False)
    groq_api_key: str = Field(default="", repr=False)
    gemini_api_key: str = Field(default="", repr=False)
    llm_model: str = ""
    llm_base_url: str = ""
    #: HTTP timeout budget in seconds, shared with any transport retry.
    llm_timeout_seconds: float = Field(default=30.0, gt=0, allow_inf_nan=False)
    #: Upper bound on the rendered prompt; longer input is rejected, not truncated.
    llm_max_prompt_chars: int = Field(default=20_000, gt=0)

    @field_validator("environment", "llm_provider", mode="before")
    @classmethod
    def normalize_runtime_labels(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @property
    def deployed(self) -> bool:
        return self.vercel or self.environment.lower() not in {"development", "test"}

    @property
    def secure_session_cookie(self) -> bool:
        return self.deployed

    @model_validator(mode="after")
    def check_deployment_settings(self):
        if self.environment not in {"development", "test", "staging", "production"}:
            raise ValueError("Set ENVIRONMENT to development, test, staging or production.")
        if self.llm_provider not in {"fake", "openai", "anthropic", "gemini", "groq"}:
            raise ValueError("Set LLM_PROVIDER to fake, openai, anthropic, gemini or groq.")
        if self.deployed and (
            len(self.jwt_secret.encode()) < 32
            or self.jwt_secret == "tenor-local-development-only-change-before-deploying"
        ):
            raise ValueError("Set a unique JWT_SECRET of at least 32 bytes.")
        if self.llm_provider == "fake" and (
            self.environment.lower() == "production"
            or (self.deployed and "llm_provider" not in self.model_fields_set)
        ):
            raise ValueError(
                "Production requires a live LLM_PROVIDER; deployed non-production "
                "environments must select their provider explicitly."
            )
        if self.deployed and self.llm_provider != "fake":
            credentials = {
                "openai": ("LLM_API_KEY", self.llm_api_key),
                "anthropic": ("LLM_API_KEY", self.llm_api_key),
                "gemini": ("GEMINI_API_KEY", self.gemini_api_key),
                "groq": ("GROQ_API_KEY", self.groq_api_key),
            }
            credential = credentials.get(self.llm_provider)
            if credential is None:
                raise ValueError("Set LLM_PROVIDER to a supported live provider.")
            name, value = credential
            if not value.strip():
                raise ValueError(f"Set {name} for the selected LLM_PROVIDER.")
            if self.llm_provider in {"openai", "anthropic"} and not self.llm_model.strip():
                raise ValueError(f"Set LLM_MODEL for the selected {self.llm_provider} provider.")
        if self.deployed:
            # A same-origin deployment needs no CORS exception for a local dev server.
            if "cors_origins" not in self.model_fields_set:
                self.cors_origins = []
            if self.invitation_site_url and self.invitation_site_url.scheme != "https":
                raise ValueError("Use an HTTPS invitation origin for deployed environments.")
        if self.invitation_site_url and (
            self.invitation_site_url.username
            or self.invitation_site_url.password
            or self.invitation_site_url.query
            or self.invitation_site_url.fragment
            or self.invitation_site_url.path != "/"
        ):
            raise ValueError("Set INVITATION_SITE_URL to a site origin without a path.")
        if "*" in self.cors_origins:
            raise ValueError("Use explicit trusted CORS origins for browser sessions.")
        for origin in self.cors_origins:
            try:
                parsed = urlsplit(origin)
                hostname, port = parsed.hostname, parsed.port
            except ValueError as exc:
                raise ValueError("Set each CORS_ORIGINS entry to a valid origin.") from exc
            if (
                parsed.scheme not in {"http", "https"}
                or not hostname
                or (port is not None and not 1 <= port <= 65535)
                or parsed.username is not None
                or parsed.password is not None
                or parsed.path
                or parsed.query
                or parsed.fragment
                or origin != f"{parsed.scheme}://{parsed.netloc}"
            ):
                raise ValueError("Set each CORS_ORIGINS entry to an exact scheme-and-host origin.")
            if self.deployed and parsed.scheme != "https":
                raise ValueError("Use HTTPS for deployed CORS_ORIGINS entries.")
        if self.deployed and self.llm_base_url:
            try:
                provider_url = urlsplit(self.llm_base_url)
                hostname, port = provider_url.hostname, provider_url.port
            except ValueError as exc:
                raise ValueError("Set LLM_BASE_URL to a valid HTTPS provider URL.") from exc
            if (
                provider_url.scheme != "https"
                or not hostname
                or (port is not None and not 1 <= port <= 65535)
                or provider_url.username is not None
                or provider_url.password is not None
                or provider_url.query
                or provider_url.fragment
                or "?" in self.llm_base_url
                or "#" in self.llm_base_url
            ):
                raise ValueError(
                    "Use an HTTPS LLM_BASE_URL without embedded credentials, query or fragment."
                )
        if self.invitation_smtp_host and not (self.invitation_from and self.invitation_site_url):
            raise ValueError("Set INVITATION_FROM and INVITATION_SITE_URL to send invitations.")
        if self.invitation_smtp_user and not self.invitation_smtp_starttls:
            raise ValueError("SMTP authentication requires STARTTLS.")
        return self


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
