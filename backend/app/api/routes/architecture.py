"""Membership-scoped architecture revisions, diagrams and coverage."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.architecture import ArchitectureRevision
from app.models.users import ProjectMember
from app.schemas.architecture import (
    ArchitectureModel,
    CoverageResponse,
    DiagramView,
    RevisionResponse,
    RevisionSummary,
    SaveArchitectureRevision,
)
from app.services import architecture as service
from app.services import trial_design

router = APIRouter(prefix="/projects/{project_id}/architecture/revisions", tags=["architecture"])
member = require_project_role(minimum_role="viewer")
approver = require_project_role(minimum_role="approver")


@router.get("")
def list_revisions(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[RevisionSummary]:
    try:
        return [
            RevisionSummary.model_validate(revision)
            for revision in service.list_revisions(session, project_id, baseline_id)
        ]
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.ArchitectureConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("")
def save_revision(
    project_id: uuid.UUID,
    payload: SaveArchitectureRevision,
    membership: ProjectMember = Depends(approver),
    session: Session = Depends(get_session),
) -> RevisionResponse:
    try:
        revision = service.save_revision(session, project_id, membership.user_id, payload)
        return RevisionResponse.model_validate(revision)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.ArchitectureConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except service.InvalidTraceTarget as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def _revision(
    project_id: uuid.UUID,
    revision_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ArchitectureRevision:
    try:
        return service.get_revision(session, project_id, revision_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/trial-draft")
def get_trial_architecture_draft(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ArchitectureModel:
    try:
        return trial_design.draft_architecture(session, project_id, baseline_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (service.ArchitectureConflict, trial_design.TrialDraftUnavailable) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/{revision_id}")
def get_revision(revision: ArchitectureRevision = Depends(_revision)) -> RevisionResponse:
    return RevisionResponse.model_validate(revision)


@router.get("/{revision_id}/coverage")
def get_coverage(
    revision: ArchitectureRevision = Depends(_revision),
    session: Session = Depends(get_session),
) -> CoverageResponse:
    return service.get_coverage(session, revision)


@router.get("/{revision_id}/mermaid")
def get_mermaid(
    view: DiagramView = "technical",
    revision: ArchitectureRevision = Depends(_revision),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    return {"source": service.project_mermaid(session, revision, view)}
