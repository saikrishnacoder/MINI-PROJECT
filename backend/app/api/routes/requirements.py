"""Requirement and version routes, scoped to a project the caller belongs to."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_role
from app.db import get_session
from app.models.requirements import Requirement, RequirementVersion
from app.models.users import ProjectMember, User
from app.schemas.requirements import (
    RequirementCreateRequest,
    RequirementPatchRequest,
    RequirementResponse,
    RequirementVersionResponse,
)
from app.services import requirements as service
from app.services.requirements import (
    CurrentRequirement,
    ValidationNotAllowed,
    VersionConflict,
)

router = APIRouter(prefix="/projects/{project_id}/requirements", tags=["requirements"])

member_project = require_project_role(minimum_role="viewer")
editor_project = require_project_role(minimum_role="editor")
approver_project = require_project_role(minimum_role="approver")

#: Fields that live in a version rather than on the requirement row.
VERSION_FIELDS = ("text", "provenance", "rationale", "quality_score", "validation_status")


def _to_response(item: CurrentRequirement) -> RequirementResponse:
    """Flatten a requirement and its newest version into one response."""
    requirement = item.requirement
    return RequirementResponse(
        id=requirement.id,
        project_id=requirement.project_id,
        key=requirement.key,
        type=requirement.type,
        priority=requirement.priority,
        current_status=requirement.current_status,
        created_at=requirement.created_at,
        current_version=RequirementVersionResponse.model_validate(item.version),
    )


def _load_requirement(
    session: Session, project_id: uuid.UUID, requirement_id: uuid.UUID
) -> Requirement:
    """Read a requirement that belongs to the project, or answer 404."""
    requirement = session.execute(
        select(Requirement).where(
            Requirement.id == requirement_id,
            Requirement.project_id == project_id,
        )
    ).scalar_one_or_none()
    if requirement is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requirement not found")
    return requirement


def _history(session: Session, requirement: Requirement) -> list[RequirementVersion]:
    return service.get_history(session, requirement.id)


def _latest_version(session: Session, requirement: Requirement) -> RequirementVersion:
    """Return the newest version; every requirement has at least one."""
    history = _history(session, requirement)
    if not history:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Requirement has no version",
        )
    return history[-1]


def _current(session: Session, requirement: Requirement) -> CurrentRequirement:
    return CurrentRequirement(
        requirement=requirement, version=_latest_version(session, requirement)
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_requirement(
    project_id: uuid.UUID,
    payload: RequirementCreateRequest,
    membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> RequirementResponse:
    """Create a requirement with the next project key and its first version."""
    try:
        created = service.create_requirement(
            session,
            project_id=project_id,
            actor=current_user,
            role=membership.role,
            **payload.model_dump(),
        )
    except ValidationNotAllowed as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return _to_response(created)


@router.get("")
def list_requirements(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> list[RequirementResponse]:
    """List every requirement with its current version; viewers and above."""
    return [_to_response(item) for item in service.list_current(session, project_id)]


@router.get("/{requirement_id}")
def get_requirement(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> RequirementResponse:
    """Read one requirement with its current version; viewers and above."""
    requirement = _load_requirement(session, project_id, requirement_id)
    return _to_response(_current(session, requirement))


@router.patch("/{requirement_id}")
def patch_requirement(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    payload: RequirementPatchRequest,
    membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> RequirementResponse:
    """Edit a requirement; any wording change appends a version, never updates one."""
    requirement = _load_requirement(session, project_id, requirement_id)
    data = payload.model_dump(exclude_unset=True)
    latest = _latest_version(session, requirement)

    if any(field in data for field in VERSION_FIELDS):

        def pick(field: str, fallback):
            return data.get(field, fallback)

        try:
            version = service.add_version(
                session,
                requirement=requirement,
                actor=current_user,
                role=membership.role,
                text=pick("text", latest.text),
                provenance=pick("provenance", latest.provenance),
                rationale=pick("rationale", latest.rationale),
                quality_score=pick("quality_score", latest.quality_score),
                validation_status=pick("validation_status", "unvalidated"),
                source=latest.source,
            )
        except ValidationNotAllowed as exc:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    else:
        version = latest

    for field in ("type", "priority", "current_status"):
        if field in data:
            setattr(requirement, field, data[field])
    session.flush()
    return _to_response(CurrentRequirement(requirement=requirement, version=version))


@router.get("/{requirement_id}/versions")
def list_versions(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> list[RequirementVersionResponse]:
    """Read the full version history, oldest first; viewers and above."""
    requirement = _load_requirement(session, project_id, requirement_id)
    return [
        RequirementVersionResponse.model_validate(version)
        for version in _history(session, requirement)
    ]


@router.post("/{requirement_id}/versions/{version_number}/confirm")
def confirm_version(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    version_number: int,
    membership: ProjectMember = Depends(approver_project),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> RequirementVersionResponse:
    """Confirm the latest version; approvers and owners only.

    Because versions are append-only, confirming records a new version that
    carries the same wording with ``validation_status`` set to ``confirmed``.
    """
    requirement = _load_requirement(session, project_id, requirement_id)
    try:
        confirmed = service.confirm_version(
            session,
            requirement=requirement,
            actor=current_user,
            role=membership.role,
            version_number=version_number,
        )
    except ValidationNotAllowed as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except VersionConflict as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return RequirementVersionResponse.model_validate(confirmed)
