"""Optional aggregate engagement signals for the deployment's log collector."""

import logging
from typing import Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import UUID4, BaseModel, ConfigDict, field_validator

from app.api.deps import require_browser_header
from app.config import get_settings
from app.services.idea_analytics import PUBLIC_IDEA_SLUGS

router = APIRouter(prefix="/analytics", tags=["analytics"])
logger = logging.getLogger("uvicorn.error")


class Event(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: Literal[
        "home_viewed",
        "trial_viewed",
        "trial_audit_run",
        "trial_impact_viewed",
        "project_created",
        "map_opened",
        "map_local_save_succeeded",
        "map_local_save_failed",
        "map_account_save_started",
        "map_account_save_succeeded",
        "map_account_save_failed",
        "guided_project_creation_started",
        "onboarding_checklist_viewed",
        "onboarding_checklist_dismissed",
        "onboarding_tour_started",
        "onboarding_tour_dismissed",
        "onboarding_tour_completed",
        "onboarding_step_opened",
    ]


class PilotEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: Literal[
        "pilot_demo_opened",
        "pilot_demo_toggled",
        "pilot_project_created",
        "pilot_first_baseline_sealed",
        "pilot_first_impact_opened",
        "pilot_first_impact_reviewed",
        "pilot_change_summary_copied",
    ]
    pilot_run: UUID4


class IdeaEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: Literal["idea_viewed", "idea_editable_brief_opened", "idea_brief_started"]
    idea: str

    @field_validator("idea")
    @classmethod
    def require_public_idea(cls, idea: str) -> str:
        if idea not in PUBLIC_IDEA_SLUGS:
            raise ValueError("Unknown public idea")
        return idea


@router.post("/events", status_code=204, dependencies=[Depends(require_browser_header)])
def record_event(event: Event | PilotEvent | IdeaEvent, request: Request) -> Response:
    if get_settings().analytics_enabled and request.headers.get("Sec-GPC") != "1":
        if isinstance(event, PilotEvent):
            logger.info("tenor_pilot event=%s run=%s", event.event, event.pilot_run)
        elif isinstance(event, IdeaEvent):
            logger.info("tenor_idea event=%s idea=%s", event.event, event.idea)
        else:
            logger.info("tenor_engagement event=%s", event.event)
    return Response(status_code=204)
