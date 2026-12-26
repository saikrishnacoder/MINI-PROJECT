"""Requirement and version routes, scoped to a project the caller belongs to."""

import uuid
from collections import defaultdict
from itertools import islice

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import REQUEST_TRANSACTION, get_current_user, require_project_role
from app.models.audit import AuditFinding
from app.models.requirements import Requirement, RequirementVersion
from app.models.users import ProjectMember, User
from app.schemas.requirements import (
    RequirementCreateRequest,
    RequirementPatchRequest,
    RequirementPriority,
    RequirementResponse,
    RequirementReviewRequest,
    RequirementStatus,
    RequirementVersionResponse,
)
from app.services import requirements as service
from app.services import trial_design
from app.services.audit_rules import active_rule_items, evaluate_rules
from app.services.requirements import (
    CurrentRequirement,
    ValidationNotAllowed,
    VersionConflict,
)

router = APIRouter(prefix="/projects/{project_id}/requirements", tags=["requirements"])

member_project = require_project_role(minimum_role="viewer")
editor_project = require_project_role(roles=("editor", "owner"))
approver_project = require_project_role(minimum_role="approver")


def requirement_response(
    item: CurrentRequirement, rule_quality_score: int | None = None, checks: list[str] | None = None
) -> RequirementResponse:
    """Flatten a requirement and its newest version into one response."""
    requirement = item.requirement
    return RequirementResponse(
        rule_quality_score=rule_quality_score,
        checks=checks or [],
        id=requirement.id,
        project_id=requirement.project_id,
        key=requirement.key,
        type=requirement.type,
        priority=requirement.priority,
        current_status=service.current_status(item),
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
    version = service.get_latest_version(session, requirement.id)
    if version is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Requirement has no version",
        )
    return version


