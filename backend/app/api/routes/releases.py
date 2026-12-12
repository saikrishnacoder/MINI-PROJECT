"""Read project releases and sign off the current work plan."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.users import ProjectMember
from app.schemas.releases import ReleaseDetail, ReleaseSummary, SignOffRelease
from app.services import releases

router = APIRouter(prefix="/projects/{project_id}/releases", tags=["project releases"])
viewer = require_project_role(minimum_role="viewer")
approver = require_project_role(minimum_role="approver")


@router.get("")
def list_releases(
    project_id: uuid.UUID,
    _member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> list[ReleaseSummary]:
    return releases.list_releases(session, project_id)


@router.get("/{release_id}")
def get_release(
    project_id: uuid.UUID,
    release_id: uuid.UUID,
    _member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> ReleaseDetail:
    try:
        return releases.get_release(session, project_id, release_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("", status_code=201)
def sign_off(
    payload: SignOffRelease,
    member: ProjectMember = Depends(approver),
    session: Session = Depends(get_session),
) -> ReleaseDetail:
    try:
        return releases.sign_off(session, member, payload)
    except releases.ReleaseConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
