"""Workspace prototype routes for one reviewed architecture revision."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.users import ProjectMember
from app.schemas.prototypes import (
    PrototypeIssueDetail,
    PrototypeIssueState,
    PrototypeIssueSummary,
    PrototypeResponse,
    RecordPrototypeRetest,
    ReportPrototypeIssue,
    SavePrototype,
)
from app.services import prototype_issues
from app.services.architecture import ArchitectureConflict
from app.services.prototypes import (
    InvalidPrototypeTrace,
    PrototypeConflict,
    read_prototype,
    save_prototype,
)

router = APIRouter(prefix="/projects/{project_id}/prototypes", tags=["prototypes"])
viewer = require_project_role(minimum_role="viewer")
editor = require_project_role(minimum_role="editor")


@router.get("/issues/{issue_id}")
def read_issue(
    project_id: uuid.UUID,
    issue_id: uuid.UUID,
    _member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> PrototypeIssueDetail:
    try:
        return prototype_issues.get_issue(session, project_id, issue_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{architecture_revision_id}/issues")
def list_issues(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    _member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> list[PrototypeIssueState]:
    try:
        return prototype_issues.list_issues(session, project_id, architecture_revision_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/issues/{issue_id}/retests", status_code=201)
def record_retest(
    project_id: uuid.UUID,
    issue_id: uuid.UUID,
    payload: RecordPrototypeRetest,
    member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> PrototypeIssueDetail:
    try:
        return prototype_issues.record_retest(
            session, project_id, issue_id, member.user_id, payload
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ArchitectureConflict, PrototypeConflict) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except InvalidPrototypeTrace as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/{architecture_revision_id}/issues", status_code=201)
def report_issue(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    payload: ReportPrototypeIssue,
    member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> PrototypeIssueSummary:
    try:
        return prototype_issues.report_issue(
            session, project_id, architecture_revision_id, member.user_id, payload
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ArchitectureConflict, PrototypeConflict) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except InvalidPrototypeTrace as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/{architecture_revision_id}")
def read(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    _member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> PrototypeResponse:
    try:
        return read_prototype(session, project_id, architecture_revision_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ArchitectureConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.put("/{architecture_revision_id}")
def save(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    payload: SavePrototype,
    _member: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> PrototypeResponse:
    try:
        return save_prototype(session, project_id, architecture_revision_id, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ArchitectureConflict, PrototypeConflict) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except InvalidPrototypeTrace as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
