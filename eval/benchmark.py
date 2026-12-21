"""Exercise Tenor services on synthetic project fixtures and collect observations."""

import uuid
from collections.abc import Callable
from copy import deepcopy
from functools import partial
from json import dumps
from time import perf_counter, sleep

from app.ai.client import AIProviderError, AIProviderRateLimit
from app.ai.runner import AIOutputRejected, AIResponseError, run_task
from app.models.ai import AIExecution
from app.models.audit import AuditFinding
from app.models.users import Project, ProjectMember, User
from app.schemas.ai import ExtractRequirementsOutput
from app.schemas.architecture import SaveArchitectureRevision
from app.schemas.changes import NewChange, ReviewChange
from app.schemas.projects import ProjectTrialDesign
from app.services import (
    architecture,
    audit,
    baselines,
    changes,
    requirements,
    suggestions,
    trial_design,
)
from dataset import CRITERIA, Gold, normalized
from sqlalchemy import select
from sqlalchemy.orm import Session

PROVIDER_ERRORS = (AIProviderError, AIOutputRejected, AIResponseError)


def _measure[T](samples: list[float], call: Callable[[], T]) -> T:
    start = perf_counter()
    try:
        return _run_with_quota_retry(call)
    finally:
        samples.append(round(1000 * (perf_counter() - start), 3))


def _run_with_quota_retry[T](call: Callable[[], T]) -> T:
    try:
        return call()
    except AIProviderRateLimit as exc:
        if exc.retry_after > 65:
            raise
        print(f"{exc} Retrying once.", flush=True)
        sleep(exc.retry_after)
        return call()


def _project(
    session: Session, actor: User, title: str, design: dict | None = None
) -> Project:
    project = Project(
        owner_id=actor.id, title=title, trial_design=design, ai_enabled=True
    )
    session.add(project)
    session.flush()
    session.add(ProjectMember(project_id=project.id, user_id=actor.id, role="owner"))
    session.flush()
    return project


def _counts(expected: set, actual: set, *, negatives: int | None = None) -> dict:
    return {
        "tp": len(expected & actual),
        "fp": len(actual - expected),
        "fn": len(expected - actual),
        "negatives": negatives,
        "missed": sorted(expected - actual),
        "extra": sorted(actual - expected),
    }


def _intake(
    session: Session,
    project: Project,
    actor: User,
    text: str,
    labels: Gold,
    samples: list[float],
) -> dict:
    result = _measure(
        samples,
        lambda: run_task(
            "extract_requirements",
            project,
            {"text": text},
            ExtractRequirementsOutput,
            session=session,
        ),
    )
    output = ExtractRequirementsOutput.model_validate(result.output)
    expected = {
        (kind, normalized(quote))
        for kind, quotes in (
            ("explicit", labels.intake.explicit),
            ("open_question", labels.intake.open_questions),
        )
        for quote in quotes
    }
    actual = {
        (item.provenance, normalized(item.source_quote or ""))
        for item in output.items
        if item.provenance in {"explicit", "open_question"}
    }
    explicitly_grounded = [
        item for item in output.items if item.provenance == "explicit"
    ]
    staged = not requirements.list_current(session, project.id)
    matching = next(
        (
            suggestion_id
            for suggestion_id, item in zip(
                result.suggestion_ids, output.items, strict=True
            )
            if ("explicit", normalized(item.source_quote or "")) in expected
            and item.provenance == "explicit"
        ),
        None,
    )
    promoted = None
    if matching is not None:
        requirement, _ = suggestions.accept_suggestion(
            session,
            project_id=project.id,
            suggestion_id=matching,
            actor=actor,
        )
        promoted = requirement.requirement.key == "REQ-001"
    session.commit()
    return {
        "metrics": {
            "intake_explicit": _counts(
                {quote for kind, quote in expected if kind == "explicit"},
                {quote for kind, quote in actual if kind == "explicit"},
            ),
            "intake_questions": _counts(
                {quote for kind, quote in expected if kind == "open_question"},
                {quote for kind, quote in actual if kind == "open_question"},
            ),
        },
        "explicit_candidates": len(explicitly_grounded),
        "candidates": len(output.items),
        "candidates_with_source": sum(bool(item.source_quote) for item in output.items),
        "unsupported_explicit_quotes": sum(
            not item.source_quote
            or normalized(item.source_quote) not in normalized(text)
            for item in explicitly_grounded
        ),
        "staged_without_requirement_write": staged,
        "human_promotion_preserved_key": promoted,
        "signature": sorted(
            json_key(item.model_dump(mode="json")) for item in output.items
        ),
    }


