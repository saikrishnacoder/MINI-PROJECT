"""Owner-issued invitations accepted by the intended signed-in recipient."""

import hashlib
import secrets
import smtplib
import uuid
from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, EmailStr, Field
from sqlalchemy import func, select, update
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.api.deps import (
    REQUEST_TRANSACTION,
    get_current_user,
    limited_project_action,
    require_project_role,
)
from app.config import Settings, get_settings
from app.models.users import ProjectInvitation, ProjectMember, User
from app.schemas.work_plan import PlanMember
from app.services.mail import send_email
from app.services.requirements import lock_project
from app.services.work_plan import list_members, release_assignments

router = APIRouter(tags=["project team"])
member = require_project_role(minimum_role="viewer")
owner = require_project_role(minimum_role="owner")
inviting_owner = limited_project_action(owner, "invitation_send")


class TeamRole(BaseModel):
    role: Literal["viewer", "editor", "developer", "approver"]


class InviteRequest(TeamRole):
    email: EmailStr


class PendingInvitation(InviteRequest):
    created_at: datetime
    expires_at: datetime


class CancelInvitation(BaseModel):
    email: EmailStr
    created_at: AwareDatetime


class AcceptInvitation(BaseModel):
    code: str = Field(min_length=43, max_length=43, pattern=r"^[A-Za-z0-9_-]+$")


