"""Shared FastAPI dependencies: current user and per-project roles."""

import uuid

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.users import AuthSession, ProjectMember, User
from app.services.security import SESSION_AUDIENCE, SESSION_COOKIE, decode_access_token

CREDENTIALS_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)
# Finish the shared transaction before FastAPI sends the response.
REQUEST_TRANSACTION = Depends(get_session, scope="function")


def require_browser_header(request: Request) -> None:
    """Require a header that cross-origin HTML forms cannot send."""
    if request.headers.get("X-Tenor-Request") != "1":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing browser header")


def get_current_user(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
    session: Session = REQUEST_TRANSACTION,
) -> User:
    """Resolve a bearer token or browser session to a user."""
    audience = None
    if token is None:
        token = request.cookies.get(SESSION_COOKIE)
        if not token:
            raise CREDENTIALS_ERROR
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            require_browser_header(request)
        audience = SESSION_AUDIENCE
    try:
        user_id, session_id = decode_access_token(token, audience=audience)
    except (jwt.InvalidTokenError, ValueError) as exc:
        raise CREDENTIALS_ERROR from exc

    statement = (
        select(User)
        .join(AuthSession)
        .where(
            User.id == user_id,
            User.hashed_password != User.DISABLED_PASSWORD,
            AuthSession.id == session_id,
            AuthSession.expires_at > func.now(),
        )
    )
    # Let concurrent project edits proceed, but finish them before closing an account.
    # Authentication endpoints take their own exclusive user lock.
    if request.method not in {"GET", "HEAD", "OPTIONS"} and not request.url.path.startswith(
        "/api/v1/auth/"
    ):
        statement = statement.with_for_update(read=True, key_share=True, of=User)
    user = session.scalar(statement)
    if user is None:
        raise CREDENTIALS_ERROR
    request.state.session_id = session_id
    return user


def require_project_role(*, minimum_role: str = "viewer", roles: tuple[str, ...] = ()):
    """Build a dependency that 404s unless the caller holds at least ``minimum_role``.

    A missing membership answers 404 with the same body as a missing project, so
    outsiders cannot learn that a project id exists.
    """

    def dependency(
        project_id: uuid.UUID,
        request: Request,
        current_user: User = Depends(get_current_user),
        session: Session = REQUEST_TRANSACTION,
    ) -> ProjectMember:
        statement = select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == current_user.id,
        )
        # Keep write authorization stable through commit. A concurrent revocation
        # either happens first or reports a conflict while the operation finishes.
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            statement = statement.with_for_update(read=True, key_share=True)
        membership = session.scalar(statement)

        if membership is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        from app.models.users import ROLE_LEVELS

        allowed = (
            membership.role in roles
            if roles
            else ROLE_LEVELS[membership.role] >= ROLE_LEVELS[minimum_role]
        )
        if not allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient role")

        return membership

    return dependency


def limited_project_action(authorize, bucket: str):
    """Only charge authorized project actions. Share the account budget across projects."""

    async def dependency(request: Request, member: ProjectMember = Depends(authorize)):
        limiter = request.app.state.account_limits[bucket]
        wait = await limiter.retry_after(request, account_id=member.user_id)
        if wait is None:
            raise HTTPException(
                503, "Service temporarily unavailable.", headers={"Retry-After": "60"}
            )
        if wait:
            raise HTTPException(429, "Too many requests.", headers={"Retry-After": str(wait)})
        return member

    return dependency
