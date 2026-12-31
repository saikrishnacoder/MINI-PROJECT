"""Requirement services: stable keys, append-only versions and validation rules.

Every wording of a requirement lives in ``requirement_versions``, which the
database refuses to UPDATE or DELETE. Adding a version means INSERTing the next
``version_number``; changing validated wording means appending a new version,
never editing an old one.
"""

import uuid
from dataclasses import dataclass

from sqlalchemy import func, select, true
from sqlalchemy.orm import Session, aliased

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


def lock_project(session: Session, project_id: uuid.UUID) -> Project:
    """Take the per-project row lock that serialises key and version assignment.

    Every write to a project's requirements holds this lock until it commits,
    so two concurrent requests cannot read the same "next" key.
    """
    locked = session.execute(
        select(Project)
        .where(Project.id == project_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).scalar_one_or_none()
    if locked is None:
        raise LookupError("Project not found")
    return locked


def create_requirement(
    session: Session,
    *,
    project_id: uuid.UUID,
    actor: User,
    text: str,
    type: str,
    priority: str = "medium",
    provenance: str = "human",
    rationale: str | None = None,
    source: str | None = None,
    quality_score: int | None = None,
    acceptance_criterion: str | None = None,
) -> CurrentRequirement:
    """Create a requirement and its first version, assigning the next project key."""
    project = lock_project(session, project_id)
    number = project.next_requirement_number
    project.next_requirement_number = number + 1

    requirement = Requirement(
        project_id=project_id,
        key=f"{KEY_PREFIX}{number:03d}",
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
        validation_status="unvalidated",
        acceptance_criterion=acceptance_criterion,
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
    expected_version: int,
    changes: dict,
    source: str | None = None,
) -> RequirementVersion:
    """Append the next version of a requirement; existing versions are untouched."""
    lock_project(session, requirement.project_id)
    latest = _locked_latest(session, requirement, expected_version)
    wording_changed = changes.get("text", latest.text) != latest.text
    requirement.type = changes.get("type", requirement.type)
    requirement.priority = changes.get("priority", requirement.priority)
    requirement.current_status = "draft"

    version = RequirementVersion(
        requirement_id=requirement.id,
        version_number=latest.version_number + 1,
        text=changes.get("text", latest.text),
        source=source if source is not None else latest.source,
        provenance="human" if wording_changed else changes.get("provenance", latest.provenance),
        rationale=changes.get("rationale", latest.rationale),
        quality_score=changes.get(
            "quality_score", None if wording_changed else latest.quality_score
        ),
        validation_status="unvalidated",
        acceptance_criterion=changes.get("acceptance_criterion", latest.acceptance_criterion),
        created_by_id=actor.id,
    )
    session.add(version)
    session.flush()
    return version


def review_version(
    session: Session,
    *,
    requirement: Requirement,
    actor: User,
    role: str,
    version_number: int,
    decision: str = "confirmed",
    note: str | None = None,
) -> RequirementVersion:
    """Record the review as an immutable version linked to the exact draft reviewed."""
    assert_may_set_validation_status(role, "confirmed")
    lock_project(session, requirement.project_id)
    latest = _locked_latest(session, requirement, version_number)
    if latest.validation_status == decision:
        return latest
    if latest.provenance == "open_question" and decision == "confirmed":
        raise VersionConflict("Resolve the open question before confirming this requirement.")

    reviewed = RequirementVersion(
        requirement_id=requirement.id,
        version_number=latest.version_number + 1,
        text=latest.text,
        source=latest.source,
        provenance=latest.provenance,
        rationale=latest.rationale,
        quality_score=latest.quality_score,
        validation_status=decision,
        acceptance_criterion=latest.acceptance_criterion,
        reviewed_version_id=latest.id,
        review_note=note,
        created_by_id=actor.id,
    )
    requirement.current_status = "approved" if decision == "confirmed" else "rejected"
    session.add(reviewed)
    session.flush()
    return reviewed


def _locked_latest(
    session: Session, requirement: Requirement, expected_version: int
) -> RequirementVersion:
    session.refresh(requirement)
    if requirement.current_status == "superseded":
        raise VersionConflict("This requirement was retired by an approved change.")
    latest = get_latest_version(session, requirement.id)
    if latest is None or latest.version_number != expected_version:
        raise VersionConflict("This requirement changed. Reload its latest version and try again.")
    return latest


def get_latest_version(session: Session, requirement_id: uuid.UUID) -> RequirementVersion | None:
    """Read the newest row using the requirement/version number index."""
    return session.scalar(
        select(RequirementVersion)
        .where(RequirementVersion.requirement_id == requirement_id)
        .order_by(RequirementVersion.version_number.desc())
        .limit(1)
    )


def current_status(item: CurrentRequirement) -> str:
    """Derive the public status from the immutable version, including legacy data."""
    if item.requirement.current_status in {"superseded", "in_review"}:
        return item.requirement.current_status
    return {"confirmed": "approved", "rejected": "rejected"}.get(
        item.version.validation_status, "draft"
    )


def list_current(session: Session, project_id: uuid.UUID) -> list[CurrentRequirement]:
    """Every requirement of a project with its newest version, in creation order."""
    latest = (
        select(RequirementVersion)
        .where(RequirementVersion.requirement_id == Requirement.id)
        .order_by(RequirementVersion.version_number.desc())
        .limit(1)
        .lateral()
    )
    version = aliased(RequirementVersion, latest)
    rows = session.execute(
        select(Requirement, version)
        .join(latest, true())
        .where(Requirement.project_id == project_id)
        .order_by(Requirement.created_at, func.length(Requirement.key), Requirement.key)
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
