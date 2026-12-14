"""Find screens to review in a frozen prototype from a change proposal."""

import uuid

from app.schemas.baselines import BaselineManifest
from app.schemas.changes import AffectedPrototypeScreen, ImpactSnapshot, PrototypeImpact
from app.schemas.prototypes import PrototypeIssueDetail
from app.services.prototype_issues import summarize


def review_screens(
    issue: PrototypeIssueDetail,
    impact: ImpactSnapshot,
    manifest: BaselineManifest,
    *,
    current_versions: dict[uuid.UUID, uuid.UUID] | None = None,
) -> PrototypeImpact:
    versions = current_versions or {}
    keys = {item.version_id: item.key for item in manifest.requirements}
    requirements = {versions.get(item, item) for item in issue.requirement_version_ids}
    for operation in impact.proposal.operations:
        if operation.operation == "add":
            requirements.update(operation.related_version_ids)
        else:
            requirements.add(operation.version_id)

    components = {
        artifact.artifact_id: artifact.name
        for artifact in impact.impacts
        if artifact.artifact_type == "component"
    }
    screens = issue.model.screens
    reasons = {screen.id: [] for screen in screens}
    reasons[issue.screen_id].append("Flagged during prototype testing")
    for screen in screens:
        matched = [
            keys[version_id]
            for captured in screen.requirement_version_ids
            if (version_id := versions.get(captured, captured)) in requirements
            and version_id in keys
        ]
        if matched:
            reasons[screen.id].append(f"Links to requirements {', '.join(matched)}")
        used = [
            components[str(component)]
            for component in screen.component_ids
            if str(component) in components
        ]
        if used:
            reasons[screen.id].append(f"Uses affected components {', '.join(used)}")

    affected = {screen.id: screen.title for screen in screens if reasons[screen.id]}
    for screen in screens:
        targets = sorted(
            {
                affected[action.target_screen_id]
                for action in screen.actions
                if action.target_screen_id in affected and action.target_screen_id != screen.id
            }
        )
        if targets:
            reasons[screen.id].append(f"Links to a screen under review · {', '.join(targets)}")

    return PrototypeImpact(
        issue=summarize(issue),
        screens=[
            AffectedPrototypeScreen(
                screen_id=screen.id, title=screen.title, reasons=reasons[screen.id]
            )
            for screen in screens
            if reasons[screen.id]
        ],
    )
