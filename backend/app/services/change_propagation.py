"""Carry reviewed design and workflow forward to an applied baseline."""

import uuid

from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.baselines import Baseline
from app.schemas.architecture import ArchitectureModel, ArchitectureNode, SaveArchitectureRevision
from app.schemas.prototypes import SavePrototype
from app.services import architecture, prototypes


def carry_forward(
    session: Session,
    source: ArchitectureRevision,
    result: Baseline,
    reviewer_id: uuid.UUID,
    replacements: dict[uuid.UUID, uuid.UUID | None],
    additions: list[tuple[uuid.UUID, list[uuid.UUID]]],
) -> None:
    def remap(ids: list[uuid.UUID], limit: int) -> list[uuid.UUID]:
        retained = [replacements.get(item, item) for item in ids]
        related = [version for version, refs in additions if set(ids).intersection(refs)]
        return [item for item in retained + related if item is not None][:limit]

    model = ArchitectureModel.model_validate(source.model)
    for artifact in [*model.nodes, *model.tests]:
        artifact.requirement_version_ids = remap(artifact.requirement_version_ids, 100)
    nodes = [node for node in model.nodes if node.requirement_version_ids]
    if not nodes:
        # The old design may have covered only removed scope. Start a reviewable entry point.
        _, scope = architecture.get_sealed_baseline(session, source.project_id, result.id)
        nodes = [
            ArchitectureNode(
                id=uuid.uuid5(result.id, "scope-review"),
                name="Scope review",
                kind="module",
                responsibility="Define design coverage for the remaining approved requirements.",
                requirement_version_ids=[scope.requirements[0].version_id],
            )
        ]
    component_ids = {node.id for node in nodes}
    updated = ArchitectureModel(
        nodes=nodes,
        connections=[
            edge for edge in model.connections if {edge.source_id, edge.target_id} <= component_ids
        ],
        tests=[test for test in model.tests if test.requirement_version_ids],
    )
    revision = architecture.save_revision(
        session,
        source.project_id,
        reviewer_id,
        SaveArchitectureRevision(baseline_id=result.id, expected_revision=0, model=updated),
    )
    prototype = prototypes.read_prototype(session, source.project_id, source.id)
    for screen in prototype.model.screens:
        screen.requirement_version_ids = remap(screen.requirement_version_ids, 1000)
        screen.component_ids = [item for item in screen.component_ids if item in component_ids]
    prototypes.save_prototype(
        session,
        source.project_id,
        revision.id,
        SavePrototype(expected_revision=0, model=prototype.model),
    )
