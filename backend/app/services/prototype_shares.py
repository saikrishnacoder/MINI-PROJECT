"""Share a frozen screen flow and capture feedback on that exact revision."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.prototypes import PrototypeShare
from app.schemas.prototypes import GuestPrototypeFeedback, PrototypeModel, SharedPrototype
from app.services.architecture import get_revision
from app.services.prototype_issues import capture_issue
from app.services.prototypes import PrototypeConflict, read_prototype
from app.services.requirements import lock_project

SHARE_LIFETIME = timedelta(days=7)


def _current_share(revision_id: uuid.UUID):
    return select(PrototypeShare).where(
        PrototypeShare.architecture_revision_id == revision_id,
        PrototypeShare.revoked_at.is_(None),
    )


def active_share(
    session: Session, project_id: uuid.UUID, revision_id: uuid.UUID
) -> PrototypeShare | None:
    get_revision(session, project_id, revision_id)
    return session.scalar(_current_share(revision_id).where(PrototypeShare.expires_at > func.now()))


def create_share(
    session: Session, project_id: uuid.UUID, revision_id: uuid.UUID, expected_revision: int
) -> PrototypeShare:
    lock_project(session, project_id)
    prototype = read_prototype(session, project_id, revision_id)
    if prototype.revision != expected_revision:
        raise PrototypeConflict("Save or reload the current prototype before sharing it.")
    now = datetime.now(UTC)
    previous = session.scalar(_current_share(revision_id).with_for_update())
    if previous is not None:
        if previous.expires_at > now:
            if previous.prototype_revision == expected_revision:
                return previous
            raise PrototypeConflict("Revoke the active link before sharing a newer revision.")
        previous.revoked_at = now
        session.flush()
    share = PrototypeShare(
        architecture_revision_id=revision_id,
        prototype_revision=prototype.revision,
        model=prototype.model.model_dump(mode="json"),
        expires_at=now + SHARE_LIFETIME,
    )
    session.add(share)
    session.flush()
    return share


def revoke_share(
    session: Session, project_id: uuid.UUID, revision_id: uuid.UUID, share_id: uuid.UUID
) -> None:
    get_revision(session, project_id, revision_id)
    share = session.scalar(
        select(PrototypeShare)
        .where(
            PrototypeShare.id == share_id, PrototypeShare.architecture_revision_id == revision_id
        )
        .with_for_update()
    )
    if share is None:
        raise LookupError("Share link not found.")
    if share.revoked_at is None:
        share.revoked_at = datetime.now(UTC)


def _open_share(session: Session, token: uuid.UUID, *, feedback: bool = False) -> PrototypeShare:
    statement = select(PrototypeShare).where(
        PrototypeShare.id == token,
        PrototypeShare.revoked_at.is_(None),
        PrototypeShare.expires_at > func.clock_timestamp(),
    )
    if feedback:
        statement = statement.with_for_update()
    share = session.scalar(statement)
    if share is None:
        raise LookupError("This prototype link is unavailable or expired.")
    return share


def open_snapshot(session: Session, token: uuid.UUID) -> SharedPrototype:
    share = _open_share(session, token)
    model = PrototypeModel.model_validate(share.model)
    return SharedPrototype.model_validate(model)


def leave_feedback(session: Session, payload: GuestPrototypeFeedback) -> None:
    share = _open_share(session, payload.token, feedback=True)
    capture_issue(
        session,
        share.architecture_revision_id,
        share.prototype_revision,
        PrototypeModel.model_validate(share.model),
        payload.screen_id,
        payload.title,
        payload.description,
        share_id=share.id,
    )
