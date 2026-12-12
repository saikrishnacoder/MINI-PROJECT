"""Read planning evidence and edit estimates for an approved baseline."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.users import Project, ProjectMember
from app.schemas.estimates import BaselinePlanningResponse, SaveBaselineEstimate
from app.services.architecture import ArchitectureConflict
from app.services.estimates import EstimateConflict, planning_report, save_estimate

router = APIRouter(prefix="/projects/{project_id}/estimates", tags=["estimates"])
viewer = require_project_role(minimum_role="viewer")
editor = require_project_role(minimum_role="editor")


@router.get("/{baseline_id}")
def read_baseline_estimate(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> BaselinePlanningResponse:
    project = session.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    try:
        return planning_report(session, project, baseline_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ArchitectureConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.put("/{baseline_id}")
def write_baseline_estimate(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    payload: SaveBaselineEstimate,
    _member: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> BaselinePlanningResponse:
    try:
        return save_estimate(session, project_id, baseline_id, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ArchitectureConflict, EstimateConflict) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
