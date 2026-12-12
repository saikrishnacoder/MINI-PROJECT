"""Check the current project inputs, work reviews and governance blockers."""

import uuid

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.changes import ChangeRequest
from app.models.prototypes import PrototypeIssue, PrototypeRetest
from app.schemas.work_plan import PlanDetail, ReleaseBlocker, ReleaseReadiness
from app.services.baselines import governance_blockers

TASK_BLOCKERS = {
    "todo": "Work has not started",
    "in_progress": "Work is in progress",
    "submitted": "Waiting for acceptance review",
    "changes_requested": "Changes requested",
}


def _issues(session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID):
    has_passed = (
        select(PrototypeRetest.id)
        .where(PrototypeRetest.issue_id == PrototypeIssue.id, PrototypeRetest.outcome == "passed")
        .exists()
    )
    return session.execute(
        select(
            PrototypeIssue.id,
            PrototypeIssue.title,
            ArchitectureRevision.baseline_id,
            ArchitectureRevision.id,
        )
        .join(
            ArchitectureRevision, ArchitectureRevision.id == PrototypeIssue.architecture_revision_id
        )
        .outerjoin(ChangeRequest, ChangeRequest.prototype_issue_id == PrototypeIssue.id)
        .where(
            ArchitectureRevision.project_id == project_id,
            or_(
                ArchitectureRevision.baseline_id == baseline_id,
                ChangeRequest.result_baseline_id == baseline_id,
            ),
            ~has_passed,
        )
        .order_by(PrototypeIssue.created_at, PrototypeIssue.id)
    )


def assess(
    session: Session,
    project_id: uuid.UUID,
    baseline_id: uuid.UUID | None,
    has_architecture: bool,
    plan: PlanDetail | None,
) -> ReleaseReadiness:
    blockers: list[ReleaseBlocker] = []
    if baseline_id is None:
        blockers.append(ReleaseBlocker(kind="baseline", message="Seal the approved requirements."))
    elif not has_architecture:
        blockers.append(
            ReleaseBlocker(
                kind="architecture",
                message="Review and save architecture for the latest baseline.",
                baseline_id=baseline_id,
            )
        )
    elif plan is None:
        blockers.append(
            ReleaseBlocker(
                kind="plan",
                message="Generate a work plan for the latest baseline, architecture and prototype.",
            )
        )

    for item in governance_blockers(session, project_id):
        blockers.append(
            ReleaseBlocker(
                kind="audit" if item.finding_id else "clarification",
                message=item.message,
            )
        )

    if baseline_id is not None:
        pending = session.scalars(
            select(ChangeRequest)
            .where(
                ChangeRequest.project_id == project_id,
                ChangeRequest.source_baseline_id == baseline_id,
                ChangeRequest.status == "approved",
            )
            .order_by(ChangeRequest.number)
        )
        for change in pending:
            blockers.append(
                ReleaseBlocker(
                    kind="change",
                    message=f"Apply the approved change “{change.description}”.",
                    target_id=change.id,
                )
            )
        for issue_id, title, issue_baseline_id, architecture_id in _issues(
            session, project_id, baseline_id
        ):
            blockers.append(
                ReleaseBlocker(
                    kind="issue",
                    message=f"Resolve prototype issue “{title}”.",
                    target_id=issue_id,
                    baseline_id=issue_baseline_id,
                    architecture_revision_id=architecture_id,
                )
            )

    tasks = plan.tasks if plan else []
    for task in tasks:
        if task.status != "approved":
            blockers.append(
                ReleaseBlocker(
                    kind="task",
                    message=f"{TASK_BLOCKERS[task.status]} · {task.title}",
                    target_id=task.id,
                    task_status=task.status,
                )
            )
    return ReleaseReadiness(
        plan_id=plan.id if plan else None,
        approved_tasks=sum(task.status == "approved" for task in tasks),
        total_tasks=len(tasks),
        blockers=blockers,
    )
