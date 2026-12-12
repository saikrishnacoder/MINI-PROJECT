"""Start prototypes from reviewed architecture and validate every saved trace link."""

import uuid

from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.prototypes import ProjectPrototype
from app.schemas.architecture import ArchitectureModel
from app.schemas.baselines import BaselineManifest
from app.schemas.prototypes import (
    PrototypeAction,
    PrototypeModel,
    PrototypeResponse,
    PrototypeScreen,
    SavePrototype,
)
from app.services.architecture import get_revision, get_sealed_baseline
from app.services.requirements import lock_project


class PrototypeConflict(ValueError):
    """The prototype changed after the caller opened it."""


class InvalidPrototypeTrace(ValueError):
    """A prototype points outside its approved scope."""


def _starter_model(
    revision: ArchitectureRevision, manifest: BaselineManifest, architecture: ArchitectureModel
) -> PrototypeModel:
    requirement_order = {item.version_id: index for index, item in enumerate(manifest.requirements)}
    ordered = sorted(
        architecture.nodes,
        key=lambda node: (
            min(requirement_order[item] for item in node.requirement_version_ids),
            node.name,
            node.id,
        ),
    )
    visible = {node.id for node in ordered if node.kind == "ui"}
    covered = {
        version
        for node in ordered
        if node.id in visible
        for version in node.requirement_version_ids
    }
    for node in ordered:
        if node.kind in {"service", "module", "external_system"} and not covered.issuperset(
            node.requirement_version_ids
        ):
            visible.add(node.id)
            covered.update(node.requirement_version_ids)
    if not visible:
        visible.add(ordered[0].id)

    screens_by_component = {
        node.id: PrototypeScreen(
            id=uuid.uuid5(revision.id, f"screen:{node.id}"),
            title=node.name,
            body=node.responsibility,
            component_ids=[node.id],
            requirement_version_ids=node.requirement_version_ids,
        )
        for node in ordered
        if node.id in visible
    }
    screens = list(screens_by_component.values())
    if len(screens) == 1:
        screens.append(
            PrototypeScreen(
                id=uuid.uuid5(revision.id, "flow-complete"),
                title="Flow complete",
                body="Go back to review your inputs or start again to test another path.",
            )
        )

    def add_action(screen: PrototypeScreen, target: PrototypeScreen) -> None:
        if (
            screen.id == target.id
            or len(screen.actions) >= 12
            or any(action.target_screen_id == target.id for action in screen.actions)
        ):
            return
        screen.actions.append(
            PrototypeAction(
                id=uuid.uuid5(screen.id, f"open:{target.id}"),
                label=f"Go to {target.title}"[:160],
                target_screen_id=target.id,
            )
        )

    for screen, target in zip(screens, screens[1:], strict=False):
        add_action(screen, target)
    for connection in architecture.connections:
        # A reviewed workflow dependency points from the later step to its predecessor.
        if (
            connection.label == "Follows workflow step"
            and connection.source_id in visible
            and connection.target_id in visible
        ):
            add_action(
                screens_by_component[connection.target_id],
                screens_by_component[connection.source_id],
            )
    return PrototypeModel(start_screen_id=screens[0].id, screens=screens)


def _scope(session: Session, project_id: uuid.UUID, architecture_id: uuid.UUID):
    revision = get_revision(session, project_id, architecture_id)
    _, manifest = get_sealed_baseline(session, project_id, revision.baseline_id)
    return revision, manifest, ArchitectureModel.model_validate(revision.model)


def read_prototype(
    session: Session, project_id: uuid.UUID, architecture_id: uuid.UUID
) -> PrototypeResponse:
    revision, manifest, architecture = _scope(session, project_id, architecture_id)
    saved = session.get(ProjectPrototype, architecture_id)
    return PrototypeResponse(
        architecture_revision_id=architecture_id,
        baseline_id=revision.baseline_id,
        revision=saved.revision if saved else 0,
        model=PrototypeModel.model_validate(saved.model)
        if saved
        else _starter_model(revision, manifest, architecture),
    )


def save_prototype(
    session: Session, project_id: uuid.UUID, architecture_id: uuid.UUID, payload: SavePrototype
) -> PrototypeResponse:
    lock_project(session, project_id)
    revision, manifest, architecture = _scope(session, project_id, architecture_id)
    requirements = {item.version_id for item in manifest.requirements}
    components = {node.id for node in architecture.nodes}
    for screen in payload.model.screens:
        if not requirements.issuperset(screen.requirement_version_ids):
            raise InvalidPrototypeTrace(
                "Screen requirements must come from the selected sealed baseline."
            )
        if not components.issuperset(screen.component_ids):
            raise InvalidPrototypeTrace(
                "Screen components must come from the selected architecture revision."
            )

    saved = session.get(ProjectPrototype, architecture_id)
    current = saved.revision if saved else 0
    model = payload.model.model_dump(mode="json")
    if saved is None or saved.model != model:
        if current != payload.expected_revision:
            raise PrototypeConflict(
                "The prototype changed. Reload the saved revision before editing it."
            )
        current += 1
        if saved is None:
            session.add(
                ProjectPrototype(
                    architecture_revision_id=architecture_id, revision=current, model=model
                )
            )
        else:
            saved.revision = current
            saved.model = model
        session.flush()
    return PrototypeResponse(
        architecture_revision_id=architecture_id,
        baseline_id=revision.baseline_id,
        revision=current,
        model=payload.model,
    )


def carry_forward_edited_architecture(
    session: Session,
    source: ArchitectureRevision,
    revision: ArchitectureRevision,
    architecture: ArchitectureModel,
) -> None:
    prototype = read_prototype(session, source.project_id, source.id)
    components = {node.id for node in architecture.nodes}
    for screen in prototype.model.screens:
        screen.component_ids = [item for item in screen.component_ids if item in components]
    save_prototype(
        session,
        source.project_id,
        revision.id,
        SavePrototype(expected_revision=0, model=prototype.model),
    )
