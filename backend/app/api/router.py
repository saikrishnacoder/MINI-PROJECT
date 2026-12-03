"""Top-level router that mounts every feature router."""

from fastapi import APIRouter

from app.api.routes import ai, auth, health, intake, projects, requirements

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(projects.router)
api_router.include_router(requirements.router)
api_router.include_router(ai.router)
api_router.include_router(intake.router)
