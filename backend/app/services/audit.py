"""Run deterministic audits and store only source-grounded semantic findings."""

import re
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.ai.redact import EMAIL, PHONE, SECRET, redact
from app.ai.runner import AIDisabled, run_task
from app.domain.hashing import canonical_hash
from app.models.ai import AIExecution, AISuggestion
from app.models.audit import AuditFinding
from app.models.requirements import Requirement, RequirementVersion
from app.models.users import Project, User
from app.schemas.audit import (
    AuditRunResponse,
    AuditSummary,
    FindingDecision,
    FindingDecisionResponse,
    FindingResponse,
    FindingStatus,
    NfrRecommendation,
    Origin,
    ProjectNfrOutput,
    ProjectNfrRecommendation,
    SemanticAuditOutput,
    SemanticFinding,
    Severity,
)
from app.schemas.requirements import RequirementVersionResponse
from app.services import requirements
from app.services.audit_rules import (
    AMBIGUOUS,
    PLACEHOLDER,
    UNBOUNDED_TIME,
    RuleFinding,
    active_rule_items,
    evaluate_rules,
)

SEMANTIC_TASK = "audit_requirement"
NFR_TASK = "audit_project_nfr"
PEER_LIMIT = 12
PEER_TEXT_LIMIT = 320
FINDING_BATCH_SIZE = 500


class AuditConflict(ValueError):
    """The requested audit or finding action no longer applies."""


class InvalidFindingAction(ValueError):
    """A finding lacks the requested action's prerequisites."""


@dataclass(frozen=True)
class AuditProject:
    id: uuid.UUID
    title: str
    ai_enabled: bool


def _current_items(
    session: Session, project_id: uuid.UUID
) -> list[requirements.CurrentRequirement]:
    return active_rule_items(requirements.list_current(session, project_id))


def _rule_row(item: RuleFinding) -> dict:
    return {
        "requirement_version_id": item.version_id,
        "type": item.type,
        "severity": item.severity,
        "source": "rule",
        "evidence": item.evidence,
        "suggestion": item.suggestion,
        "fingerprint": canonical_hash({"type": item.type, "evidence": item.evidence}),
    }


def _save(session: Session, rows: list[dict]) -> int:
    saved = 0
    # Keep INSERT parameter counts bounded while committing the entire audit together.
    for offset in range(0, len(rows), FINDING_BATCH_SIZE):
        statement = (
            insert(AuditFinding)
            .values(rows[offset : offset + FINDING_BATCH_SIZE])
            .on_conflict_do_nothing(constraint="uq_audit_finding_fingerprint")
            .returning(AuditFinding.id)
        )
        saved += len(session.scalars(statement).all())
    return saved


def run_rules(session: Session, project_id: uuid.UUID) -> int:
    requirements.lock_project(session, project_id)
    findings = evaluate_rules(_current_items(session, project_id)).findings
    return _save(session, [_rule_row(item) for item in findings])


def _recommendations(session: Session, execution_id: uuid.UUID) -> list[ProjectNfrRecommendation]:
    rows = session.scalars(
        select(AISuggestion)
        .where(
            AISuggestion.execution_id == execution_id,
            AISuggestion.target_table == NFR_TASK,
        )
        .order_by(AISuggestion.payload["category"].astext)
    )
    return [
        ProjectNfrRecommendation(
            id=suggestion.id, recommendation=NfrRecommendation.model_validate(suggestion.payload)
        )
        for suggestion in rows
    ]


def summary(session: Session, project_id: uuid.UUID) -> AuditSummary:
    quality = evaluate_rules(_current_items(session, project_id), include_findings=False).quality
    execution_id = session.scalar(
        select(AIExecution.id)
        .where(AIExecution.project_id == project_id, AIExecution.task == NFR_TASK)
        .order_by(AIExecution.created_at.desc(), AIExecution.id.desc())
        .limit(1)
    )
    return AuditSummary(
        quality=quality,
        nfr_execution_id=execution_id,
        recommendations=_recommendations(session, execution_id) if execution_id else [],
    )


def _requirement_context(item: requirements.CurrentRequirement) -> dict:
    return {
        "key": item.requirement.key,
        "type": item.requirement.type,
        "text": item.version.text,
        "acceptance_criterion": item.version.acceptance_criterion,
    }


