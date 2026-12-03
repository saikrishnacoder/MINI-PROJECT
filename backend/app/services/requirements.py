"""Requirement services: stable keys, append-only versions and validation rules.

Every wording of a requirement lives in ``requirement_versions``, which the
database refuses to UPDATE or DELETE. Adding a version means INSERTing the next
``version_number``; changing validated wording means appending a new version,
never editing an old one.
"""

import uuid
from dataclasses import dataclass

from sqlalchemy import Integer, and_, cast, func, select
from sqlalchemy.orm import Session

from app.models.requirements import Requirement, RequirementVersion
from app.models.users import Project, User

#: Roles that may mark a requirement version as confirmed.
CONFIRM_ROLES = ("approver", "owner")

KEY_PREFIX = "REQ-"


class ValidationNotAllowed(Exception):
    """Raised when a role may not set the requested validation status."""


class VersionConflict(Exception):
    """Raised when a confirmation targets a version that is not the latest."""


@dataclass(frozen=True)
class CurrentRequirement:
    """A requirement together with its newest version."""

    requirement: Requirement
    version: RequirementVersion


def assert_may_set_validation_status(role: str, validation_status: str) -> None:
    """Only an approver or owner may confirm a version."""
    if validation_status == "confirmed" and role not in CONFIRM_ROLES:
        raise ValidationNotAllowed("Only an approver or owner may confirm a requirement")


def _lock_project(session: Session, project_id: uuid.UUID) -> None:
    """Take the per-project row lock that serialises key and version assignment.

    Every write to a project's requirements holds this lock until it commits,
    so two concurrent requests cannot read the same "next" key.
    """
    locked = session.execute(
        select(Project.id).where(Project.id == project_id).with_for_update()
    ).scalar_one_or_none()
    if locked is None:
        raise LookupError("Project not found")


def _next_key(session: Session, project_id: uuid.UUID) -> str:
    """Return the next REQ-nnn key for a project; caller must hold the lock."""
    highest = session.execute(
        select(func.max(cast(func.substring(Requirement.key, r"^REQ-(\d+)$"), Integer))).where(
            Requirement.project_id == project_id
        )
    ).scalar_one_or_none()
    return f"{KEY_PREFIX}{(highest or 0) + 1:03d}"


def _next_version_number(session: Session, requirement_id: uuid.UUID) -> int:
    """Return the next version number; caller must hold the requirement lock."""
    highest = session.execute(
        select(func.max(RequirementVersion.version_number)).where(
            RequirementVersion.requirement_id == requirement_id
        )
    ).scalar_one_or_none()
    return (highest or 0) + 1


def create_requirement(
    session: Session,
    *,
    project_id: uuid.UUID,
    actor: User,
    role: str,
    text: str,
    type: str,
    priority: str = "medium",
    provenance: str = "human",
    rationale: str | None = None,
    source: str | None = None,
    quality_score: int | None = None,
    validation_status: str = "unvalidated",
) -> CurrentRequirement:
    """Create a requirement and its first version, assigning the next project key."""
    assert_may_set_validation_status(role, validation_status)
    _lock_project(session, project_id)

    requirement = Requirement(
        project_id=project_id,
        key=_next_key(session, project_id),
        type=type,
        priority=priority,
    )
    session.add(requirement)
    session.flush()

    version = RequirementVersion(
        requirement_id=requirement.id,
        version_number=1,
        text=text,
        source=source,
        provenance=provenance,
        rationale=rationale,
        quality_score=quality_score,
        validation_status=validation_status,
        created_by_id=actor.id,
    )
    session.add(version)
    session.flush()
    return CurrentRequirement(requirement=requirement, version=version)


def add_version(
    session: Session,
    *,
    requirement: Requirement,
    actor: User,
    role: str,
    text: str,
    provenance: str = "human",
    rationale: str | None = None,
    quality_score: int | None = None,
    validation_status: str = "unvalidated",
    source: str | None = None,
) -> RequirementVersion:
    """Append the next version of a requirement; existing versions are untouched."""
    assert_may_set_validation_status(role, validation_status)

    locked = session.execute(
        select(Requirement.id).where(Requirement.id == requirement.id).with_for_update()
    ).scalar_one_or_none()
    if locked is None:
        raise LookupError("Requirement not found")

    version = RequirementVersion(
        requirement_id=requirement.id,
        version_number=_next_version_number(session, requirement.id),
        text=text,
        source=source,
        provenance=provenance,
        rationale=rationale,
        quality_score=quality_score,
        validation_status=validation_status,
        created_by_id=actor.id,
    )
    session.add(version)
    session.flush()
    return version


def confirm_version(
    session: Session,
    *,
    requirement: Requirement,
    actor: User,
    role: str,
    version_number: int,
) -> RequirementVersion:
    """Confirm the latest version by appending a new one carrying its wording.

    Versions are append-only, so the confirmation is recorded as a new version
    with the same text and ``validation_status`` set to ``confirmed``. Calling
    it again on an already-confirmed latest version is a no-op.
    """
    assert_may_set_validation_status(role, "confirmed")

    locked = session.execute(
        select(Requirement.id).where(Requirement.id == requirement.id).with_for_update()
    ).scalar_one_or_none()
    if locked is None:
        raise LookupError("Requirement not found")

    latest = session.execute(
        select(RequirementVersion)
        .where(RequirementVersion.requirement_id == requirement.id)
        .order_by(RequirementVersion.version_number.desc())
        .limit(1)
    ).scalar_one()

    if version_number != latest.version_number:
        raise VersionConflict("Only the latest version can be confirmed")
    if latest.validation_status == "confirmed":
        return latest

    confirmed = RequirementVersion(
        requirement_id=requirement.id,
        version_number=latest.version_number + 1,
        text=latest.text,
        source=latest.source,
        provenance=latest.provenance,
        rationale=latest.rationale,
        quality_score=latest.quality_score,
        validation_status="confirmed",
        created_by_id=actor.id,
    )
    session.add(confirmed)
    session.flush()
    return confirmed


def list_current(session: Session, project_id: uuid.UUID) -> list[CurrentRequirement]:
    """Every requirement of a project with its newest version, in key order."""
    latest = (
        select(
            RequirementVersion.requirement_id.label("requirement_id"),
            func.max(RequirementVersion.version_number).label("version_number"),
        )
        .group_by(RequirementVersion.requirement_id)
        .subquery()
    )
    rows = session.execute(
        select(Requirement, RequirementVersion)
        .join(latest, latest.c.requirement_id == Requirement.id)
        .join(
            RequirementVersion,
            and_(
                RequirementVersion.requirement_id == Requirement.id,
                RequirementVersion.version_number == latest.c.version_number,
            ),
        )
        .where(Requirement.project_id == project_id)
        .order_by(Requirement.created_at)
    ).all()
    return [CurrentRequirement(requirement=row[0], version=row[1]) for row in rows]


def get_history(session: Session, requirement_id: uuid.UUID) -> list[RequirementVersion]:
    """All versions of a requirement, oldest first."""
    return list(
        session.execute(
            select(RequirementVersion)
            .where(RequirementVersion.requirement_id == requirement_id)
            .order_by(RequirementVersion.version_number)
        )
        .scalars()
        .all()
    )
