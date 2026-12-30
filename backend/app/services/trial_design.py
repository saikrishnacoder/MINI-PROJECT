"""Promote a saved trial design through the existing requirements and architecture workflows."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.requirements import Requirement, RequirementVersion
from app.models.users import Project, User
from app.schemas.architecture import (
    ArchitectureConnection,
    ArchitectureModel,
    ArchitectureNode,
    PlannedTest,
)
from app.schemas.projects import ProjectTrialDesign
from app.services.architecture import get_sealed_baseline
from app.services.requirements import create_requirement, lock_project


class TrialDraftUnavailable(ValueError):
    """The project has no usable trial workflow for this drafting action."""


def _design(project: Project) -> ProjectTrialDesign:
    if not project.trial_design:
        raise TrialDraftUnavailable("This project has no saved trial design.")
    design = ProjectTrialDesign.model_validate(project.trial_design)
    if not design.workflow:
        raise TrialDraftUnavailable("The saved trial design has no workflow steps.")
    return design


def _source(position: int) -> str:
    return f"Trial design · step {position + 1}"


def _constraint_source(position: int) -> str:
    return f"Trial design · constraint {position + 1}"


def _origins(
    session: Session, project_id: uuid.UUID, design: ProjectTrialDesign
) -> dict[str, uuid.UUID]:
    """Use original versions so later requirement edits cannot detach the import link."""
    sources = [_source(index) for index in range(len(design.workflow))]
    if design.review:
        sources.extend(_constraint_source(index) for index in range(len(design.review.constraints)))
    rows = session.execute(
        select(RequirementVersion.source, Requirement.id)
        .join(Requirement, RequirementVersion.requirement_id == Requirement.id)
        .where(
            Requirement.project_id == project_id,
            RequirementVersion.version_number == 1,
            RequirementVersion.provenance == "imported",
            RequirementVersion.source.in_(sources),
        )
        .order_by(Requirement.created_at, Requirement.key)
    )
    origins = {}
    for source, requirement_id in rows:
        origins.setdefault(source, requirement_id)
    return origins


def draft_requirements(session: Session, project_id: uuid.UUID, actor: User) -> int:
    project = lock_project(session, project_id)
    design = _design(project)
    origins = _origins(session, project_id, design)
    created = 0
    for index, step in enumerate(design.workflow):
        source = _source(index)
        if source in origins:
            continue
        action = step.action.rstrip(".!?").strip() or step.action
        create_requirement(
            session,
            project_id=project_id,
            actor=actor,
            text=f"{step.actor} must be able to {action}.",
            type="functional",
            provenance="imported",
            source=source,
            rationale=f"From the saved trial workflow. Source text: {step.source}",
            acceptance_criterion=step.acceptance_check,
        )
        created += 1
    for index, constraint in enumerate(design.review.constraints if design.review else []):
        source = _constraint_source(index)
        if source in origins:
            continue
        create_requirement(
            session,
            project_id=project_id,
            actor=actor,
            text=constraint.source,
            type="constraint",
            provenance="imported",
            source=source,
            rationale="Copied from the project brief during scope review.",
            acceptance_criterion=constraint.acceptance_check,
        )
        created += 1
    return created


def draft_architecture(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID
) -> ArchitectureModel:
    _, manifest = get_sealed_baseline(session, project_id, baseline_id)
    project = session.get(Project, project_id)
    if project is None:
        raise LookupError("Project not found.")
    design = _design(project)
    origins = _origins(session, project_id, design)
    scope = {item.requirement_id: item for item in manifest.requirements}
    nodes: dict[str, ArchitectureNode] = {}
    step_nodes: dict[int, uuid.UUID] = {}
    tests = []
    for index, step in enumerate(design.workflow):
        requirement = scope.get(origins.get(_source(index)))
        if requirement is None:
            continue
        name = step.component[:160].strip()
        responsibility = f"{step.rule} Data to model: {step.record}."
        if name not in nodes:
            nodes[name] = ArchitectureNode(
                id=uuid.uuid5(baseline_id, f"trial-component:{name}"),
                name=name,
                kind="service",
                responsibility=responsibility,
                requirement_version_ids=[requirement.version_id],
            )
        else:
            existing = nodes[name]
            existing.requirement_version_ids.append(requirement.version_id)
            if responsibility not in existing.responsibility:
                existing.responsibility += f"\n{responsibility}"
        step_nodes[index] = nodes[name].id
        tests.append(
            PlannedTest(
                id=uuid.uuid5(baseline_id, f"trial-test:{index}"),
                name=f"Verify {requirement.key}",
                procedure=f"Exercise the approved requirement: {requirement.text[:3800]}",
                expected_result=requirement.acceptance_criterion,
                requirement_version_ids=[requirement.version_id],
            )
        )
    if not nodes:
        raise TrialDraftUnavailable(
            "Seal a baseline containing a reviewed requirement from the trial design first."
        )
    for index, _ in enumerate(design.review.constraints if design.review else []):
        requirement = scope.get(origins.get(_constraint_source(index)))
        if requirement:
            tests.append(
                PlannedTest(
                    id=uuid.uuid5(baseline_id, f"trial-constraint-test:{index}"),
                    name=f"Verify {requirement.key}",
                    procedure=f"Exercise the approved constraint: {requirement.text[:3800]}",
                    expected_result=requirement.acceptance_criterion,
                    requirement_version_ids=[requirement.version_id],
                )
            )

    connections = {
        (node_id, previous)
        for index, node_id in step_nodes.items()
        if (previous := step_nodes.get(index - 1)) is not None and previous != node_id
    }
    return ArchitectureModel(
        nodes=list(nodes.values()),
        connections=[
            ArchitectureConnection(
                source_id=source, target_id=target, label="Follows workflow step"
            )
            for source, target in sorted(connections)
        ],
        tests=tests,
    )