def _peers(
    items: list[requirements.CurrentRequirement], target: requirements.CurrentRequirement
) -> list[requirements.CurrentRequirement]:
    terms = set(re.findall(r"\w{3,}", target.version.text.casefold()))
    peers = [item for item in items if item.version.id != target.version.id]
    peers.sort(
        key=lambda item: (
            -len(terms.intersection(re.findall(r"\w{3,}", item.version.text.casefold()))),
            item.requirement.key,
        )
    )
    return peers[:PEER_LIMIT]


def _supported_comparison(kind: str, suggestion: str, target: str, peers: set[str]) -> bool:
    """A finding about two other requirements does not belong to this target."""
    if kind not in {"consistency", "duplication"}:
        return True
    references = set(re.findall(r"\bREQ-\d+\b", suggestion.upper()))
    others = references - {target}
    if not others.issubset(peers):
        return False
    if kind == "duplication":
        return bool(others)
    # Internal contradictions need no external reference. A multi-peer conflict
    # must identify how the target participates, as requested by prompt v3.
    return len(others) < 2 or target in references


def _single_capability(text: str, suggestion: str) -> bool:
    """Reject splitting one capability into its inputs or an inferred follow-up."""
    match = re.search(r"\b(?:must|shall) be able to (\w+)\b(.*)", text, re.I | re.S)
    if not match or re.search(
        r"\b(?:must|shall|and|then|also)\b|[.;:\n]", text[: match.start()], re.I
    ):
        return False
    verb, rest = match.groups()
    # Coordination, separate sentences and enumerations may contain more duties.
    if not re.search(
        r"[,;:/&+\n]|[.!?]\s+\S|\b(and|or|then|also|while|plus|must|shall|to)\b", rest, re.I
    ):
        return True
    # A proposed split that repeats the same single predicate on two inputs.
    return (
        len(re.findall(r"\b(?:must|shall) be able to " + re.escape(verb) + r"\b", suggestion, re.I))
        >= 2
        and len(re.findall(r"\b" + re.escape(verb) + r"\b", text, re.I)) == 1
        and not re.search(r"\b(?:must|shall|then|also)\b|[;.!?]\s+\S", rest, re.I)
    )


def _checked_capability(text: str, criterion: str | None) -> bool:
    """Require both the complete action and a separate, observable result."""
    if not criterion:
        return False
    combined = f"{text} {criterion}"
    if any(pattern.search(combined) for pattern in (PLACEHOLDER, AMBIGUOUS, UNBOUNDED_TIME)):
        return False
    action = re.search(r"\b(?:must|shall) be able to (.+?)[.!?]?$", text.strip(), re.I)
    if not action or re.search(r"\b(?:must|shall)\b", action[1], re.I):
        return False
    check = " ".join(criterion.casefold().split())
    action_text = " ".join(action[1].casefold().split())
    _, found, result = check.partition(action_text)
    if not found or not re.search(r"[,;.]|\bthen\b", result):
        return False
    return bool(
        re.search(
            r"\b(?:shows?|displays?|returns?|records?|creates?|receives?|lists?)\s+"
            r"(?!something\b|anything\b|it\b|the result\b)\w+\s+\w+",
            result,
        )
    )


def _asks_for_implementation(suggestion: str) -> bool:
    # Keep findings that identify a distinct failure mode or conflicting outcomes.
    if re.search(
        r"\b(?:fail\w*|error\w*|except\w*|unless|conflict\w*|contradict\w*|"
        r"mismatch\w*|invalid|unauthorized|denied|duplicate\w*|timeout\w*)\b",
        suggestion,
        re.I,
    ):
        return False
    return bool(
        re.search(
            r"\b(?:define|specify|clarify|describe|provide)\s+(?:the |an? )?"
            r"(?:specific |expected |objective )?(?:UI|interface|mechanism|system state|"
            r"system response|outcome|output|notification|data or notification)\b",
            suggestion,
            re.I,
        )
    )


def _same_missing_limit(quote: str, suggestion: str, unresolved: set[str]) -> bool:
    """Keep independent measurement problems, including in compound requirements."""
    limits = list(PLACEHOLDER.finditer(quote))
    if len(limits) != 1 or limits[0].group().casefold() not in unresolved:
        return False
    if re.search(r"\b(?:and|also|then|or)\b|[;.!?]\s+\S", quote, re.I):
        return False
    if AMBIGUOUS.search(quote) or UNBOUNDED_TIME.search(quote):
        return False
    if re.search(r"\b(?:start|end|clock|unit|method|event)s?\b", suggestion, re.I):
        return False
    limit_request = re.search(
        r"\b(?:threshold|duration|measurable (?:boundary|limit|target)|"
        r"time (?:limit|frame|window)|deadline|numeric(?:al)? value)\b",
        suggestion,
        re.I,
    )
    # Measuring a duration gives no pass/fail result until its limit is set.
    missing_duration = re.match(
        r"\s*(?:ms|s|sec|mins?|milliseconds?|seconds?|minutes?|hours?|days?)\b",
        quote[limits[0].end() :],
        re.I,
    )
    return bool(
        limit_request
        or (
            missing_duration
            and re.search(r"\bpass\s*[/ -]\s*fail\b", suggestion, re.I)
            and re.search(r"\b(?:timing|time|elapsed|latency|speed)\b", suggestion, re.I)
        )
    )