def json_key(value: dict) -> str:
    return dumps(value, ensure_ascii=True, sort_keys=True, separators=(",", ":"))


def _audit(
    session: Session, project: Project, actor: User, labels: Gold, samples: list[float]
) -> dict:
    keys = {}
    for i, draft in enumerate(labels.audit.drafts, start=1):
        item = requirements.create_requirement(
            session,
            project_id=project.id,
            actor=actor,
            text=draft.text,
            type="functional",
            source="Synthetic pre-review draft",
            acceptance_criterion=draft.criterion,
        )
        keys[item.version.id] = i
    session.commit()
    audit.run_rules(session, project.id)
    session.commit()
    failed_calls = []
    signatures = []
    semantic = set()
    for version_id, key in keys.items():
        try:
            result = _measure(
                samples, partial(audit.run_ai, session, project.id, version_id)
            )
            output = session.get(AIExecution, result.execution_id).output
            # The UI deduplicates matching rule and AI evidence on insert.
            # Score the grounded execution output before that deduplication.
            semantic.update((key, finding["type"]) for finding in output["findings"])
            signatures.extend(
                f"{key}:{json_key(finding)}" for finding in output["findings"]
            )
            session.commit()
        except PROVIDER_ERRORS as exc:
            session.rollback()
            failed_calls.append({"draft": key, "error": type(exc).__name__})
    try:
        nfr = _measure(samples, lambda: audit.run_ai(session, project.id, None))
        nfr_count = len(nfr.recommendations)
        signatures.extend(
            f"nfr:{json_key(item)}"
            for item in session.get(AIExecution, nfr.execution_id).output["items"]
        )
        session.commit()
    except PROVIDER_ERRORS as exc:
        session.rollback()
        failed_calls.append({"draft": "project NFRs", "error": type(exc).__name__})
        nfr_count = None

    rows = session.scalars(
        select(AuditFinding).where(AuditFinding.requirement_version_id.in_(keys))
    )
    by_source: dict[str, set] = {"rule": set(), "ai": semantic}
    for finding in rows:
        by_source[finding.source].add(
            (keys[finding.requirement_version_id], finding.type)
        )
    expected = {(item.requirement, item.type) for item in labels.audit.defects}
    negatives = len(keys) * len(CRITERIA) - len(expected)
    return {
        "metrics": {
            "rule_audit": _counts(expected, by_source["rule"], negatives=negatives),
            "ai_audit": _counts(expected, by_source["ai"], negatives=negatives),
            "combined_audit": _counts(
                expected, by_source["rule"] | by_source["ai"], negatives=negatives
            ),
        },
        "failures": failed_calls,
        "nfr_suggestions": nfr_count,
        "signature": sorted(signatures) if not failed_calls else None,
    }


def _baseline(session: Session, project: Project, actor: User, labels: Gold):
    trial_design.draft_requirements(session, project.id, actor)
    extra = labels.reviewed.extra
    requirements.create_requirement(
        session,
        project_id=project.id,
        actor=actor,
        text=extra.text,
        type="functional",
        source="Reviewed export requirement from the brief",
        acceptance_criterion=extra.acceptance,
    )
    for item in requirements.list_current(session, project.id):
        requirements.review_version(
            session,
            requirement=item.requirement,
            actor=actor,
            role="owner",
            version_number=item.version.version_number,
        )
    preview = baselines.preview_baseline(session, project.id)
    return baselines.approve_baseline(
        session,
        project.id,
        actor.id,
        "Reviewed benchmark fixture",
        expected_hash=preview.hash,
        expected_baseline_version=preview.next_version - 1,
    )


