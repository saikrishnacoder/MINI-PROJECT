"""Preview, approve, verify and compare immutable scope baselines."""

import uuid

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.hashing import manifest_hash
from app.models.audit import AuditEvent, AuditFinding
from app.models.baselines import Approval, Baseline, BaselineFeedback, BaselineRequirement
from app.models.clarifications import Clarification
from app.models.requirements import Requirement, RequirementVersion
from app.models.users import Project, ProjectMember
from app.schemas.baselines import (
    BaselineBlocker,
    BaselineCandidate,
    BaselineComparison,
    BaselineDifference,
    BaselineManifest,
    BaselineVerification,
    ScopeClarification,
    ScopeRequirement,
)
from app.services.requirements import CONFIRM_ROLES, CurrentRequirement, list_current, lock_project


class BaselineConflict(Exception):
    """The reviewed scope is stale or cannot be sealed."""

    def __init__(self, reasons: list[BaselineBlocker]):
        self.reasons = reasons
        super().__init__(" ".join(reason.message for reason in reasons))


class BaselineNotFound(LookupError):
    """No baseline matches the project and ID."""


class BaselineIntegrityError(ValueError):
    """A baseline with unverifiable contents cannot be compared."""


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


def get_baseline(session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID) -> Baseline:
    baseline = session.scalar(
        select(Baseline).where(Baseline.project_id == project_id, Baseline.id == baseline_id)
    )
    if baseline is None:
        raise BaselineNotFound("Baseline not found.")
    return baseline


def _latest_baseline(session: Session, project_id: uuid.UUID) -> Baseline | None:
    return session.scalar(
        select(Baseline)
        .where(Baseline.project_id == project_id)
        .order_by(Baseline.version.desc())
        .limit(1)
    )


def preview_baseline(session: Session, project_id: uuid.UUID) -> BaselineCandidate:
    project = lock_project(session, project_id)
    return _candidate(session, project, _latest_baseline(session, project_id))


def governance_blockers(session: Session, project_id: uuid.UUID) -> list[BaselineBlocker]:
    findings = session.execute(
        select(AuditFinding, Requirement.key)
        .join(RequirementVersion, RequirementVersion.id == AuditFinding.requirement_version_id)
        .join(Requirement, Requirement.id == RequirementVersion.requirement_id)
        .where(
            Requirement.project_id == project_id,
            AuditFinding.severity.in_(("high", "critical")),
            AuditFinding.status == "open",
        )
        .order_by(Requirement.key, RequirementVersion.version_number, AuditFinding.id)
    )
    blockers = [
        BaselineBlocker(
            code="open_audit_finding",
            message=f"Decide the {finding.severity} severity {finding.type} finding on {key}.",
            finding_id=finding.id,
            requirement_key=key,
        )
        for finding, key in findings
    ]
    questions = session.scalars(
        select(Clarification)
        .where(
            Clarification.project_id == project_id,
            Clarification.status == "open",
            Clarification.blocking.is_(True),
        )
        .order_by(Clarification.id)
    )
    for question in questions:
        label = "intake question" if question.source_suggestion_id else "blocking clarification"
        blockers.append(
            BaselineBlocker(
                code="unresolved_clarification",
                message=f"Resolve the {label}: {question.question}",
                clarification_id=question.id,
            )
        )
    return blockers


def _same_scope(previous: Baseline, digest: str) -> bool:
    if not isinstance(previous.manifest, dict):
        return False
    scope = {key: value for key, value in previous.manifest.items() if key != "change"}
    try:
        return manifest_hash(scope) == digest
    except (KeyError, TypeError, ValueError):
        return False


