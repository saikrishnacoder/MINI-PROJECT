"""Derive workspace progress from the records that govern each handoff."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.baselines import Baseline, BaselineFeedback
from app.models.changes import ChangeRequest
from app.models.clarifications import Clarification
from app.models.users import ProjectMember
from app.services.baselines import preview_baseline
from app.services.requirements import list_current


def project_stage(session: Session, project_id: uuid.UUID) -> str:
    baseline_id = session.scalar(
        select(Baseline.id)
        .where(Baseline.project_id == project_id, Baseline.sealed_by_id.is_not(None))
        .order_by(Baseline.version.desc())
        .limit(1)
    )
    if baseline_id is not None:
        latest = session.scalar(
            select(ChangeRequest.status)
            .where(
                ChangeRequest.project_id == project_id,
                (ChangeRequest.source_baseline_id == baseline_id)
                | (ChangeRequest.result_baseline_id == baseline_id),
            )
            .order_by(ChangeRequest.number.desc().nulls_last(), ChangeRequest.created_at.desc())
            .limit(1)
        )
        if latest in {"open", "analysing", "draft", "analyzed", "approved"}:
            return "Change review"
        if latest in {"applied", "rejected"}:
            return "Baselined"
        architecture = session.scalar(
            select(ArchitectureRevision.id)
            .where(ArchitectureRevision.baseline_id == baseline_id)
            .limit(1)
        )
        return "In build" if architecture else "Baselined"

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
            select(BaselineFeedback.id)
            .where(BaselineFeedback.project_id == project_id)
            .limit(1)
        )
        if has_feedback and any(
            reason.code == "candidate_returned"
            for reason in preview_baseline(session, project_id).blocking_reasons
        ):
            return "In analysis"
        return "In review"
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
    return "In analysis" if scope or collaboration_started else "Draft"
