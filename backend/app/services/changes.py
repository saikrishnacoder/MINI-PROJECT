"""Govern scope changes and seal their result under the project lock."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.hashing import canonical_hash
from app.models.architecture import ArchitectureRevision
from app.models.baselines import Baseline
from app.models.changes import ChangeDecision, ChangeImpactRun, ChangeRequest
from app.models.users import ProjectMember, User
from app.schemas.baselines import BaselineChange, BaselineManifest
from app.schemas.changes import (
    ChangeProposal,
    ChangeResponse,
    ChangeSummary,
    DecisionResponse,
    ImpactSnapshot,
    NewChange,
    ReviewChange,
    RunResponse,
    UpdateChange,
    WorkingVersion,
)
from app.schemas.prototypes import PrototypeIssueState
from app.services import (
    architecture,
    baselines,
    change_analysis,
    change_propagation,
    prototype_impact,
    prototype_issues,
    requirements,
)


class ChangeConflict(ValueError):
    """The change cannot advance from its current state or selected inputs."""


class InvalidProposal(ValueError):
    """The proposed operations do not match the sealed scope."""


def list_changes(session: Session, project_id: uuid.UUID) -> list[ChangeSummary]:
    rows = session.scalars(
        select(ChangeRequest)
        .where(ChangeRequest.project_id == project_id, ChangeRequest.proposal.is_not(None))
        .order_by(ChangeRequest.number.desc())
    )
    return [ChangeSummary.model_validate(row) for row in rows]


def get_change(session: Session, project_id: uuid.UUID, change_id: uuid.UUID) -> ChangeRequest:
    change = session.scalar(
        select(ChangeRequest)
        .where(
            ChangeRequest.id == change_id,
            ChangeRequest.project_id == project_id,
            ChangeRequest.proposal.is_not(None),
        )
        .execution_options(populate_existing=True)
    )
    if change is None:
        raise LookupError("Change request not found.")
    return change


def _context(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID, model_id: uuid.UUID
) -> tuple[Baseline, BaselineManifest, ArchitectureRevision]:
    baseline, manifest = architecture.get_sealed_baseline(session, project_id, baseline_id)
    model = architecture.get_revision(session, project_id, model_id)
    if model.baseline_id != baseline.id:
        raise InvalidProposal("The architecture revision must belong to the source baseline.")
    return baseline, manifest, model


def _stale_reason(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID, model_id: uuid.UUID
) -> str | None:
    head = session.scalar(
        select(Baseline.id)
        .where(Baseline.project_id == project_id)
        .order_by(Baseline.version.desc())
        .limit(1)
    )
    if head != baseline_id:
        return (
            "The source baseline is no longer current. Start a change against the current baseline."
        )
    latest = architecture.latest_revision(session, project_id, baseline_id)
    if latest is None or latest.id != model_id:
        return "Update this proposal to use the latest architecture revision and analyze again."
    return None


def _require_current(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID, model_id: uuid.UUID
) -> None:
    reason = _stale_reason(session, project_id, baseline_id, model_id)
    if reason:
        raise ChangeConflict(reason)


def _validate_proposal(proposal: ChangeProposal, manifest: BaselineManifest) -> None:
    scope = {item.version_id: item for item in manifest.requirements}
    remaining = len(scope)
    for op in proposal.operations:
        if op.operation == "add":
            if not scope.keys() >= set(op.related_version_ids):
                raise InvalidProposal(
                    "Related requirements must be versions in the source baseline."
                )
            remaining += 1
            continue
        original = scope.get(op.version_id)
        if original is None:
            raise InvalidProposal(
                "Edits and removals must target a version in the source baseline."
            )
        if op.operation == "remove":
            remaining -= 1
        elif (op.text, op.acceptance_criterion) == (original.text, original.acceptance_criterion):
            raise InvalidProposal(f"{original.key} has no proposed wording or criterion change.")
    if remaining == 0:
        raise InvalidProposal("The resulting baseline must contain at least one requirement.")


def create_change(
    session: Session, project_id: uuid.UUID, author_id: uuid.UUID, payload: NewChange
) -> ChangeRequest:
    project = requirements.lock_project(session, project_id)
    if project.status != "active":
        raise ChangeConflict("Only active projects can accept a change request.")
    _, manifest, _ = _context(
        session, project_id, payload.baseline_id, payload.architecture_revision_id
    )
    _require_current(session, project_id, payload.baseline_id, payload.architecture_revision_id)
    _validate_proposal(payload.proposal, manifest)
    if payload.prototype_issue_id is not None:
        issue = prototype_issues.get_issue(session, project_id, payload.prototype_issue_id)
        if issue.change_id is not None:
            raise ChangeConflict("This prototype issue already has a change request.")
    number = project.next_change_number
    project.next_change_number += 1
    change = ChangeRequest(
        project_id=project_id,
        source_baseline_id=payload.baseline_id,
        architecture_revision_id=payload.architecture_revision_id,
        requested_by_id=author_id,
        number=number,
        revision=1,
        status="draft",
        description=payload.proposal.title,
        proposal=payload.proposal.model_dump(mode="json"),
        prototype_issue_id=payload.prototype_issue_id,
    )
    session.add(change)
    session.flush()
    return change


def update_change(
    session: Session, project_id: uuid.UUID, change_id: uuid.UUID, payload: UpdateChange
) -> ChangeRequest:
    project = requirements.lock_project(session, project_id)
    change = get_change(session, project_id, change_id)
    if change.revision != payload.expected_revision:
        raise ChangeConflict("The proposal has been edited. Reload it before saving.")
    baseline_id = change.source_baseline_id
    if payload.redraft_baseline_id is not None:
        # An issue has a single change request. Keep its past runs and decisions
        # while starting a new revision against the latest approved scope.
        if (
            project.status != "active"
            or change.prototype_issue_id is None
            or change.status not in {"draft", "analyzed", "approved", "rejected"}
            or payload.redraft_baseline_id == baseline_id
        ):
            raise ChangeConflict(
                "Only an unapplied issue from an earlier baseline can be redrafted."
            )
        baseline_id = payload.redraft_baseline_id
    elif change.status not in {"draft", "analyzed", "approved"}:
        raise ChangeConflict("Only a change that is still under consideration can be edited.")
    _, manifest, _ = _context(session, project_id, baseline_id, payload.architecture_revision_id)
    _require_current(session, project_id, baseline_id, payload.architecture_revision_id)
    _validate_proposal(payload.proposal, manifest)
    change.source_baseline_id = baseline_id
    change.proposal = payload.proposal.model_dump(mode="json")
    change.description = payload.proposal.title
    change.architecture_revision_id = payload.architecture_revision_id
    change.revision += 1
    change.status = "draft"
    change.decision = None
    session.flush()
    return change


def _run(session: Session, change: ChangeRequest) -> ChangeImpactRun | None:
    return session.scalar(
        select(ChangeImpactRun).where(
            ChangeImpactRun.change_request_id == change.id,
            ChangeImpactRun.revision == change.revision,
        )
    )


def _decision(session: Session, run: ChangeImpactRun) -> ChangeDecision | None:
    return session.scalar(select(ChangeDecision).where(ChangeDecision.impact_run_id == run.id))


def _run_response(run: ChangeImpactRun, decision: ChangeDecision | None) -> RunResponse:
    return RunResponse(
        id=run.id,
        hash=run.hash,
        snapshot=ImpactSnapshot.model_validate(run.snapshot),
        decision=DecisionResponse.model_validate(decision) if decision else None,
        created_at=run.created_at,
    )


def change_response(session: Session, change: ChangeRequest) -> ChangeResponse:
    run = _run(session, change)
    stale = None
    report = _run_response(run, _decision(session, run)) if run else None
    if change.status not in {"rejected", "applied"}:
        stale = _stale_reason(
            session, change.project_id, change.source_baseline_id, change.architecture_revision_id
        )
        if not stale and report:
            try:
                _check_requirement_heads(session, change, report.snapshot)
            except ChangeConflict as exc:
                stale = str(exc)
    issue = (
        prototype_issues.get_issue(session, change.project_id, change.prototype_issue_id)
        if change.prototype_issue_id is not None
        else None
    )
    return ChangeResponse(
        **ChangeSummary.model_validate(change).model_dump(),
        proposal=ChangeProposal.model_validate(change.proposal),
        current_run=report,
        stale_reason=stale,
        prototype_issue=(
            PrototypeIssueState.model_validate(issue.model_dump(exclude={"model"}))
            if issue is not None
            else None
        ),
    )


def list_runs(session: Session, change: ChangeRequest) -> list[RunResponse]:
    records = session.execute(
        select(ChangeImpactRun, ChangeDecision)
        .outerjoin(ChangeDecision, ChangeDecision.impact_run_id == ChangeImpactRun.id)
        .where(ChangeImpactRun.change_request_id == change.id)
        .order_by(ChangeImpactRun.revision.desc())
    )
    return [_run_response(run, decision) for run, decision in records]


def analyze_change(
    session: Session,
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    expected_revision: int,
    recommendation: str | None = None,
) -> ChangeRequest:
    requirements.lock_project(session, project_id)
    change = get_change(session, project_id, change_id)
    if change.revision != expected_revision:
        raise ChangeConflict("The proposal has changed. Reload it before analyzing.")
    _require_current(
        session, project_id, change.source_baseline_id, change.architecture_revision_id
    )
    if change.status == "analyzed":
        return change
    if change.status != "draft":
        raise ChangeConflict("Only draft proposals can start a new analysis.")
    baseline, manifest, model = _context(
        session, project_id, change.source_baseline_id, change.architecture_revision_id
    )
    proposal = ChangeProposal.model_validate(change.proposal)
    _validate_proposal(proposal, manifest)
    scope = {item.version_id: item for item in manifest.requirements}
    affected = [scope[op.version_id] for op in proposal.operations if op.operation != "add"]
    live = _live_requirements(session, project_id, {item.requirement_id for item in affected})
    if len(live) != len(affected):
        raise ChangeConflict("An edited or removed requirement is no longer available.")
    working = [
        WorkingVersion(
            requirement_id=item.requirement_id,
            baseline_version_id=item.version_id,
            version_id=live[item.requirement_id].version.id,
            key=item.key,
            number=live[item.requirement_id].version.version_number,
            text=live[item.requirement_id].version.text,
            acceptance_criterion=live[item.requirement_id].version.acceptance_criterion,
        )
        for item in affected
    ]
    issue = (
        prototype_issues.get_issue(session, project_id, change.prototype_issue_id)
        if change.prototype_issue_id is not None
        else None
    )
    current_versions = {}
    if issue is not None and issue.baseline_id != baseline.id:
        _, tested_scope = architecture.get_sealed_baseline(session, project_id, issue.baseline_id)
        versions_by_requirement = {
            item.requirement_id: item.version_id for item in manifest.requirements
        }
        current_versions = {
            item.version_id: versions_by_requirement[item.requirement_id]
            for item in tested_scope.requirements
            if item.requirement_id in versions_by_requirement
        }
    snapshot = change_analysis.analyze(
        change,
        proposal,
        baseline,
        manifest,
        model,
        working,
        issue,
        current_versions=current_versions,
    )
    snapshot.recommendation = recommendation
    if issue is not None:
        snapshot.prototype = prototype_impact.review_screens(
            issue, snapshot, manifest, current_versions=current_versions
        )
    data = snapshot.model_dump(mode="json")
    session.add(
        ChangeImpactRun(
            change_request_id=change.id,
            revision=change.revision,
            snapshot=data,
            hash=canonical_hash(data),
        )
    )
    change.status = "analyzed"
    session.flush()
    return change


def _approved_role(session: Session, project_id: uuid.UUID, actor_id: uuid.UUID) -> str:
    role = session.scalar(
        select(ProjectMember.role).where(
            ProjectMember.project_id == project_id, ProjectMember.user_id == actor_id
        )
    )
    if role not in requirements.CONFIRM_ROLES:
        raise PermissionError("Only a project approver or owner can approve or apply changes.")
    return role


def _reviewed_run(session: Session, change: ChangeRequest, expected_hash: str) -> ChangeImpactRun:
    run = _run(session, change)
    if run is None or run.hash != expected_hash:
        raise ChangeConflict("The impact report changed. Review the current analysis.")
    return run


def _live_requirements(
    session: Session, project_id: uuid.UUID, affected: set[uuid.UUID]
) -> dict[uuid.UUID, requirements.CurrentRequirement]:
    if not affected:
        return {}
    return {
        item.requirement.id: item
        for item in requirements.list_current(session, project_id)
        if item.requirement.id in affected and item.requirement.current_status != "superseded"
    }


def _check_requirement_heads(
    session: Session, change: ChangeRequest, snapshot: ImpactSnapshot
) -> dict[uuid.UUID, requirements.CurrentRequirement]:
    expected = {item.requirement_id: item.version_id for item in snapshot.working_versions}
    live = _live_requirements(session, change.project_id, set(expected))
    if {key: item.version.id for key, item in live.items()} != expected:
        raise ChangeConflict(
            "A targeted working version changed. Save the proposal and analyze it again."
        )
    return {
        item.baseline_version_id: live[item.requirement_id] for item in snapshot.working_versions
    }


def review_change(
    session: Session,
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    reviewer_id: uuid.UUID,
    payload: ReviewChange,
) -> ChangeRequest:
    project = requirements.lock_project(session, project_id)
    role = _approved_role(session, project_id, reviewer_id)
    change = get_change(session, project_id, change_id)
    run = _reviewed_run(session, change, payload.expected_hash)
    recorded = _decision(session, run)
    if (
        recorded
        and recorded.reviewer_id == reviewer_id
        and recorded.decision == payload.decision
        and recorded.note == payload.note
    ):
        return change
    if change.status != "analyzed" or recorded is not None:
        raise ChangeConflict("This proposal already has a decision or needs analysis.")
    if payload.decision == "approved":
        if project.status != "active":
            raise ChangeConflict("Only active projects can approve a change.")
        _require_current(
            session, project_id, change.source_baseline_id, change.architecture_revision_id
        )
        _check_requirement_heads(session, change, ImpactSnapshot.model_validate(run.snapshot))
    session.add(
        ChangeDecision(
            impact_run_id=run.id,
            reviewer_id=reviewer_id,
            role=role,
            decision=payload.decision,
            note=payload.note,
        )
    )
    change.status = payload.decision
    change.decision = payload.decision
    session.flush()
    return change


def apply_change(
    session: Session, project_id: uuid.UUID, change_id: uuid.UUID, actor: User, expected_hash: str
) -> ChangeRequest:
    project = requirements.lock_project(session, project_id)
    _approved_role(session, project_id, actor.id)
    change = get_change(session, project_id, change_id)
    run = _reviewed_run(session, change, expected_hash)
    if change.status == "applied":
        return change
    decision = _decision(session, run)
    if change.status != "approved" or decision is None or decision.decision != "approved":
        raise ChangeConflict("Approve the exact analyzed proposal before applying it.")
    if project.status != "active":
        raise ChangeConflict("Only active projects can apply a change.")
    blockers = baselines.governance_blockers(session, project_id)
    if blockers:
        raise ChangeConflict(" ".join(reason.message for reason in blockers))
    _require_current(
        session, project_id, change.source_baseline_id, change.architecture_revision_id
    )
    baseline, manifest, model = _context(
        session, project_id, change.source_baseline_id, change.architecture_revision_id
    )
    snapshot = ImpactSnapshot.model_validate(run.snapshot)
    if (
        snapshot.baseline_id != baseline.id
        or snapshot.architecture_revision_id != model.id
        or snapshot.baseline_hash != baseline.hash
        or snapshot.graph_hash != model.hash
        or snapshot.proposal_revision != change.revision
        or snapshot.proposal.model_dump(mode="json") != change.proposal
    ):
        raise ChangeConflict("The approved snapshot no longer matches the change.")
    live = _check_requirement_heads(session, change, snapshot)
    reviewer = session.get(User, decision.reviewer_id)
    scope = {item.version_id: item for item in manifest.requirements}
    replacements = {}
    additions = []
    source = f"change_request:{change.id}"
    for op in snapshot.proposal.operations:
        if op.operation == "remove":
            removed = live[op.version_id].requirement
            removed.current_status = "superseded"
            del scope[op.version_id]
            replacements[op.version_id] = None
            continue
        if op.operation == "add":
            draft = requirements.create_requirement(
                session,
                project_id=project_id,
                actor=actor,
                text=op.text,
                type=op.type,
                priority=op.priority,
                source=source,
                rationale=snapshot.proposal.rationale,
                acceptance_criterion=op.acceptance_criterion,
            )
        else:
            existing = live[op.version_id]
            original = scope.pop(op.version_id)
            version = requirements.add_version(
                session,
                requirement=existing.requirement,
                actor=actor,
                expected_version=existing.version.version_number,
                source=source,
                changes={
                    "text": op.text,
                    "acceptance_criterion": op.acceptance_criterion,
                    "rationale": snapshot.proposal.rationale,
                    "provenance": "human",
                    "quality_score": None,
                    "type": original.type,
                    "priority": original.priority,
                },
            )
            draft = requirements.CurrentRequirement(
                requirement=existing.requirement, version=version
            )
        confirmed = requirements.review_version(
            session,
            requirement=draft.requirement,
            actor=reviewer,
            role=decision.role,
            version_number=draft.version.version_number,
            note=decision.note,
        )
        scope[confirmed.id] = baselines.scope_requirement(
            requirements.CurrentRequirement(requirement=draft.requirement, version=confirmed)
        )
        if op.operation == "add":
            additions.append((confirmed.id, op.related_version_ids))
        else:
            replacements[op.version_id] = confirmed.id
    candidate = manifest.model_copy(
        update={
            "requirements": sorted(scope.values(), key=lambda item: item.key),
            "change": BaselineChange(
                parent_baseline_id=baseline.id,
                parent_baseline_version=baseline.version,
                parent_baseline_hash=baseline.hash,
                request_id=change.id,
                request_number=change.number,
                approved_impact_hash=run.hash,
            ),
        }
    )
    result = baselines.persist_baseline(
        session,
        candidate,
        version=baseline.version + 1,
        approver_id=decision.reviewer_id,
        sealed_by_id=actor.id,
        note=decision.note,
    )
    change_propagation.carry_forward(
        session, model, result, decision.reviewer_id, replacements, additions
    )
    change.result_baseline_id = result.id
    change.status = "applied"
    session.flush()
    return change