def _candidate(session: Session, project: Project, previous: Baseline | None) -> BaselineCandidate:
    blockers: list[BaselineBlocker] = []
    if project.status != "active":
        blockers.append(
            BaselineBlocker(
                code="project_inactive", message="Only active projects can seal a baseline."
            )
        )

    requirements: list[ScopeRequirement] = []
    for item in sorted(list_current(session, project.id), key=lambda entry: entry.requirement.key):
        requirement, version = item.requirement, item.version
        if requirement.current_status == "superseded":
            continue
        if (
            version.validation_status != "confirmed"
            or not version.reviewed_version_id
            or not version.created_by_id
            or version.provenance == "open_question"
        ):
            blockers.append(
                BaselineBlocker(
                    code="requirement_unconfirmed",
                    message=f"{requirement.key} needs a confirmed version.",
                    requirement_key=requirement.key,
                )
            )
            continue
        if not version.acceptance_criterion:
            blockers.append(
                BaselineBlocker(
                    code="acceptance_criterion_missing",
                    message=f"{requirement.key} needs an acceptance criterion and a new review.",
                    requirement_key=requirement.key,
                )
            )
            continue
        requirements.append(scope_requirement(item))
    if not requirements:
        blockers.append(
            BaselineBlocker(
                code="scope_empty",
                message="Confirm at least one requirement with an acceptance criterion.",
            )
        )
    blockers.extend(governance_blockers(session, project.id))

    questions = session.scalars(
        select(Clarification)
        .where(Clarification.project_id == project.id, Clarification.status == "resolved")
        .order_by(Clarification.id)
    )
    clarifications: list[ScopeClarification] = []
    for question in questions:
        if question.answer is not None:
            clarifications.append(
                ScopeClarification(
                    suggestion_id=question.source_suggestion_id,
                    clarification_id=question.id if not question.source_suggestion_id else None,
                    requirement_id=question.requirement_id,
                    question=question.question,
                    answer=question.answer,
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
    digest = manifest_hash(manifest_data(manifest))
    next_version = previous.version + 1 if previous else 1
    feedback = session.scalar(
        select(BaselineFeedback)
        .where(
            BaselineFeedback.project_id == project.id,
            BaselineFeedback.candidate_version == next_version,
        )
        .order_by(BaselineFeedback.created_at.desc(), BaselineFeedback.id.desc())
        .limit(1)
    )
    if not blockers and feedback is not None and feedback.candidate_hash == digest:
        blockers.append(
            BaselineBlocker(
                code="candidate_returned",
                message="This scope was returned. Revise and review the requirements again.",
            )
        )
    if not blockers and previous is not None and _same_scope(previous, digest):
        blockers.append(
            BaselineBlocker(
                code="scope_unchanged",
                message=f"The reviewed scope already matches B{previous.version}.",
            )
        )
    return BaselineCandidate(
        blockers=[reason.message for reason in blockers],
        blocking_reasons=blockers,
        next_version=next_version,
        manifest=manifest,
        hash=None if blockers else digest,
        review_comment=feedback.comment if feedback is not None else None,
    )


def return_baseline(
    session: Session,
    project_id: uuid.UUID,
    reviewer_id: uuid.UUID,
    expected_hash: str,
    expected_version: int,
    comment: str,
) -> None:
    project = lock_project(session, project_id)
    candidate = _candidate(session, project, _latest_baseline(session, project_id))
    if candidate.hash != expected_hash or candidate.next_version - 1 != expected_version:
        raise BaselineConflict(
            [
                BaselineBlocker(
                    code="stale_candidate",
                    message="The candidate changed. Review the current scope first.",
                )
            ]
        )
    session.add(
        BaselineFeedback(
            project_id=project_id,
            reviewer_id=reviewer_id,
            candidate_version=candidate.next_version,
            candidate_hash=expected_hash,
            comment=comment,
        )
    )
    session.flush()


def approve_baseline(
    session: Session,
    project_id: uuid.UUID,
    approver: uuid.UUID,
    note: str | None,
    *,
    expected_hash: str | None = None,
    expected_baseline_version: int | None = None,
) -> Baseline:
    project = lock_project(session, project_id)
    role = session.scalar(
        select(ProjectMember.role).where(
            ProjectMember.project_id == project_id, ProjectMember.user_id == approver
        )
    )
    if role not in CONFIRM_ROLES:
        raise PermissionError("Only a project approver or owner can seal a baseline.")
    previous = _latest_baseline(session, project_id)
    if (
        previous is not None
        and previous.hash == expected_hash
        and previous.manifest is not None
        and previous.sealed_by_id == approver
        and expected_baseline_version in (None, previous.version - 1)
    ):
        return previous

    candidate = _candidate(session, project, previous)
    if candidate.hash is None:
        raise BaselineConflict(candidate.blocking_reasons)
    if (
        expected_hash is not None
        and candidate.hash != expected_hash
        or expected_baseline_version is not None
        and expected_baseline_version != candidate.next_version - 1
    ):
        raise BaselineConflict(
            [
                BaselineBlocker(
                    code="stale_candidate",
                    message="The scope changed after preview. Review the new candidate.",
                )
            ]
        )

    return persist_baseline(
        session, candidate.manifest, version=candidate.next_version, approver_id=approver, note=note
    )


def persist_baseline(
    session: Session,
    manifest: BaselineManifest,
    *,
    version: int,
    approver_id: uuid.UUID,
    note: str | None = None,
    sealed_by_id: uuid.UUID | None = None,
) -> Baseline:
    """Persist the reviewed scope while the caller holds the project lock."""
    payload = manifest_data(manifest)
    baseline = Baseline(
        project_id=manifest.project_id,
        version=version,
        hash=manifest_hash(payload),
        manifest=payload,
        sealed_by_id=sealed_by_id or approver_id,
    )
    session.add(baseline)
    session.flush()
    session.add_all(
        BaselineRequirement(baseline_id=baseline.id, requirement_version_id=item.version_id)
        for item in manifest.requirements
    )
    session.add_all(
        [
            Approval(
                baseline_id=baseline.id, approver_id=approver_id, decision="approved", comment=note
            ),
            AuditEvent(
                project_id=baseline.project_id,
                baseline_id=baseline.id,
                actor_id=baseline.sealed_by_id,
                event_type="baseline.sealed",
                manifest_hash=baseline.hash,
            ),
        ]
    )
    session.flush()
    return baseline


def verify_baseline(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID
) -> BaselineVerification:
    return _verify(session, get_baseline(session, project_id, baseline_id))


def _verify(session: Session, baseline: Baseline) -> BaselineVerification:
    result = BaselineVerification(
        baseline_id=baseline.id, status="mismatch", valid=False, manifest_hash=baseline.hash
    )
    if baseline.manifest is None:
        result.status = "unavailable"
        result.reasons.append("This baseline has no saved manifest.")
        return result

    try:
        manifest = BaselineManifest.model_validate(baseline.manifest)
        stored_hash = manifest_hash(baseline.manifest)
    except (ValidationError, KeyError, TypeError, ValueError):
        result.reasons.append("The saved baseline manifest has an invalid format.")
        return result
    if stored_hash != baseline.hash:
        result.reasons.append("The saved manifest does not match its SHA-256 digest.")
    if manifest.project_id != baseline.project_id:
        result.reasons.append("The manifest belongs to another project.")

    scope = {item.version_id: item for item in manifest.requirements}
    rows = session.execute(
        select(Requirement, RequirementVersion)
        .join(RequirementVersion, RequirementVersion.requirement_id == Requirement.id)
        .join(
            BaselineRequirement, BaselineRequirement.requirement_version_id == RequirementVersion.id
        )
        .where(BaselineRequirement.baseline_id == baseline.id)
    ).all()
    if (
        len(scope) != len(manifest.requirements)
        or len({item.key for item in scope.values()}) != len(scope)
        or set(scope) != {version.id for _, version in rows}
        or any(requirement.project_id != baseline.project_id for requirement, _ in rows)
    ):
        result.reasons.append("The sealed requirement memberships differ from the manifest.")
        return result

    rebuilt = []
    for requirement, version in rows:
        if version.validation_status != "confirmed":
            result.reasons.append(f"{requirement.key} is no longer recorded as confirmed.")
        frozen = scope[version.id]
        try:
            actual = scope_requirement(CurrentRequirement(requirement, version))
        except ValidationError:
            result.reasons.append(f"The stored review data for {requirement.key} is incomplete.")
            return result
        # Classification lives on the mutable head and was frozen in the manifest.
        rebuilt.append(
            actual.model_copy(update={"type": frozen.type, "priority": frozen.priority}).model_dump(
                mode="json"
            )
        )
    result.computed_hash = manifest_hash({**baseline.manifest, "requirements": rebuilt})
    if result.computed_hash != baseline.hash and stored_hash == baseline.hash:
        result.reasons.append("The stored requirement versions do not match the sealed scope.")

    audit_hash = session.scalar(
        select(AuditEvent.manifest_hash).where(
            AuditEvent.baseline_id == baseline.id, AuditEvent.event_type == "baseline.sealed"
        )
    )
    if audit_hash is not None and audit_hash != baseline.hash:
        result.reasons.append("The seal event records a different digest.")
    if not result.reasons:
        result.status = "verified"
        result.valid = True
    return result


def diff_baselines(
    session: Session, project_id: uuid.UUID, a_id: uuid.UUID, b_id: uuid.UUID
) -> BaselineComparison:
    before = get_baseline(session, project_id, a_id)
    after = get_baseline(session, project_id, b_id)
    for baseline in (before, after):
        if not _verify(session, baseline).valid:
            raise BaselineIntegrityError(
                f"B{baseline.version} could not be verified for comparison."
            )

    old = {item.key: item for item in BaselineManifest.model_validate(before.manifest).requirements}
    new = {item.key: item for item in BaselineManifest.model_validate(after.manifest).requirements}
    return BaselineComparison(
        from_baseline_id=before.id,
        from_version=before.version,
        to_baseline_id=after.id,
        to_version=after.version,
        differences=[
            _difference(key, old.get(key), new.get(key)) for key in sorted(old.keys() | new)
        ],
    )


def _difference(
    key: str, old: ScopeRequirement | None, new: ScopeRequirement | None
) -> BaselineDifference:
    if old is None:
        status = "added"
    elif new is None:
        status = "removed"
    else:
        status = "unchanged" if old == new else "changed"
    return BaselineDifference(
        key=key,
        status=status,
        old_text=old.text if old else None,
        new_text=new.text if new else None,
        old_version=old.version_number if old else None,
        new_version=new.version_number if new else None,
    )
