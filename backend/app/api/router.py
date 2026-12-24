"""Top-level router that mounts every feature router."""

from fastapi import APIRouter

from app.api.routes import (
    account_map,
    ai,
    analytics,
    architecture,
    audit,
    auth,
    baselines,
    changes,
    clarifications,
    error_reports,
    estimates,
    health,
    intake,
    invitations,
    projects,
    prototypes,
    releases,
    requirements,
    trial,
    work_plan,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(error_reports.router)
api_router.include_router(auth.router)
api_router.include_router(account_map.router)
api_router.include_router(analytics.router)
api_router.include_router(trial.router)
api_router.include_router(projects.router)
api_router.include_router(invitations.router)
api_router.include_router(requirements.router)
api_router.include_router(clarifications.router)
api_router.include_router(baselines.router)
api_router.include_router(architecture.router)
api_router.include_router(prototypes.router)
api_router.include_router(prototypes.guest_router)
api_router.include_router(estimates.router)
api_router.include_router(audit.router)
api_router.include_router(changes.router)
api_router.include_router(ai.router)
api_router.include_router(intake.router)
api_router.include_router(work_plan.router)
api_router.include_router(releases.router)