def _format_example_only(finding: SemanticFinding, text: str, criterion: str | None) -> bool:
    """A single invented file format does not establish an ambiguous or untestable action."""
    if (
        not criterion
        or finding.severity not in {"low", "medium"}
        or finding.type not in {"ambiguity", "testability"}
        or not re.search(r"\b(?:export|download|upload|import|print)\b", finding.evidence, re.I)
        or any(p.search(finding.evidence) for p in (AMBIGUOUS, UNBOUNDED_TIME, PLACEHOLDER))
    ):
        return False
    match = re.fullmatch(
        r"(?:define|clarify|specify) (?:what constitutes|the meaning of) "
        r"['\"‘“]([^'\"’”]+)['\"’”]\s*\((?:e\.g\.,?|for example,?)\s+([^()]+)\)\.?",
        finding.suggestion.strip(),
        re.I,
    )
    if not match or match[1].casefold() not in finding.evidence.casefold():
        return False
    example = match[2]
    formats = r"\b(?:csv|xlsx|pdf|xml|json|tsv|txt)\b"
    return (
        len(re.findall(formats, example, re.I)) == 1
        and not re.search(formats, f"{text} {criterion}", re.I)
        and not re.search(
            r"\b(?:formats?|extensions?|encoding|delimiters?|schemas?)\b",
            f"{text} {criterion}",
            re.I,
        )
        and not re.search(
            r"[,;]|\b(?:or|versus|instead|rather|if|unless|when|error)\b", example, re.I
        )
    )


def _classify_omission(
    finding: SemanticFinding, candidates: list[SemanticFinding], criterion: str | None
) -> SemanticFinding | None:
    """Distinguish a missing decision from uncertainty about an existing qualifier."""
    quote = finding.evidence.strip()
    if PLACEHOLDER.search(quote):
        return finding
    trigger_request = re.search(r"\b(?:triggers?|conditions?)\b", finding.suggestion, re.I)
    unclear = [
        other for other in candidates if other.type == "ambiguity" and other.evidence in quote
    ]
    if trigger_request:
        if any(
            re.search(r"\b(?:when|triggers?|triggering|conditions?)\b", other.suggestion, re.I)
            for other in unclear
        ):
            return None
        # The model quoted a trigger, but it leaves the decision to the reader.
        if not criterion and re.fullmatch(
            r"(?:as|if|when) (?:needed|necessary|required|appropriate|applicable)", quote, re.I
        ):
            return finding.model_copy(update={"type": "ambiguity"})
    if criterion:
        return finding
    checks = [
        other for other in candidates if other.type == "testability" and other.evidence in quote
    ]
    if re.match(
        r"(?:add|provide|define|specify|include) (?:an? |the )?"
        r"(?:measurable )?acceptance criteri(?:on|a)\b",
        finding.suggestion,
        re.I,
    ):
        if checks:
            return None
        if unclear:
            return finding.model_copy(update={"type": "testability"})
    # Both effects of the same unbounded timing word are already represented.
    if (
        UNBOUNDED_TIME.fullmatch(quote)
        and any(other.evidence == quote for other in unclear)
        and any(other.evidence == quote for other in checks)
        and re.search(
            r"\b(?:maximum (?:allowable )?duration|time limit|deadline)\b", finding.suggestion, re.I
        )
        and not re.search(r"\b(?:start|end|clock|unit|method|event)s?\b", finding.suggestion, re.I)
    ):
        return None
    return finding


