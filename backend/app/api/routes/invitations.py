"""Owner-issued invitations accepted by the intended signed-in recipient."""

import hashlib
import secrets
import smtplib
import uuid
from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_role
from app.config import Settings, get_settings
from app.db import get_session
from app.models.users import ProjectInvitation, ProjectMember, User
from app.schemas.work_plan import PlanMember
from app.services.mail import send_email
from app.services.requirements import lock_project
from app.services.work_plan import list_members

router = APIRouter(tags=["project team"])
member = require_project_role(minimum_role="viewer")
owner = require_project_role(minimum_role="owner")


class TeamRole(BaseModel):
    role: Literal["viewer", "editor", "developer", "approver"]


class InviteRequest(TeamRole):
    email: EmailStr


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
    session: Session = Depends(get_session),
) -> list[PlanMember]:
    return list_members(session, project_id)


@router.patch("/projects/{project_id}/team/{user_id}", status_code=204)
def change_role(
    project_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: TeamRole,
    _owner: ProjectMember = Depends(owner),
    session: Session = Depends(get_session),
) -> None:
    lock_project(session, project_id)
    membership = session.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    )
    if membership is None:
        raise HTTPException(404, "Project member not found.")
    if membership.role == "owner":
        raise HTTPException(409, "The founder role cannot be changed.")
    membership.role = payload.role


@router.post("/projects/{project_id}/invitations", status_code=201)
def invite(
    project_id: uuid.UUID,
    payload: InviteRequest,
    _owner: ProjectMember = Depends(owner),
    session: Session = Depends(get_session),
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
    session: Session = Depends(get_session),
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
