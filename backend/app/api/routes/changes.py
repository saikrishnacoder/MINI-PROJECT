"""Project-scoped change proposals, impact reports, review, and application."""

import uuid
from contextlib import contextmanager

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_role
from app.db import get_session
from app.models.users import ProjectMember, User
from app.schemas.changes import (
    AnalyzeChange,
    ApplyChange,
    ChangeResponse,
    ChangeSummary,
    NewChange,
    ReviewChange,
    RunResponse,
    UpdateChange,
)
from app.services import architecture, requirements
from app.services import changes as service

router = APIRouter(prefix="/projects/{project_id}/changes", tags=["changes"])
member = require_project_role(minimum_role="viewer")
editor = require_project_role(minimum_role="editor")
approver = require_project_role(minimum_role="approver")


@contextmanager
def change_errors():
    try:
        yield
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except (
        service.ChangeConflict,
        architecture.ArchitectureConflict,
        requirements.VersionConflict,
    ) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except service.InvalidProposal as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("")
def list_changes(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[ChangeSummary]:
    return service.list_changes(session, project_id)


@router.post("", status_code=201)
def create_change(
    project_id: uuid.UUID,
    payload: NewChange,
    membership: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.create_change(session, project_id, membership.user_id, payload)
        return service.change_response(session, change)


@router.get("/{change_id}")
def get_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        return service.change_response(session, service.get_change(session, project_id, change_id))


@router.get("/{change_id}/impact-runs")
def list_impact_runs(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[RunResponse]:
    with change_errors():
        return service.list_runs(session, service.get_change(session, project_id, change_id))


@router.patch("/{change_id}")
def update_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: UpdateChange,
    _membership: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.update_change(session, project_id, change_id, payload)
        return service.change_response(session, change)


@router.post("/{change_id}/analyze")
def analyze_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: AnalyzeChange,
    _membership: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.analyze_change(session, project_id, change_id, payload.expected_revision)
        return service.change_response(session, change)


@router.post("/{change_id}/review")
def review_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: ReviewChange,
    membership: ProjectMember = Depends(approver),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.review_change(session, project_id, change_id, membership.user_id, payload)
        return service.change_response(session, change)


@router.post("/{change_id}/apply")
def apply_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: ApplyChange,
    _membership: ProjectMember = Depends(approver),
    actor: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.apply_change(session, project_id, change_id, actor, payload.expected_hash)
        return service.change_response(session, change)
