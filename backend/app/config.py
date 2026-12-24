"""Application settings loaded from environment variables."""

from functools import lru_cache

from pydantic import EmailStr, Field, HttpUrl, ValidationError, model_validator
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
    environment: str = "development"

    database_url: str = Field(min_length=1, repr=False)
    database_schema: str | None = Field(default=None, pattern=r"^[a-z_][a-z0-9_]{0,62}$")
    test_database_url: str | None = Field(default=None, repr=False)

    jwt_secret: str = Field(min_length=1, repr=False)
    jwt_algorithm: str = "HS256"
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
    #: Wall-clock limit for one provider call, in seconds.
    llm_timeout_seconds: float = Field(default=30.0, gt=0, allow_inf_nan=False)
    #: Upper bound on the rendered prompt; longer input is rejected, not truncated.
    llm_max_prompt_chars: int = Field(default=20_000, gt=0)

    @property
    def deployed(self) -> bool:
        return self.vercel or self.environment.lower() not in {"development", "test"}

    @property
    def secure_session_cookie(self) -> bool:
        return self.deployed

    @model_validator(mode="after")
    def check_deployment_settings(self):
        if self.deployed and (
            len(self.jwt_secret.encode()) < 32
            or self.jwt_secret == "tenor-local-development-only-change-before-deploying"
        ):
            raise ValueError("Set a unique JWT_SECRET of at least 32 bytes.")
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