def digest(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def send_invitation(settings: Settings, email: str, code: str) -> None:
    send_email(
        settings,
        email,
        "Your Tenor project invitation",
        f"Sign in with this email address and accept your invitation within seven days:\n"
        f"{str(settings.invitation_site_url).rstrip('/')}/join#{code}",
    )


@router.get("/projects/{project_id}/team")
def read_team(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = REQUEST_TRANSACTION,
) -> list[PlanMember]:
    return list_members(session, project_id)


def _editable_member(session: Session, project_id: uuid.UUID, user_id: uuid.UUID) -> ProjectMember:
    project = lock_project(session, project_id)
    if project.owner_id == user_id:
        raise HTTPException(409, "The founder must keep project access.")
    # A writer may hold a membership lock while waiting for the project lock.
    # Avoid waiting in the opposite order. The owner can retry after it finishes.
    try:
        membership = session.scalar(
            select(ProjectMember)
            .where(
                ProjectMember.project_id == project_id,
                ProjectMember.user_id == user_id,
            )
            .with_for_update(nowait=True)
        )
    except OperationalError as exc:
        if getattr(exc.orig, "sqlstate", None) != "55P03":
            raise
        raise HTTPException(409, "This member is saving changes. Try again shortly.") from None
    if membership is None:
        raise HTTPException(404, "Project member not found.")
    if membership.role == "owner":
        raise HTTPException(409, "The founder must keep project access.")
    return membership


@router.patch("/projects/{project_id}/team/{user_id}", status_code=204)
def change_role(
    project_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: TeamRole,
    _owner: ProjectMember = Depends(owner),
    session: Session = REQUEST_TRANSACTION,
) -> None:
    membership = _editable_member(session, project_id, user_id)
    membership.role = payload.role


@router.delete("/projects/{project_id}/team/{user_id}", status_code=204)
def remove_member(
    project_id: uuid.UUID,
    user_id: uuid.UUID,
    _owner: ProjectMember = Depends(owner),
    session: Session = REQUEST_TRANSACTION,
) -> None:
    membership = _editable_member(session, project_id, user_id)
    email = session.get(User, user_id).email
    now = datetime.now(UTC)
    session.execute(
        update(ProjectInvitation)
        .where(
            ProjectInvitation.project_id == project_id,
            ProjectInvitation.email == email,
            ProjectInvitation.expires_at > now,
        )
        .values(expires_at=now)
    )
    release_assignments(session, user_id, project_id=project_id)
    session.delete(membership)


@router.get("/projects/{project_id}/invitations")
def pending_invitations(
    project_id: uuid.UUID,
    _owner: ProjectMember = Depends(owner),
    session: Session = REQUEST_TRANSACTION,
) -> list[PendingInvitation]:
    return [
        PendingInvitation(
            email=row.email, role=row.role, created_at=row.created_at, expires_at=row.expires_at
        )
        for row in session.scalars(
            select(ProjectInvitation)
            .where(
                ProjectInvitation.project_id == project_id,
                ProjectInvitation.accepted_at.is_(None),
                ProjectInvitation.expires_at > func.now(),
            )
            .order_by(ProjectInvitation.created_at.desc())
        )
    ]


@router.post("/projects/{project_id}/invitations/cancel", status_code=204)
def cancel_invitation(
    project_id: uuid.UUID,
    payload: CancelInvitation,
    _owner: ProjectMember = Depends(owner),
    session: Session = REQUEST_TRANSACTION,
) -> None:
    lock_project(session, project_id)
    now = datetime.now(UTC)
    # Expire the exact issuance shown to the owner. Keep its hourly quota cost.
    cancelled = session.scalar(
        update(ProjectInvitation)
        .where(
            ProjectInvitation.project_id == project_id,
            ProjectInvitation.email == payload.email.lower(),
            ProjectInvitation.created_at == payload.created_at,
            ProjectInvitation.accepted_at.is_(None),
            ProjectInvitation.expires_at > now,
        )
        .values(expires_at=now)
        .returning(ProjectInvitation.created_at)
    )
    if cancelled is None:
        raise HTTPException(409, "This invitation changed or expired. Check the invitation list.")


@router.post("/projects/{project_id}/invitations", status_code=201)
def invite(
    project_id: uuid.UUID,
    payload: InviteRequest,
    _owner: ProjectMember = Depends(inviting_owner),
    session: Session = REQUEST_TRANSACTION,
    settings: Settings = Depends(get_settings),
):
    lock_project(session, project_id)
    email = payload.email.lower()
    existing = session.scalar(
        select(ProjectMember.id)
        .join(User, User.id == ProjectMember.user_id)
        .where(ProjectMember.project_id == project_id, User.email == email)
    )
    if existing:
        raise HTTPException(409, "This account is already on the project team.")
    now = datetime.now(UTC)
    recent = session.scalar(
        select(func.count())
        .select_from(ProjectInvitation)
        .where(
            ProjectInvitation.project_id == project_id,
            ProjectInvitation.created_at >= now - timedelta(hours=1),
        )
    )
    if recent >= 20:
        raise HTTPException(429, "Invitation limit reached. Try again in an hour.")
    code = secrets.token_urlsafe(32)
    session.execute(
        update(ProjectInvitation)
        .where(
            ProjectInvitation.project_id == project_id,
            ProjectInvitation.email == email,
            ProjectInvitation.expires_at > now,
            ProjectInvitation.accepted_at.is_(None),
        )
        .values(expires_at=now)
    )
    session.add(
        ProjectInvitation(
            code_hash=digest(code),
            project_id=project_id,
            email=email,
            role=payload.role,
            expires_at=now + timedelta(days=7),
        )
    )
    session.flush()
    if settings.invitation_smtp_host:
        try:
            send_invitation(settings, email, code)
        except (OSError, smtplib.SMTPException):
            raise HTTPException(
                503, "Email delivery failed. Try sending the invitation again."
            ) from None
        return {"email_sent": True}
    return {"email_sent": False, "code": code}


@router.post("/invitations/accept")
def accept(
    payload: AcceptInvitation,
    user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
):
    key = digest(payload.code)
    project_id = session.scalar(
        select(ProjectInvitation.project_id).where(ProjectInvitation.code_hash == key)
    )
    if project_id is None:
        raise HTTPException(404, "This invitation is invalid or has expired.")
    lock_project(session, project_id)
    invitation = session.get(ProjectInvitation, key)
    if invitation is None or invitation.expires_at <= datetime.now(UTC):
        raise HTTPException(404, "This invitation is invalid or has expired.")
    if invitation.email != user.email:
        raise HTTPException(403, "Sign in with the email address that received this invitation.")
    membership = session.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user.id,
        )
    )
    if membership is None:
        if invitation.accepted_at is not None:
            raise HTTPException(
                409,
                "This invitation has already been used. Ask the project owner for a new link.",
            )
        session.add(ProjectMember(project_id=project_id, user_id=user.id, role=invitation.role))
    if invitation.accepted_at is None:
        invitation.accepted_at = datetime.now(UTC)
    session.flush()
    return {"project_id": project_id}