def _current(session: Session, requirement: Requirement) -> CurrentRequirement:
    return CurrentRequirement(
        requirement=requirement, version=_latest_version(session, requirement)
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_requirement(
    project_id: uuid.UUID,
    payload: RequirementCreateRequest,
    _membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> RequirementResponse:
    """Create a requirement with the next project key and its first version."""
    if payload.validation_status != "unvalidated":
        raise HTTPException(status_code=403, detail="Create a draft before recording a review.")
    return requirement_response(
        service.create_requirement(
            session,
            project_id=project_id,
            actor=current_user,
            **payload.model_dump(exclude={"validation_status"}),
        )
    )


@router.post("/from-trial")
def draft_from_trial(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> dict[str, int]:
    try:
        return {"created_count": trial_design.draft_requirements(session, project_id, current_user)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except trial_design.TrialDraftUnavailable as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("")
def list_requirements(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = REQUEST_TRANSACTION,
) -> list[RequirementResponse]:
    """List every requirement with its current version; viewers and above."""
    items = service.list_current(session, project_id)
    return checked_requirements(session, items, items)


def checked_requirements(
    session: Session, project_items: list[CurrentRequirement], items: list[CurrentRequirement]
) -> list[RequirementResponse]:
    if not items:
        return []
    requested_ids = {item.version.id for item in items}
    rules = evaluate_rules(active_rule_items(project_items), version_ids=requested_ids)
    version_ids = rules.version_scores.keys()
    checks: dict[uuid.UUID, set[str]] = defaultdict(set)
    for finding in rules.findings:
        checks[finding.version_id].add(finding.type)
    if version_ids:
        for version_id in session.scalars(
            select(AuditFinding.requirement_version_id).where(
                AuditFinding.requirement_version_id.in_(version_ids),
                AuditFinding.type == "consistency",
                AuditFinding.status.in_(("open", "accepted")),
            )
        ):
            checks[version_id].add("consistency")
    return [
        requirement_response(
            item, rules.version_scores.get(item.version.id), sorted(checks[item.version.id])
        )
        for item in items
    ]


class RequirementPage(BaseModel):
    items: list[RequirementResponse]
    next_cursor: uuid.UUID | None
    active_count: int
    pending_count: int
    next_pending_ids: list[uuid.UUID]


def _page_order(requirement: Requirement):
    # The numeric key is padded to a minimum of three digits.
    return requirement.created_at, len(requirement.key), requirement.key


@router.get("/page")
def page_requirements(
    project_id: uuid.UUID,
    limit: int = Query(default=25, ge=1, le=100),
    after: uuid.UUID | None = None,
    current_status: RequirementStatus | None = None,
    priority: RequirementPriority | None = None,
    _membership: ProjectMember = Depends(member_project),
    session: Session = REQUEST_TRANSACTION,
) -> RequirementPage:
    # Quality findings compare requirements across the project, including ones off-page.
    items = service.list_current(session, project_id)
    active = [item for item in items if service.current_status(item) != "superseded"]
    pending = [
        item.requirement.id
        for item in active
        if item.version.validation_status != "confirmed" or not item.version.acceptance_criterion
    ]
    if after is not None:
        anchor = _load_requirement(session, project_id, after)
        items_after = [
            item for item in items if _page_order(item.requirement) > _page_order(anchor)
        ]
    else:
        items_after = items
    filtered = (
        item
        for item in items_after
        if (current_status is None or service.current_status(item) == current_status)
        and (priority is None or item.requirement.priority == priority)
    )
    matches = list(islice(filtered, limit + 1))
    return RequirementPage(
        items=checked_requirements(session, items, matches[:limit]),
        next_cursor=matches[limit - 1].requirement.id if len(matches) > limit else None,
        active_count=len(active),
        pending_count=len(pending),
        next_pending_ids=pending[:2],
    )


@router.get("/{requirement_id}")
def get_requirement(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = REQUEST_TRANSACTION,
) -> RequirementResponse:
    """Read one requirement with its current version; viewers and above."""
    requirement = _load_requirement(session, project_id, requirement_id)
    return requirement_response(_current(session, requirement))


@router.patch("/{requirement_id}")
def patch_requirement(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    payload: RequirementPatchRequest,
    _membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> RequirementResponse:
    """Save a new draft from a known version without changing the review record."""
    requirement = _load_requirement(session, project_id, requirement_id)
    if payload.current_status is not None or payload.validation_status is not None:
        raise HTTPException(
            status_code=403, detail="Use the review action to change review status."
        )
    if payload.expected_version is None:
        raise HTTPException(status_code=428, detail="Include the version this edit is based on.")
    changes = payload.model_dump(
        exclude_unset=True, exclude={"expected_version", "current_status", "validation_status"}
    )
    if not changes:
        raise HTTPException(status_code=422, detail="Provide a change to save a new draft.")
    try:
        version = service.add_version(
            session,
            requirement=requirement,
            actor=current_user,
            expected_version=payload.expected_version,
            changes=changes,
        )
    except VersionConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return requirement_response(CurrentRequirement(requirement=requirement, version=version))


@router.get("/{requirement_id}/versions")
def list_versions(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = REQUEST_TRANSACTION,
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
    session: Session = REQUEST_TRANSACTION,
) -> RequirementVersionResponse:
    """Confirm the latest version through the existing API."""
    return review_version(
        project_id,
        requirement_id,
        version_number,
        RequirementReviewRequest(decision="confirmed"),
        membership,
        current_user,
        session,
    )


@router.post("/{requirement_id}/versions/{version_number}/submit")
def submit_version(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    version_number: int,
    _membership: ProjectMember = Depends(editor_project),
    session: Session = REQUEST_TRANSACTION,
) -> RequirementResponse:
    service.lock_project(session, project_id)
    requirement = _load_requirement(session, project_id, requirement_id)
    item = _current(session, requirement)
    if (
        item.version.version_number != version_number
        or item.version.validation_status != "unvalidated"
        or requirement.current_status == "superseded"
    ):
        raise HTTPException(409, "Only the latest unreviewed draft can be submitted.")
    if not item.version.acceptance_criterion or item.version.provenance == "open_question":
        raise HTTPException(
            422, "Add an acceptance criterion and resolve open questions before submitting."
        )
    requirement.current_status = "in_review"
    session.flush()
    return requirement_response(item)


@router.post("/{requirement_id}/versions/{version_number}/review")
def review_version(
    project_id: uuid.UUID,
    requirement_id: uuid.UUID,
    version_number: int,
    payload: RequirementReviewRequest,
    membership: ProjectMember = Depends(approver_project),
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> RequirementVersionResponse:
    """Confirm or reject the exact latest version and keep the review note."""
    requirement = _load_requirement(session, project_id, requirement_id)
    try:
        reviewed = service.review_version(
            session,
            requirement=requirement,
            actor=current_user,
            role=membership.role,
            version_number=version_number,
            decision=payload.decision,
            note=payload.note,
        )
    except ValidationNotAllowed as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except VersionConflict as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return RequirementVersionResponse.model_validate(reviewed)
