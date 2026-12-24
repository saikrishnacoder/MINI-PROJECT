"""Private, bounded account history. Store only successful, committed actions."""

import logging
from datetime import UTC, datetime
from enum import StrEnum

from fastapi import BackgroundTasks, Request
from sqlalchemy import delete, insert, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.users import AuthActivity, User
from app.schemas.auth import ActivityInfo
from app.services.mail import send_email

logger = logging.getLogger(__name__)
HISTORY_LIMIT = 20


class Action(StrEnum):
    # Store stable names in PostgreSQL. Never include codes or request input in titles.
    VERIFIED = "Email verified"
    SIGN_IN = "Signed in"
    SIGN_OUT = "Signed out"
    REVOKED = "Session revoked"
    SIGN_OUT_ALL = "Signed out everywhere"
    PASSWORD_CHANGED = "Password changed"
    PASSWORD_RESET = "Password reset"
    MFA_ENABLED = "Two-step verification enabled"
    MFA_DISABLED = "Two-step verification disabled"
    HISTORY_CLEARED = "Security history cleared"
    CODES_REPLACED = "Recovery codes replaced"


def _alert(email: str, title: str, device: str, when: datetime, used_recovery: bool) -> None:
    factor = " A recovery code was used." if used_recovery else ""
    try:
        send_email(
            get_settings(),
            email,
            f"Tenor security alert - {title}",
            f"{title} on {device} at {when.astimezone(UTC):%Y-%m-%d %H:%M UTC}.{factor}\n\n"
            "If this was you, no action is needed. Otherwise, open Tenor directly, "
            "change your password to end all sessions and review your two-step verification "
            "settings. If you cannot sign in, use Forgot password. Never share your codes.",
        )
    except OSError:
        logger.warning("Account security alert delivery failed.")


def _newest_first():
    return AuthActivity.created_at.desc(), AuthActivity.id.desc()


def record(
    session: Session,
    user: User,
    action: Action,
    device: str,
    *,
    tasks: BackgroundTasks | None = None,
    used_recovery: bool = False,
) -> None:
    """Call with the user row locked. Commit history and the account change together."""
    own = AuthActivity.user_id == user.id
    expired = (
        select(AuthActivity.id).where(own).order_by(*_newest_first()).offset(HISTORY_LIMIT - 1)
    )
    prune = delete(AuthActivity).where(own, AuthActivity.id.in_(expired)).cte("prune")
    # PostgreSQL data-modifying CTEs share a snapshot. The label check sees prior
    # sign-ins only. Pruning and inserting together costs one database round trip.
    seen = (
        select(AuthActivity.id)
        .where(own, AuthActivity.kind == Action.SIGN_IN.name, AuthActivity.device == device)
        .exists()
    )
    statement = (
        insert(AuthActivity)
        .values(user_id=user.id, kind=action.name, device=device, used_recovery=used_recovery)
        .add_cte(prune)
        .returning(AuthActivity.created_at, seen)
    )
    when, known = session.execute(statement).one()
    if tasks is None or not get_settings().invitation_smtp_host.strip():
        return
    if action == Action.SIGN_IN and known and not used_recovery:
        return
    # The function-scoped transaction closes before FastAPI runs background tasks.
    tasks.add_task(_alert, user.email, action.value, device, when, used_recovery)


def recent(session: Session, user: User) -> list[ActivityInfo]:
    rows = session.scalars(
        select(AuthActivity)
        .where(AuthActivity.user_id == user.id)
        .order_by(*_newest_first())
        .limit(HISTORY_LIMIT)
    )
    return [
        ActivityInfo(
            id=row.id,
            title=Action[row.kind].value,
            created_at=row.created_at,
            device=row.device,
            used_recovery=row.used_recovery,
        )
        for row in rows
    ]


def device_label(request: Request) -> str:
    if request.headers.get("authorization", "").lower().startswith("bearer "):
        return "API token"
    agent = request.headers.get("user-agent", "")
    browser = next(
        (
            name
            for marker, name in (
                ("Edg/", "Edge"),
                ("Firefox/", "Firefox"),
                ("Chrome/", "Chrome"),
                ("Safari/", "Safari"),
            )
            if marker in agent
        ),
        "Browser",
    )
    platform = next(
        (
            name
            for name in ("Android", "iPhone", "iPad", "Windows", "Mac", "Linux")
            if name in agent
        ),
        None,
    )
    return f"{browser} on {platform}" if platform else browser
