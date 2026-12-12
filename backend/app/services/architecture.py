"""Architecture snapshots, deterministic diagram projections and trace coverage."""

import hashlib
import json
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.baselines import Baseline
from app.schemas.architecture import (
    ArchitectureModel,
    CoverageResponse,
    DiagramView,
    RequirementCoverage,
    SaveArchitectureRevision,
    TraceArtifactRef,
)
from app.schemas.baselines import BaselineManifest
from app.services.requirements import lock_project


class ArchitectureConflict(ValueError):
    """The caller reviewed an older revision or an unsealed baseline."""


class InvalidTraceTarget(ValueError):
    """A trace endpoint is outside the selected baseline."""


def get_sealed_baseline(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID
) -> tuple[Baseline, BaselineManifest]:
    baseline = session.scalar(
        select(Baseline).where(Baseline.project_id == project_id, Baseline.id == baseline_id)
    )
    if baseline is None:
        raise LookupError("Baseline not found.")
    if baseline.manifest is None or baseline.sealed_by_id is None:
        raise ArchitectureConflict("Architecture requires a sealed baseline with a scope manifest.")
    return baseline, BaselineManifest.model_validate(baseline.manifest)


def _scope(project_id: uuid.UUID, baseline_id: uuid.UUID):
    return select(ArchitectureRevision).where(
        ArchitectureRevision.project_id == project_id,
        ArchitectureRevision.baseline_id == baseline_id,
    )


def list_revisions(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID
) -> list[ArchitectureRevision]:
    get_sealed_baseline(session, project_id, baseline_id)
    return list(
        session.scalars(
            _scope(project_id, baseline_id).order_by(ArchitectureRevision.number.desc())
        )
    )


def get_revision(
    session: Session, project_id: uuid.UUID, revision_id: uuid.UUID
) -> ArchitectureRevision:
    revision = session.scalar(
        select(ArchitectureRevision).where(
            ArchitectureRevision.project_id == project_id, ArchitectureRevision.id == revision_id
        )
    )
    if revision is None:
        raise LookupError("Architecture revision not found.")
    return revision


def latest_revision(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID
) -> ArchitectureRevision | None:
    return session.scalar(
        _scope(project_id, baseline_id).order_by(ArchitectureRevision.number.desc()).limit(1)
    )


def save_revision(
    session: Session, project_id: uuid.UUID, reviewer_id: uuid.UUID, draft: SaveArchitectureRevision
) -> ArchitectureRevision:
    lock_project(session, project_id)
    baseline, manifest = get_sealed_baseline(session, project_id, draft.baseline_id)
    latest = latest_revision(session, project_id, baseline.id)
    current_number = latest.number if latest else 0
    if draft.expected_revision != current_number:
        raise ArchitectureConflict(
            "The architecture changed. Review the latest revision and try again."
        )

    eligible = {item.version_id for item in manifest.requirements}
    for artifact in [*draft.model.nodes, *draft.model.tests]:
        if not eligible.issuperset(artifact.requirement_version_ids):
            raise InvalidTraceTarget(
                f"{artifact.name} refers to a version outside the sealed baseline."
            )

    model = draft.model.model_dump(mode="json")
    for collection in (model["nodes"], model["tests"]):
        collection.sort(key=lambda item: item["id"])
        for artifact in collection:
            artifact["requirement_version_ids"].sort()
    model["connections"].sort(
        key=lambda edge: (edge["source_id"], edge["target_id"], edge["label"])
    )
    canonical = json.dumps(
        {"baseline_hash": baseline.hash, "model": model},
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    )
    digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    if latest is not None and latest.hash == digest:
        return latest
    revision = ArchitectureRevision(
        project_id=project_id,
        baseline_id=baseline.id,
        number=current_number + 1,
        model=model,
        hash=digest,
        reviewed_by_id=reviewer_id,
    )
    session.add(revision)
    session.flush()
    if latest is not None and manifest.change is not None:
        from app.services.prototypes import carry_forward_edited_architecture

        carry_forward_edited_architecture(session, latest, revision, draft.model)
    return revision


def _escape_label(value: str) -> str:
    """Emit Mermaid numeric entities for characters outside the plain label alphabet."""
    return "".join(
        char if char.isascii() and (char.isalnum() or char in " _.-") else f"#{ord(char)};"
        for char in value
    )


def project_mermaid(session: Session, revision: ArchitectureRevision, view: DiagramView) -> str:
    _, manifest = get_sealed_baseline(session, revision.project_id, revision.baseline_id)
    scope = {
        item.version_id: f"{item.key} v{item.version_number}" for item in manifest.requirements
    }
    model = ArchitectureModel.model_validate(revision.model)
    business_kinds = {"actor", "ui", "external_system"}
    nodes = [node for node in model.nodes if view == "technical" or node.kind in business_kinds]
    identifiers = {node.id: f"n{index}" for index, node in enumerate(nodes, start=1)}
    lines = ["flowchart LR"]
    for node in nodes:
        refs = ", ".join(sorted(scope[version_id] for version_id in node.requirement_version_ids))
        label = _escape_label(f"{node.name} ({refs})")
        lines.append(f'    {identifiers[node.id]}["{label}"]')
    for edge in model.connections:
        if edge.source_id in identifiers and edge.target_id in identifiers:
            source, target = identifiers[edge.source_id], identifiers[edge.target_id]
            lines.append(f'    {source} -->|"{_escape_label(edge.label)}"| {target}')
    return "\n".join(lines) + "\n"


def get_coverage(session: Session, revision: ArchitectureRevision) -> CoverageResponse:
    _, manifest = get_sealed_baseline(session, revision.project_id, revision.baseline_id)
    model = ArchitectureModel.model_validate(revision.model)
    links = {
        item.version_id: RequirementCoverage(
            version_id=item.version_id,
            key=item.key,
            version_number=item.version_number,
            text=item.text,
            acceptance_criterion=item.acceptance_criterion,
            components=[],
            planned_tests=[],
        )
        for item in manifest.requirements
    }
    for nodes, attribute in ((model.nodes, "components"), (model.tests, "planned_tests")):
        for node in sorted(nodes, key=lambda item: (item.name.casefold(), item.id)):
            ref = TraceArtifactRef(id=node.id, name=node.name)
            for version_id in node.requirement_version_ids:
                getattr(links[version_id], attribute).append(ref)
    return CoverageResponse(
        revision_id=revision.id,
        baseline_id=revision.baseline_id,
        test_covered_count=sum(bool(item.planned_tests) for item in links.values()),
        requirement_count=len(links),
        requirements=list(links.values()),
    )
