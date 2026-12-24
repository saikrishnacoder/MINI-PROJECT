"""Separate process liveness and database readiness probes."""

from fastapi import APIRouter, Response
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db import engine

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    """Shape of the health response."""

    status: str
    service: str


@router.get("/health", response_model=HealthResponse)
def read_health() -> HealthResponse:
    """Report that the API process is up."""
    return HealthResponse(status="ok", service="tenor-api")


@router.get(
    "/ready",
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse, "description": "Storage unavailable"}},
)
def read_readiness(response: Response) -> HealthResponse:
    """Check the application role can query the core schema without reading user data."""
    try:
        with engine.begin() as connection:
            connection.execute(text("SET LOCAL statement_timeout = '2s'"))
            connection.execute(
                text(
                    "SELECT u.id, u.email_verified_at, p.id, q.admissions, s.id, c.purpose, a.kind "
                    "FROM users u, projects p, trial_quotas q, auth_sessions s, auth_codes c, "
                    "auth_activity a LIMIT 0"
                )
            )
    except SQLAlchemyError:
        response.status_code = 503
        response.headers["Retry-After"] = "10"
        return HealthResponse(status="unavailable", service="tenor-api")
    return HealthResponse(status="ready", service="tenor-api")
