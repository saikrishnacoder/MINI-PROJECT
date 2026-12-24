"""Explicit, cookie-free browser reports with no arbitrary text or diagnostic uploads."""

import logging
from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field

from app.api.deps import require_browser_header

router = APIRouter(tags=["support"])
logger = logging.getLogger(__name__)


class BrowserReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    area: Literal["public", "sign-in", "account", "projects", "shared", "other"]
    category: Literal["asset", "render", "network", "route"]
    release: str = Field(pattern=r"^(?:[0-9a-f]{40}|local)$")


class ReportReceipt(BaseModel):
    support_id: str


@router.post("/error-reports", status_code=202, dependencies=[Depends(require_browser_header)])
def report_error(report: BrowserReport, request: Request) -> ReportReceipt:
    """Log only fixed categories and validated release identifiers."""
    logger.warning(
        "Browser report id=%s area=%s category=%s web_release=%s api_release=%s",
        request.state.request_id,
        report.area,
        report.category,
        report.release,
        request.state.release,
    )
    return ReportReceipt(support_id=request.state.request_id[:12])