def _reviewed_flow(
    session: Session, project: Project, actor: User, labels: Gold
) -> dict:
    baseline = _baseline(session, project, actor, labels)
    original_hash = baseline.hash
    original = deepcopy(baseline.manifest)
    model = trial_design.draft_architecture(session, project.id, baseline.id)
    revision = architecture.save_revision(
        session,
        project.id,
        actor.id,
        SaveArchitectureRevision(
            baseline_id=baseline.id, expected_revision=0, model=model
        ),
    )
    coverage = architecture.get_coverage(session, revision)
    component_links = {
        (item.key, artifact.name)
        for item in coverage.requirements
        for artifact in item.components
    }
    test_links = {
        (item.key, artifact.name)
        for item in coverage.requirements
        for artifact in item.planned_tests
    }
    diagrams = {
        "business": architecture.project_mermaid(session, revision, "business"),
        "technical": architecture.project_mermaid(session, revision, "technical"),
    }
    gold = labels.gold
    proposal = gold.change
    target = next(
        item for item in coverage.requirements if item.key == proposal.requirement
    )
    change = changes.create_change(
        session,
        project.id,
        actor.id,
        NewChange.model_validate(
            {
                "baseline_id": baseline.id,
                "architecture_revision_id": revision.id,
                "proposal": {
                    "title": "Add reviewer confirmation",
                    "rationale": "Record the reviewer decision.",
                    "operations": [
                        {
                            "operation": "edit",
                            "version_id": target.version_id,
                            "text": proposal.text,
                            "acceptance_criterion": proposal.criterion,
                        }
                    ],
                },
            }
        ),
    )
    changes.analyze_change(session, project.id, change.id, 1)
    run = changes.change_response(session, change).current_run
    expected_impact = {
        (kind, name)
        for kind, names in (
            ("component", proposal.expected_components),
            ("test", proposal.expected_tests),
        )
        for name in names
    }
    actual_impact = {
        (item.artifact_type, item.name)
        for item in run.snapshot.impacts
        if item.artifact_type in {"component", "test"}
    }
    changes.review_change(
        session,
        project.id,
        change.id,
        actor.id,
        ReviewChange(expected_hash=run.hash, decision="approved"),
    )
    changes.apply_change(session, project.id, change.id, actor, run.hash)
    session.refresh(baseline)
    return {
        "metrics": {
            "reviewed_keys": _counts(
                set(gold.requirement_keys), {item.key for item in coverage.requirements}
            ),
            "components": _counts(
                set(gold.components), {node.name for node in model.nodes}
            ),
            "component_trace": _counts(set(gold.component_links), component_links),
            "test_trace": _counts(set(gold.test_links), test_links),
            "change_impact": _counts(expected_impact, actual_impact),
        },
        "diagrams": diagrams,
        "justified_components": sum(
            bool(node.requirement_version_ids) for node in model.nodes
        ),
        "total_components": len(model.nodes),
        "verified_baselines": sum(
            baselines.verify_baseline(session, project.id, baseline_id).valid
            for baseline_id in (baseline.id, change.result_baseline_id)
        ),
        "prior_baseline_preserved": baseline.hash == original_hash
        and baseline.manifest == original,
        "change_applied": change.status == "applied",
    }


def run_case(session: Session, case: tuple[str, str, Gold], repeat: int) -> dict:
    case_id, text, labels = case
    actor = User(
        email=f"{uuid.uuid4().hex}@benchmark.invalid", hashed_password="unusable"
    )
    session.add(actor)
    session.flush()
    intake = _project(session, actor, f"{labels.title} intake")
    defects = _project(session, actor, f"{labels.title} audit")
    design = ProjectTrialDesign(
        version=1,
        goal=labels.title,
        users=sorted({s.actor for s in labels.reviewed.workflow}),
        success_check=None,
        workflow=[step.model_dump() for step in labels.reviewed.workflow],
    )
    reviewed = _project(session, actor, labels.title, design.model_dump(mode="json"))
    session.commit()
    row = {"case": case_id, "repeat": repeat, "task_ms": []}
    try:
        row["intake"] = _intake(session, intake, actor, text, labels, row["task_ms"])
    except PROVIDER_ERRORS as exc:
        session.rollback()
        row["intake"] = {"error": type(exc).__name__}
    row["audit"] = _audit(session, defects, actor, labels, row["task_ms"])
    row["workflow"] = _reviewed_flow(session, reviewed, actor, labels)
    session.commit()
    return row
