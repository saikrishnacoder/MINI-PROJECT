"""Optional aggregate engagement signals for the deployment's log collector."""

import logging
from typing import Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict

from app.api.deps import require_browser_header
from app.config import get_settings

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
    ]


@router.post("/events", status_code=204, dependencies=[Depends(require_browser_header)])
def record_event(event: Event, request: Request) -> Response:
    if get_settings().analytics_enabled and request.headers.get("Sec-GPC") != "1":
        logger.info("tenor_engagement event=%s", event.event)
    return Response(status_code=204)
