"""Deterministic analysis of a change against a sealed scope and reviewed graph."""

import uuid
from collections import defaultdict, deque
from decimal import ROUND_CEILING, ROUND_HALF_UP, Decimal

from app.models.architecture import ArchitectureRevision
from app.models.baselines import Baseline
from app.models.changes import ChangeRequest
from app.schemas.architecture import ArchitectureModel
from app.schemas.baselines import BaselineManifest, ScopeRequirement
from app.schemas.changes import (
    ChangeProposal,
    EstimateInputs,
    EstimateRange,
    ImpactEstimate,
    ImpactPath,
    ImpactSnapshot,
    ProposedDifference,
    WorkingVersion,
)

PRECISION = Decimal("0.01")
REACH_ORDER = {"direct": 0, "transitive": 1, "related": 2}


def _estimate(inputs: EstimateInputs | None) -> ImpactEstimate | None:
    if inputs is None:
        return None
    hours = {"low": inputs.low_hours, "expected": inputs.expected_hours, "high": inputs.high_hours}
    costs = {
        scenario: (effort * inputs.hourly_rate + inputs.one_time_cost).quantize(
            PRECISION, rounding=ROUND_HALF_UP
        )
        for scenario, effort in hours.items()
    }
    weeks = None
    if inputs.weekly_capacity_hours is not None:
        weeks = EstimateRange(
            **{
                scenario: (effort / inputs.weekly_capacity_hours).quantize(
                    PRECISION, rounding=ROUND_CEILING
                )
                for scenario, effort in hours.items()
            }
        )
    return ImpactEstimate(
        hours=EstimateRange(**hours),
        one_time_cost=EstimateRange(**costs),
        recurring_monthly_cost=inputs.recurring_monthly_cost,
        currency=inputs.currency,
        elapsed_weeks=weeks,
    )


def analyze(
    request: ChangeRequest,
    proposal: ChangeProposal,
    baseline: Baseline,
    manifest: BaselineManifest,
    architecture: ArchitectureRevision,
    working_versions: list[WorkingVersion],
) -> ImpactSnapshot:
    model = ArchitectureModel.model_validate(architecture.model)
    scope = {item.version_id: item for item in manifest.requirements}
    names = {node.id: node.name for node in model.nodes}
    components = defaultdict(list)
    tests = defaultdict(list)
    for node in model.nodes:
        for version_id in node.requirement_version_ids:
            components[version_id].append(node.id)
    for test in model.tests:
        for version_id in test.requirement_version_ids:
            tests[version_id].append(test)

    # Connections point from a consumer to its dependency. A dependency changes
    # the consumers' review surface, so traversal follows the reverse edges.
    dependents = defaultdict(set)
    connections = defaultdict(list)
    for edge in model.connections:
        dependents[edge.target_id].add(edge.source_id)
        connections[edge.source_id].append(edge)
        if edge.source_id != edge.target_id:
            connections[edge.target_id].append(edge)

    differences: list[ProposedDifference] = []
    gaps: list[str] = []
    seeds: list[tuple[ScopeRequirement, list[str], bool]] = []
    for operation in proposal.operations:
        if operation.operation == "add":
            differences.append(
                ProposedDifference(
                    operation="add",
                    key=None,
                    before=None,
                    after=operation.text,
                    criterion_before=None,
                    criterion_after=operation.acceptance_criterion,
                )
            )
            gaps.append(f"New requirement has no links in this revision: {operation.text}")
            for related_id in sorted(operation.related_version_ids):
                related = scope[related_id]
                seeds.append((related, [f"Proposed addition: {operation.text}", related.key], True))
            continue

        original = scope[operation.version_id]
        seeds.append((original, [original.key], False))
        differences.append(
            ProposedDifference(
                operation=operation.operation,
                key=original.key,
                before=original.text,
                after=operation.text if operation.operation == "edit" else None,
                criterion_before=original.acceptance_criterion,
                criterion_after=operation.acceptance_criterion
                if operation.operation == "edit"
                else None,
            )
        )
        if not components[original.version_id]:
            gaps.append(f"{original.key} has no component links in this revision.")
        if not tests[original.version_id]:
            gaps.append(f"{original.key} has no planned test links in this revision.")

    impacts: dict[tuple[str, str], ImpactPath] = {}

    def record(path: ImpactPath) -> None:
        key = (path.artifact_type, path.artifact_id)
        previous = impacts.get(key)
        if previous is None or (REACH_ORDER[path.reach], len(path.path), path.path) < (
            REACH_ORDER[previous.reach],
            len(previous.path),
            previous.path,
        ):
            impacts[key] = path

    for scoped, prefix, related in seeds:
        for test in tests[scoped.version_id]:
            record(
                ImpactPath(
                    artifact_type="test",
                    artifact_id=str(test.id),
                    name=test.name,
                    reach="related" if related else "direct",
                    path=[*prefix, test.name],
                )
            )
        initial = sorted(
            components[scoped.version_id], key=lambda node_id: (names[node_id], node_id)
        )
        visited: set[uuid.UUID] = set(initial)
        queue = deque((node_id, [*prefix, names[node_id]], 0) for node_id in initial)
        while queue:
            node_id, path, distance = queue.popleft()
            reach = "related" if related else "transitive" if distance else "direct"
            record(
                ImpactPath(
                    artifact_type="component",
                    artifact_id=str(node_id),
                    name=names[node_id],
                    reach=reach,
                    path=path,
                )
            )
            for edge in connections[node_id]:
                connection_name = (
                    f"{names[edge.source_id]} → {names[edge.target_id]} · {edge.label}"
                )
                record(
                    ImpactPath(
                        artifact_type="connection",
                        artifact_id=f"{edge.source_id}:{edge.target_id}:{edge.label}",
                        name=connection_name,
                        reach=reach,
                        path=[*path, connection_name],
                    )
                )
            for dependent in sorted(dependents[node_id], key=lambda item: (names[item], item)):
                if dependent not in visited:
                    visited.add(dependent)
                    queue.append((dependent, [*path, names[dependent]], distance + 1))

    return ImpactSnapshot(
        change_request_id=request.id,
        proposal_revision=request.revision,
        baseline_id=baseline.id,
        baseline_version=baseline.version,
        baseline_hash=baseline.hash,
        architecture_revision_id=architecture.id,
        architecture_number=architecture.number,
        graph_hash=architecture.hash,
        proposal=proposal,
        working_versions=working_versions,
        differences=differences,
        impacts=sorted(
            impacts.values(),
            key=lambda item: (
                REACH_ORDER[item.reach],
                item.artifact_type,
                item.name,
                item.artifact_id,
            ),
        ),
        coverage_gaps=gaps,
        estimate=_estimate(proposal.estimate),
    )