def _ground_findings(
    output: SemanticAuditOutput,
    target_text: str,
    criterion: str | None,
    target_key: str,
    peer_keys: set[str],
) -> None:
    """Filter proposed findings before storing the execution or creating review items."""
    can_rewrite = redact(target_text) == target_text
    checked = _checked_capability(target_text, criterion)
    verified = []
    seen = set()
    unresolved = {
        match.group().casefold()
        for candidate in output.findings
        if candidate.type == "completeness" and candidate.evidence in target_text
        for match in PLACEHOLDER.finditer(candidate.evidence)
    }
    grounded = [
        candidate
        for candidate in output.findings
        if candidate.evidence.strip()
        and candidate.evidence in target_text
        and not _format_example_only(candidate, target_text, criterion)
    ]
    for finding in grounded:
        if finding.type == "completeness":
            finding = _classify_omission(finding, grounded, criterion)
            if finding is None:
                continue
        quote = finding.evidence.strip()
        identity = (finding.type, quote)
        if (
            identity in seen
            or (
                finding.type in {"ambiguity", "testability", "provenance"}
                and quote.casefold() in unresolved
                and target_text.count(quote) == 1
            )
            or not _supported_comparison(finding.type, finding.suggestion, target_key, peer_keys)
        ):
            continue
        if finding.type == "atomicity" and _single_capability(target_text, finding.suggestion):
            continue
        if finding.type == "testability" and _same_missing_limit(
            quote, finding.suggestion, unresolved
        ):
            continue
        if (
            checked
            and finding.type in {"testability", "completeness", "ambiguity"}
            and finding.severity in {"low", "medium"}
            and _asks_for_implementation(finding.suggestion)
        ):
            continue
        seen.add(identity)
        if finding.ears_rewrite and (
            not can_rewrite or any(mask in finding.ears_rewrite for mask in (EMAIL, PHONE, SECRET))
        ):
            finding.ears_rewrite = None
        verified.append(finding)
    output.findings = verified


def run_ai(
    session: Session,
    project_id: uuid.UUID,
    requirement_version_id: uuid.UUID | None,
) -> AuditRunResponse:
    record = session.get(Project, project_id)
    if record is None:
        raise LookupError("Project not found.")
    if not record.ai_enabled:
        raise AIDisabled("AI audits are disabled for this project.")
    project = AuditProject(record.id, record.title, record.ai_enabled)
    items = _current_items(session, project_id)
    if not items and requirement_version_id is None:
        raise AuditConflict("Add requirements before running a project NFR audit.")

    def verify_ai_enabled() -> None:
        if not requirements.lock_project(session, project_id).ai_enabled:
            raise AIDisabled("AI audits are disabled for this project.")

    if requirement_version_id is None:
        context = {"requirements": [_requirement_context(item) for item in items]}
        refs = {"requirement_version_ids": [str(item.version.id) for item in items]}
        # Release the read transaction opened by auth and scope queries.
        session.rollback()
        result = run_task(
            NFR_TASK,
            project,
            context,
            ProjectNfrOutput,
            session=session,
            before_persist=verify_ai_enabled,
            input_metadata=refs,
        )
        return AuditRunResponse(
            execution_id=result.execution_id,
            recommendations=_recommendations(session, result.execution_id),
        )

    target = next((item for item in items if item.version.id == requirement_version_id), None)
    if target is None:
        raise LookupError("Active requirement version not found.")
    target_text = target.version.text
    target_context = {
        **_requirement_context(target),
        "provenance": target.version.provenance,
        "has_source": bool(target.version.source),
    }
    peers = _peers(items, target)
    context = {
        "target": target_context,
        "peers": [
            {"key": item.requirement.key, "text": item.version.text[:PEER_TEXT_LIMIT]}
            for item in peers
        ],
        "peer_context_is_partial": len(items) - 1 > len(peers)
        or any(len(item.version.text) > PEER_TEXT_LIMIT for item in peers),
    }
    refs = {
        "requirement_version_id": str(requirement_version_id),
        "peer_version_ids": [str(item.version.id) for item in peers],
    }
    discarded = 0
    peer_keys = {item.requirement.key for item in peers}
    target_key = target.requirement.key

    def ground(output: BaseModel) -> None:
        nonlocal discarded
        assert isinstance(output, SemanticAuditOutput)
        before = len(output.findings)
        _ground_findings(
            output, target_text, target_context["acceptance_criterion"], target_key, peer_keys
        )
        discarded = before - len(output.findings)

    session.rollback()
    result = run_task(
        SEMANTIC_TASK,
        project,
        context,
        SemanticAuditOutput,
        session=session,
        post_check=ground,
        before_persist=verify_ai_enabled,
        store_suggestions=False,
        input_metadata=refs,
    )
    assert isinstance(result.output, SemanticAuditOutput)
    rows = [
        {
            **finding.model_dump(),
            "requirement_version_id": requirement_version_id,
            "source": "ai",
            "execution_id": result.execution_id,
            "fingerprint": canonical_hash({"type": finding.type, "evidence": finding.evidence}),
        }
        for finding in result.output.findings
    ]
    return AuditRunResponse(
        execution_id=result.execution_id,
        new_findings=_save(session, rows),
        new_rule_findings=run_rules(session, project_id),
        discarded_findings=discarded,
    )


