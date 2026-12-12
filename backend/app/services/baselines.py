"""Preview and seal the first approved scope baseline."""

import hashlib
import json
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai import AISuggestion
from app.models.baselines import Baseline, BaselineRequirement
from app.models.users import Project, ProjectMember
from app.schemas.baselines import (
    BaselineCandidate,
    BaselineManifest,
    ScopeClarification,
    ScopeRequirement,
)
from app.services.requirements import CONFIRM_ROLES, CurrentRequirement, list_current, lock_project


class BaselineConflict(Exception):
    """The reviewed scope is stale or cannot be sealed."""


def canonical_hash(payload: dict) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def manifest_data(manifest: BaselineManifest) -> dict:
    fields = {"change"} if manifest.change is None else set()
    return manifest.model_dump(mode="json", exclude=fields)


def scope_requirement(item: CurrentRequirement) -> ScopeRequirement:
    requirement, version = item.requirement, item.version
    return ScopeRequirement(
        requirement_id=requirement.id,
        version_id=version.id,
        key=requirement.key,
        version_number=version.version_number,
        text=version.text,
        type=requirement.type,
        priority=requirement.priority,
        provenance=version.provenance,
        acceptance_criterion=version.acceptance_criterion,
        rationale=version.rationale,
        reviewed_by_id=version.created_by_id,
        reviewed_version_id=version.reviewed_version_id,
        review_note=version.review_note,
    )


def list_baselines(session: Session, project_id: uuid.UUID) -> list[Baseline]:
    return list(
        session.scalars(
            select(Baseline).where(Baseline.project_id == project_id).order_by(Baseline.version)
        )
    )


def preview_baseline(session: Session, project_id: uuid.UUID) -> BaselineCandidate:
    return _candidate(session, lock_project(session, project_id))


def _candidate(session: Session, project: Project) -> BaselineCandidate:
    blockers: list[str] = []
    if project.status != "active":
        blockers.append("Only active projects can seal a baseline.")
    if list_baselines(session, project.id):
        blockers.append("This project already has a baseline.")

    requirements: list[ScopeRequirement] = []
    for item in sorted(list_current(session, project.id), key=lambda entry: entry.requirement.key):
        requirement, version = item.requirement, item.version
        if version.validation_status == "rejected" or requirement.current_status == "superseded":
            continue
        if (
            version.validation_status != "confirmed"
            or not version.reviewed_version_id
            or not version.created_by_id
            or version.provenance == "open_question"
        ):
            blockers.append(f"{requirement.key} needs a confirmed version.")
            continue
        if not version.acceptance_criterion:
            blockers.append(f"{requirement.key} needs an acceptance criterion and a new review.")
            continue
        requirements.append(scope_requirement(item))
    if not requirements:
        blockers.append("Confirm at least one requirement with an acceptance criterion.")

    questions = session.scalars(
        select(AISuggestion)
        .where(
            AISuggestion.project_id == project.id,
            AISuggestion.target_table == "extract_requirements",
            AISuggestion.payload["provenance"].astext == "open_question",
        )
        .order_by(AISuggestion.id)
    )
    clarifications: list[ScopeClarification] = []
    for question in questions:
        if question.status == "pending":
            blockers.append(f"Resolve the intake question: {question.payload['text']}")
        if question.clarification_answer:
            clarifications.append(
                ScopeClarification(
                    suggestion_id=question.id,
                    question=question.payload["text"],
                    answer=question.clarification_answer,
                )
            )

    manifest = BaselineManifest(
        project_id=project.id,
        title=project.title,
        description=project.description,
        mode=project.mode,
        budget_limit=f"{project.budget_limit:.2f}" if project.budget_limit is not None else None,
        deadline=project.deadline,
        requirements=requirements,
        clarifications=clarifications,
    )
    candidate_hash = None if blockers else canonical_hash(manifest_data(manifest))
    return BaselineCandidate(blockers=blockers, manifest=manifest, hash=candidate_hash)


def seal_baseline(
    session: Session, project_id: uuid.UUID, approver_id: uuid.UUID, expected_hash: str
) -> Baseline:
    project = lock_project(session, project_id)
    role = session.scalar(
        select(ProjectMember.role).where(
            ProjectMember.project_id == project_id, ProjectMember.user_id == approver_id
        )
    )
    if role not in CONFIRM_ROLES:
        raise PermissionError("Only a project approver or owner can seal a baseline.")
    previous = session.scalar(
        select(Baseline).where(Baseline.project_id == project_id, Baseline.version == 1)
    )
    if previous is not None and previous.hash == expected_hash and previous.manifest is not None:
        return previous

    candidate = _candidate(session, project)
    if candidate.hash is None:
        raise BaselineConflict(candidate.blockers[0])
    if candidate.hash != expected_hash:
        raise BaselineConflict("The scope changed after preview. Review the new candidate.")

    return persist_baseline(session, candidate.manifest, version=1, approver_id=approver_id)


def persist_baseline(
    session: Session, manifest: BaselineManifest, *, version: int, approver_id: uuid.UUID
) -> Baseline:
    """Persist the reviewed scope while the caller holds the project lock."""
    payload = manifest_data(manifest)
    baseline = Baseline(
        project_id=manifest.project_id,
        version=version,
        hash=canonical_hash(payload),
        manifest=payload,
        sealed_by_id=approver_id,
    )
    session.add(baseline)
    session.flush()
    session.add_all(
        BaselineRequirement(baseline_id=baseline.id, requirement_version_id=item.version_id)
        for item in manifest.requirements
    )
    session.flush()
    return baseline
