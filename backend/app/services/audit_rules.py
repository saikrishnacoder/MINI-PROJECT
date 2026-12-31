"""Deterministic checks and their weighted, version-independent quality report."""

import re
import uuid
from collections import defaultdict
from dataclasses import dataclass
from heapq import nsmallest
from unicodedata import normalize

from app.schemas.audit import AuditQuality, Criterion, RuleBreakdown, Severity
from app.services.requirements import CurrentRequirement

WEIGHTS: dict[Criterion, int] = {
    "ambiguity": 2,
    "atomicity": 1,
    "testability": 3,
    "completeness": 2,
    "consistency": 2,
    "duplication": 1,
    "nfr_coverage": 1,
    "feasibility_signal": 1,
    "provenance": 2,
}
AMBIGUOUS = re.compile(
    r"\b(fast|quickly|easily|intuitive|user[- ]friendly|as needed|reasonable)\b", re.I
)
UNBOUNDED_TIME = re.compile(r"\b(?:promptly|without delay|as soon as possible)\b", re.I)
TIME_LIMIT = re.compile(
    r"\b(?:within|under|at most|no (?:more|later) than|in less than)\s+"
    r"(?:\d+(?:\.\d+)?|one|two|three|four|five|ten)\s*"
    r"(?:ms|s|sec|mins?|milliseconds?|seconds?|minutes?|hours?|days?)\b",
    re.I,
)
OBLIGATION = re.compile(r"\b(shall|must|is required to)\b", re.I)
PLACEHOLDER = re.compile(r"\b(TBD|TODO|to be decided|to be determined)\b", re.I)
NEEDS_SOURCE = {"explicit", "derived", "assumption", "recommendation", "imported", "ai"}
DUPLICATE_PEER_LIMIT = 5


@dataclass(frozen=True)
class RuleFinding:
    version_id: uuid.UUID
    type: Criterion
    severity: Severity
    evidence: str
    suggestion: str


@dataclass(frozen=True)
class RuleEvaluation:
    quality: AuditQuality
    findings: list[RuleFinding]
    version_scores: dict[uuid.UUID, int]


def active_rule_items(items: list[CurrentRequirement]) -> list[CurrentRequirement]:
    return [
        item
        for item in items
        if item.requirement.current_status != "superseded"
        and item.version.validation_status != "rejected"
    ]


def _weighted_score(passed: int, total: int) -> int:
    return (100 * passed + total // 2) // total


def _normalized(text: str) -> str:
    return " ".join(normalize("NFKC", text).casefold().strip().rstrip(".!?").split())


def _ambiguous_term(wording: str, criterion: str | None) -> re.Match | None:
    existing = AMBIGUOUS.search(wording)
    if existing:
        return existing
    # Only add a timing warning when no separate acceptance check is provided.
    # A human or the semantic review can assess less structured deadlines.
    if criterion or TIME_LIMIT.search(wording):
        return None
    return UNBOUNDED_TIME.search(wording)


def evaluate_rules(
    items: list[CurrentRequirement],
    *,
    include_findings: bool = True,
    version_ids: set[uuid.UUID] | None = None,
) -> RuleEvaluation:
    """Evaluate selected versions using the entire active scope for duplicate checks."""
    groups: dict[str, set[str]] = defaultdict(set)
    normalized = {}
    for item in items:
        wording_key = _normalized(item.version.text)
        normalized[item.version.id] = wording_key
        groups[wording_key].add(item.requirement.key)

    peer_samples = (
        {
            wording: nsmallest(DUPLICATE_PEER_LIMIT + 1, keys)
            for wording, keys in groups.items()
            if len(keys) > 1
        }
        if include_findings
        else {}
    )
    findings: list[RuleFinding] = []
    version_scores = {}
    checked: dict[Criterion, int] = defaultdict(int)
    passed: dict[Criterion, int] = defaultdict(int)
    for item in items:
        version = item.version
        if version_ids is not None and version.id not in version_ids:
            continue
        wording = version.text
        ambiguous = _ambiguous_term(wording, version.acceptance_criterion)
        obligation = list(OBLIGATION.finditer(wording))
        placeholder = PLACEHOLDER.search(wording)
        wording_key = normalized[version.id]
        group = groups[wording_key]
        duplicate_evidence = None
        if len(group) > 1:
            duplicate_evidence = "Identical normalized wording."
            if include_findings:
                peers = [key for key in peer_samples[wording_key] if key != item.requirement.key][
                    :DUPLICATE_PEER_LIMIT
                ]
                remaining = len(group) - 1 - len(peers)
                if remaining:
                    peers.append(f"{remaining} more")
                duplicate_evidence = f"Identical normalized wording in {', '.join(peers)}."
        checks: list[tuple[Criterion, Severity, str | None, str]] = [
            (
                "ambiguity",
                "medium",
                ambiguous.group() if ambiguous else None,
                "Define an observable threshold or clarify the term.",
            ),
            (
                "atomicity",
                "medium",
                wording[obligation[0].start() : obligation[-1].end()]
                if len(obligation) > 1
                else None,
                "Review whether the separate obligation markers describe independent requirements.",
            ),
            (
                "testability",
                "high",
                "No acceptance criterion is recorded."
                if not version.acceptance_criterion
                else None,
                "Add a pass/fail acceptance criterion.",
            ),
            (
                "completeness",
                "high",
                placeholder.group()
                if placeholder
                else wording
                if version.provenance == "open_question"
                else None,
                "Resolve the placeholder or open question before review.",
            ),
            (
                "duplication",
                "medium",
                duplicate_evidence,
                "Review the duplicates and keep a single authoritative requirement if appropriate.",
            ),
            (
                "provenance",
                "medium",
                "No source reference is recorded."
                if not version.source
                and (version.provenance in NEEDS_SOURCE or not version.created_by_id)
                else None,
                "Link the source or record the human decision that established this scope.",
            ),
        ]
        version_passed = 0
        for criterion, severity, evidence, remedy in checks:
            checked[criterion] += 1
            if evidence is None:
                passed[criterion] += 1
                version_passed += WEIGHTS[criterion]
            elif include_findings:
                findings.append(RuleFinding(version.id, criterion, severity, evidence, remedy))
        version_scores[version.id] = _weighted_score(
            version_passed, sum(WEIGHTS[criterion] for criterion, *_ in checks)
        )

    total_weight = sum(checked[key] * weight for key, weight in WEIGHTS.items())
    passed_weight = sum(passed[key] * weight for key, weight in WEIGHTS.items())
    breakdown = [
        RuleBreakdown(criterion=key, weight=weight, checked=checked[key], passed=passed[key])
        for key, weight in WEIGHTS.items()
    ]
    score = _weighted_score(passed_weight, total_weight) if total_weight else None
    return RuleEvaluation(
        AuditQuality(requirement_count=len(version_scores), score=score, breakdown=breakdown),
        findings,
        version_scores,
    )
