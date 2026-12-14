"""Workspace prototype routes for one reviewed architecture revision."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_browser_header, require_project_role
from app.db import get_session
from app.models.users import ProjectMember
from app.schemas.prototypes import (
    CreatePrototypeShare,
    GuestPrototypeFeedback,
    OpenPrototypeShare,
    PrototypeIssueDetail,
    PrototypeIssueState,
    PrototypeIssueSummary,
    PrototypeResponse,
    PrototypeShareSummary,
    RecordPrototypeRetest,
    ReportPrototypeIssue,
    SavePrototype,
    SharedPrototype,
)
from app.services import prototype_issues, prototype_shares
from app.services.architecture import ArchitectureConflict
from app.services.prototypes import (
    InvalidPrototypeTrace,
    PrototypeConflict,
    read_prototype,
    save_prototype,
)

router = APIRouter(prefix="/projects/{project_id}/prototypes", tags=["prototypes"])
guest_router = APIRouter(
    prefix="/prototype-preview",
    tags=["prototype preview"],
    dependencies=[Depends(require_browser_header)],
)
viewer = require_project_role(minimum_role="viewer")
editor = require_project_role(roles=("editor", "developer", "approver", "owner"))


@guest_router.post("/open")
def open_preview(
    payload: OpenPrototypeShare, session: Session = Depends(get_session)
) -> SharedPrototype:
    try:
        return prototype_shares.open_snapshot(session, payload.token)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None


@guest_router.post("/feedback", status_code=204)
def submit_feedback(
    payload: GuestPrototypeFeedback, session: Session = Depends(get_session)
) -> None:
    try:
        prototype_shares.leave_feedback(session, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None
    except InvalidPrototypeTrace as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None


@router.get("/{architecture_revision_id}/share")
def read_share(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    _member: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> PrototypeShareSummary | None:
    try:
        return prototype_shares.active_share(session, project_id, architecture_revision_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{architecture_revision_id}/share", status_code=201)
def share_saved_prototype(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    payload: CreatePrototypeShare,
    _member: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> PrototypeShareSummary:
    try:
        return prototype_shares.create_share(
            session, project_id, architecture_revision_id, payload.prototype_revision
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ArchitectureConflict, PrototypeConflict) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.delete("/{architecture_revision_id}/share/{share_id}", status_code=204)
def revoke_share(
    project_id: uuid.UUID,
    architecture_revision_id: uuid.UUID,
    share_id: uuid.UUID,
    _member: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> None:
    try:
        prototype_shares.revoke_share(session, project_id, architecture_revision_id, share_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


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
