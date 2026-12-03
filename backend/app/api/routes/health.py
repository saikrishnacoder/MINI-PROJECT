"""Liveness endpoint."""

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    """Shape of the health response."""

    status: str
    service: str


@router.get("/health", response_model=HealthResponse)
def read_health() -> HealthResponse:
    """Report that the API process is up."""
    return HealthResponse(status="ok", service="tenor-api")