def _findings_query(project_id: uuid.UUID):
    return (
        select(AuditFinding, Requirement, RequirementVersion)
        .join(RequirementVersion, RequirementVersion.id == AuditFinding.requirement_version_id)
        .join(Requirement, Requirement.id == RequirementVersion.requirement_id)
        .where(Requirement.project_id == project_id)
    )


def _response(
    finding: AuditFinding, requirement: Requirement, version: RequirementVersion, is_current: bool
) -> FindingResponse:
    return FindingResponse(
        id=finding.id,
        requirement_id=requirement.id,
        requirement_key=requirement.key,
        requirement_version_id=version.id,
        version_number=version.version_number,
        is_current=is_current,
        type=finding.type,
        severity=finding.severity,
        origin=finding.source,
        status=finding.status,
        evidence=finding.evidence,
        suggestion=finding.suggestion,
        confidence=finding.confidence,
        ears_rewrite=finding.ears_rewrite,
        execution_id=finding.execution_id,
        decision_reason=finding.decision_reason,
        decided_by_id=finding.decided_by_id,
        decided_at=finding.decided_at,
        applied_version_id=finding.applied_version_id,
        created_at=finding.created_at,
    )


def list_findings(
    session: Session,
    project_id: uuid.UUID,
    *,
    severity: Severity | None,
    origin: Origin | None,
    status: FindingStatus | None,
    offset: int,
    limit: int,
) -> list[FindingResponse]:
    query = _findings_query(project_id)
    for column, value in (
        (AuditFinding.severity, severity),
        (AuditFinding.source, origin),
        (AuditFinding.status, status),
    ):
        if value is not None:
            query = query.where(column == value)
    rows = session.execute(
        query.order_by(AuditFinding.created_at.desc(), AuditFinding.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    if not rows:
        return []
    current = _current_items(session, project_id)
    current_ids = {item.version.id for item in current}
    rule_version_ids = {
        version.id
        for finding, _, version in rows
        if finding.source == "rule" and finding.fingerprint is not None
    } & current_ids
    live_rules = (
        evaluate_rules(current, version_ids=rule_version_ids).findings if rule_version_ids else []
    )
    live_keys = {(item.version_id, _rule_row(item)["fingerprint"]) for item in live_rules}
    return [
        _response(
            row,
            requirement,
            version,
            version.id in current_ids
            and (
                row.source != "rule"
                or row.fingerprint is None
                or (version.id, row.fingerprint) in live_keys
            ),
        )
        for row, requirement, version in rows
    ]


def decide(
    session: Session,
    project_id: uuid.UUID,
    finding_id: uuid.UUID,
    actor: User,
    payload: FindingDecision,
) -> FindingDecisionResponse:
    requirements.lock_project(session, project_id)
    record = session.execute(
        _findings_query(project_id)
        .where(AuditFinding.id == finding_id)
        .with_for_update(of=AuditFinding)
    ).one_or_none()
    if record is None:
        raise LookupError("Finding not found.")
    finding, requirement, version = record
    if finding.status != "open":
        raise AuditConflict("This finding already has a decision.")
    current = {item.version.id for item in _current_items(session, project_id)}
    new_version = None
    if payload.decision == "apply_rewrite":
        if not finding.ears_rewrite or finding.ears_rewrite == version.text:
            raise InvalidFindingAction("This finding has no applicable EARS rewrite.")
        if version.id not in current:
            raise AuditConflict("Audit the current requirement version before applying a rewrite.")
        new_version = requirements.add_version(
            session,
            requirement=requirement,
            actor=actor,
            expected_version=version.version_number,
            changes={
                "text": finding.ears_rewrite,
                "rationale": "Applied a reviewed audit rewrite.",
            },
            source=f"audit_finding:{finding.id}",
        )
        finding.applied_version_id = new_version.id
    finding.status = {"accept": "accepted", "dismiss": "dismissed", "apply_rewrite": "applied"}[
        payload.decision
    ]
    finding.decided_by_id = actor.id
    finding.decided_at = datetime.now(UTC)
    finding.decision_reason = payload.reason
    session.flush()
    return FindingDecisionResponse(
        finding=_response(
            finding, requirement, version, new_version is None and version.id in current
        ),
        new_version=RequirementVersionResponse.model_validate(new_version) if new_version else None,
    )
