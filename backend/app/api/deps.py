"""Shared FastAPI dependencies: current user and per-project roles."""

import uuid

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.users import ProjectMember, User
from app.services.security import decode_access_token

CREDENTIALS_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    session: Session = Depends(get_session),
) -> User:
    """Resolve the bearer token to a user, or answer 401."""
    try:
        subject = decode_access_token(token)
    except jwt.InvalidTokenError as exc:
        raise CREDENTIALS_ERROR from exc

    user = session.get(User, uuid.UUID(subject))
    if user is None:
        raise CREDENTIALS_ERROR
    return user


def get_user_role(session: Session, project_id: uuid.UUID, user_id: uuid.UUID) -> str | None:
    """Return the caller's role on a project, or None if not a member."""
    role = session.execute(
        select(ProjectMember.role).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    ).scalar_one_or_none()
    return str(role) if role is not None else None


def require_project_role(project_id_field: str = "project_id", minimum_role: str = "viewer"):
    """Build a dependency that 404s unless the caller holds at least ``minimum_role``.

    A missing membership answers 404 with the same body as a missing project, so
    outsiders cannot learn that a project id exists.
    """

    def dependency(
        project_id: uuid.UUID,
        current_user: User = Depends(get_current_user),
        session: Session = Depends(get_session),
    ) -> ProjectMember:
        membership = session.execute(
            select(ProjectMember).where(
                ProjectMember.project_id == project_id,
                ProjectMember.user_id == current_user.id,
            )
        ).scalar_one_or_none()

        if membership is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        from app.models.users import ROLE_LEVELS

        if ROLE_LEVELS[membership.role] < ROLE_LEVELS[minimum_role]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient role")

        return membership

    return dependency
