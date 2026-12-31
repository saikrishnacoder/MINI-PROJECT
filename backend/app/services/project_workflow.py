"""Derive workspace progress from the records that govern each handoff."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.baselines import Baseline, BaselineFeedback
from app.models.changes import ChangeRequest
from app.models.clarifications import Clarification
from app.models.users import ProjectMember
from app.schemas.projects import ProjectNextAction
from app.services.baselines import governance_blockers, preview_baseline
from app.services.requirements import list_current


def project_workflow(
    session: Session, project_id: uuid.UUID, *, prioritize_approval: bool = False
) -> tuple[str, ProjectNextAction]:
    baseline_id = session.scalar(
        select(Baseline.id)
        .where(Baseline.project_id == project_id, Baseline.sealed_by_id.is_not(None))
        .order_by(Baseline.version.desc())
        .limit(1)
    )
    if baseline_id is not None:
        review_priority = []
        if prioritize_approval:
            latest_revision = (
                select(ArchitectureRevision.id)
                .where(ArchitectureRevision.baseline_id == baseline_id)
                .order_by(ArchitectureRevision.number.desc())
                .limit(1)
                .scalar_subquery()
            )
            ready_to_review = (ChangeRequest.status == "analyzed") & (
                ChangeRequest.architecture_revision_id == latest_revision
            )
            review_priority.append(ready_to_review.desc().nulls_last())
        # A newer closed decision must not hide work still pending on this scope.
        latest = session.execute(
            select(ChangeRequest.id, ChangeRequest.status)
            .where(
                ChangeRequest.project_id == project_id,
                ChangeRequest.status != "withdrawn",
                (ChangeRequest.source_baseline_id == baseline_id)
                | (ChangeRequest.result_baseline_id == baseline_id),
            )
            .order_by(
                *review_priority,
                ChangeRequest.status.in_(("applied", "rejected")),
                ChangeRequest.number.desc().nulls_last(),
                ChangeRequest.created_at.desc(),
                ChangeRequest.id.desc(),
            )
            .limit(1)
        ).first()
        if latest is not None:
            if latest.status in {"approved", "rejected", "applied"}:
                stage = "Change review" if latest.status == "approved" else "Baselined"
                return stage, ProjectNextAction(kind="share_change", change_id=latest.id)
            if latest.status == "analyzed":
                return "Change review", ProjectNextAction(kind="review_change", change_id=latest.id)
            if latest.status in {"open", "analysing", "draft"}:
                return "Change review", ProjectNextAction(
                    kind="analyze_change", change_id=latest.id
                )
        architecture = session.scalar(
            select(ArchitectureRevision.id)
            .where(ArchitectureRevision.baseline_id == baseline_id)
            .limit(1)
        )
        if architecture is not None:
            return "In build", ProjectNextAction(kind="draft_change")
        return "Baselined", ProjectNextAction(kind="review_architecture")

    scope = [
        item
        for item in list_current(session, project_id)
        if item.requirement.current_status != "superseded"
    ]
    if scope and all(
        item.version.acceptance_criterion and item.version.validation_status != "rejected"
        for item in scope
    ):
        has_feedback = session.scalar(
            select(BaselineFeedback.id).where(BaselineFeedback.project_id == project_id).limit(1)
        )
        if has_feedback and any(
            reason.code == "candidate_returned"
            for reason in preview_baseline(session, project_id).blocking_reasons
        ):
            return "In analysis", ProjectNextAction(kind="review_requirements")
        if all(item.version.validation_status == "confirmed" for item in scope):
            blockers = governance_blockers(session, project_id)
            if any(item.clarification_id is not None for item in blockers):
                return "In review", ProjectNextAction(kind="resolve_clarification")
            if any(item.finding_id is not None for item in blockers):
                return "In review", ProjectNextAction(kind="review_audit")
            return "In review", ProjectNextAction(kind="seal_scope")
        return "In review", ProjectNextAction(kind="review_requirements")
    collaboration_started = session.scalar(
        select(
            select(Clarification.id)
            .where(Clarification.project_id == project_id, Clarification.status == "resolved")
            .exists()
            | select(ProjectMember.id)
            .where(ProjectMember.project_id == project_id, ProjectMember.role != "owner")
            .exists()
        )
    )
    if scope:
        return "In analysis", ProjectNextAction(kind="review_requirements")
    stage = "In analysis" if collaboration_started else "Draft"
    return stage, ProjectNextAction(kind="prepare_scope")
