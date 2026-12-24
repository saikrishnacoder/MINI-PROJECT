"""Generate work from approved artifacts and keep task assignments project-scoped."""

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.baselines import Baseline
from app.models.users import ProjectMember, User
from app.models.work_plan import WorkPlan, WorkTask, WorkTaskReview
from app.schemas.architecture import ArchitectureModel
from app.schemas.baselines import BaselineManifest
from app.schemas.prototypes import PrototypeModel
from app.schemas.work_plan import (
    PlanComponent,
    PlanDetail,
    PlanMember,
    PlanRequirement,
    PlanScreen,
    PlanSnapshot,
    PlanSource,
    PlanSummary,
    PlanWorkspace,
    ReviewTask,
    SubmitTask,
    TaskCoverage,
    TaskResponse,
    TaskReviewResponse,
    UpdateTask,
)
from app.services import architecture, prototypes, release_readiness
from app.services.requirements import lock_project


class PlanConflict(ValueError):
    """The plan inputs or a task revision changed."""


def latest_inputs(session: Session, project_id: uuid.UUID):
    baseline = session.scalar(
        select(Baseline)
        .where(
            Baseline.project_id == project_id,
            Baseline.manifest.is_not(None),
            Baseline.sealed_by_id.is_not(None),
        )
        .order_by(Baseline.version.desc())
        .limit(1)
    )
    if baseline is None:
        return None, None, None, None
    revision = architecture.latest_revision(session, project_id, baseline.id)
    if revision is None:
        return baseline, None, None, None
    prototype = prototypes.read_prototype(session, project_id, revision.id)
    source = PlanSource(
        baseline_id=baseline.id,
        baseline_version=baseline.version,
        architecture_revision_id=revision.id,
        architecture_number=revision.number,
        prototype_revision=prototype.revision,
    )
    return baseline, revision, prototype, source


def plan_detail(session: Session, plan: WorkPlan) -> PlanDetail:
    snapshot = PlanSnapshot.model_validate(plan.snapshot)
    latest_id = (
        select(WorkTaskReview.id)
        .where(WorkTaskReview.task_id == WorkTask.id)
        .order_by(WorkTaskReview.submitted_revision.desc())
        .limit(1)
        .correlate(WorkTask)
        .scalar_subquery()
    )
    tasks = session.execute(
        select(WorkTask, WorkTaskReview)
        .outerjoin(WorkTaskReview, WorkTaskReview.id == latest_id)
        .where(WorkTask.plan_id == plan.id)
        .order_by(WorkTask.position)
    )
    return PlanDetail(
        id=plan.id,
        source=snapshot.source,
        snapshot=snapshot,
        tasks=[_task_response(task, review) for task, review in tasks],
    )


def plan_for_source(session: Session, project_id: uuid.UUID, source: PlanSource) -> WorkPlan | None:
    return session.scalar(
        select(WorkPlan).where(
            WorkPlan.project_id == project_id,
            WorkPlan.architecture_revision_id == source.architecture_revision_id,
            WorkPlan.prototype_revision == source.prototype_revision,
        )
    )


def _member(user: User, membership: ProjectMember) -> PlanMember:
    return PlanMember(
        user_id=user.id, email=user.email, full_name=user.full_name, role=membership.role
    )


def list_members(session: Session, project_id: uuid.UUID) -> list[PlanMember]:
    members = session.execute(
        select(User, ProjectMember)
        .join(ProjectMember, ProjectMember.user_id == User.id)
        .where(ProjectMember.project_id == project_id)
        .order_by(User.email)
    )
    return [_member(user, membership) for user, membership in members]


def workspace(
    session: Session, project_id: uuid.UUID, actor_id: uuid.UUID, plan_id: uuid.UUID | None
) -> PlanWorkspace:
    baseline, _, _, source = latest_inputs(session, project_id)
    plans = [
        PlanSummary(id=record_id, source=PlanSource.model_validate(plan_source))
        for record_id, plan_source in session.execute(
            select(WorkPlan.id, WorkPlan.snapshot["source"])
            .where(WorkPlan.project_id == project_id)
            .order_by(WorkPlan.created_at.desc(), WorkPlan.id)
        )
    ]
    current = next((plan for plan in plans if plan.source == source), None)
    selected = next((plan for plan in plans if plan.id == plan_id), None)
    if plan_id is not None and selected is None:
        raise LookupError("Work plan not found.")
    if selected is None:
        selected = current or (plans[0] if plans else None)
    detail = plan_detail(session, session.get(WorkPlan, selected.id)) if selected else None
    current_detail = None
    if current is not None:
        current_detail = (
            detail
            if selected.id == current.id
            else plan_detail(session, session.get(WorkPlan, current.id))
        )
    return PlanWorkspace(
        latest_source=source,
        blocker=None if source else ("architecture" if baseline else "baseline"),
        baseline_id=baseline.id if baseline else None,
        selected=detail,
        plans=plans,
        members=list_members(session, project_id),
        current_user_id=actor_id,
        release_readiness=release_readiness.assess(
            session,
            project_id,
            baseline.id if baseline else None,
            source is not None,
            current_detail,
        ),
    )


def _generate_tasks(
    manifest: BaselineManifest, model: ArchitectureModel, prototype: PrototypeModel
) -> Iterator[tuple[str, TaskCoverage]]:
    covered = set()
    screen_coverage: dict[uuid.UUID, set[uuid.UUID]] = {}
    for screen in prototype.screens:
        covered.update(screen.requirement_version_ids)
        for component_id in screen.component_ids:
            screen_coverage.setdefault(component_id, set()).update(screen.requirement_version_ids)
        yield (
            f"Build and verify {screen.title}",
            TaskCoverage(
                kind="screen",
                requirement_version_ids=screen.requirement_version_ids,
                screen_ids=[screen.id],
                component_ids=screen.component_ids,
            ),
        )
    for component in sorted(model.nodes, key=lambda node: (node.name.casefold(), node.id)):
        related_screens = [
            screen.id for screen in prototype.screens if component.id in screen.component_ids
        ]
        screen_requirements = screen_coverage.get(component.id, set())
        if component.kind == "actor" or (
            component.kind == "ui" and set(component.requirement_version_ids) <= screen_requirements
        ):
            continue
        covered.update(component.requirement_version_ids)
        yield (
            f"Implement {component.name}",
            TaskCoverage(
                kind="component",
                requirement_version_ids=component.requirement_version_ids,
                screen_ids=related_screens,
                component_ids=[component.id],
            ),
        )
    for requirement in manifest.requirements:
        if requirement.version_id not in covered:
            yield (
                f"Implement {requirement.key}",
                TaskCoverage(
                    kind="requirement",
                    requirement_version_ids=[requirement.version_id],
                    screen_ids=[],
                    component_ids=[],
                ),
            )


def generate_plan(session: Session, project_id: uuid.UUID, expected: PlanSource) -> uuid.UUID:
    lock_project(session, project_id)
    baseline, revision, prototype, source = latest_inputs(session, project_id)
    if source is None or source != expected:
        raise PlanConflict("The approved scope or prototype changed. Open the latest inputs.")
    existing = plan_for_source(session, project_id, source)
    if existing is not None:
        return existing.id
    manifest = BaselineManifest.model_validate(baseline.manifest)
    model = ArchitectureModel.model_validate(revision.model)
    snapshot = PlanSnapshot(
        source=source,
        requirements=[
            PlanRequirement.model_validate(item.model_dump()) for item in manifest.requirements
        ],
        screens=[PlanScreen.model_validate(item.model_dump()) for item in prototype.model.screens],
        components=[PlanComponent.model_validate(item.model_dump()) for item in model.nodes],
    )
    plan = WorkPlan(
        project_id=project_id,
        architecture_revision_id=revision.id,
        prototype_revision=prototype.revision,
        snapshot=snapshot.model_dump(mode="json"),
    )
    session.add(plan)
    session.flush()
    generated = _generate_tasks(manifest, model, prototype.model)
    session.add_all(
        WorkTask(
            plan_id=plan.id,
            position=position,
            title=title[:180],
            status="todo",
            revision=1,
            coverage=coverage.model_dump(mode="json"),
        )
        for position, (title, coverage) in enumerate(generated)
    )
    session.flush()
    return plan.id


def _membership(
    session: Session, project_id: uuid.UUID, user_id: uuid.UUID
) -> ProjectMember | None:
    return session.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id, ProjectMember.user_id == user_id
        )
    )


def release_assignments(
    session: Session, user_id: uuid.UUID, *, project_id: uuid.UUID | None = None
) -> None:
    """Release active work without rewriting the revision pinned to a submission."""
    statement = update(WorkTask).where(
        WorkTask.assignee_id == user_id, WorkTask.status.not_in(("submitted", "approved"))
    )
    if project_id is not None:
        plans = select(WorkPlan.id).where(WorkPlan.project_id == project_id)
        statement = statement.where(WorkTask.plan_id.in_(plans))
    session.execute(statement.values(assignee_id=None, revision=WorkTask.revision + 1))


def add_member(session: Session, project_id: uuid.UUID, email: str) -> PlanMember:
    user = session.scalar(
        select(User).where(User.email == email.lower()).with_for_update(read=True, key_share=True)
    )
    lock_project(session, project_id)
    if user is None:
        raise LookupError("No Tenor account found. Ask your teammate to create an account first.")
    membership = _membership(session, project_id, user.id)
    if membership is None:
        membership = ProjectMember(project_id=project_id, user_id=user.id, role="viewer")
        session.add(membership)
        session.flush()
    return _member(user, membership)


def _get_task(session: Session, project_id: uuid.UUID, task_id: uuid.UUID) -> WorkTask:
    lock_project(session, project_id)
    task = session.scalar(
        select(WorkTask)
        .join(WorkPlan, WorkPlan.id == WorkTask.plan_id)
        .where(WorkPlan.project_id == project_id, WorkTask.id == task_id)
    )
    if task is None:
        raise LookupError("Work task not found.")
    return task


def _check_task_version(task: WorkTask, expected: int) -> None:
    if task.revision != expected:
        raise PlanConflict("This task changed. Reload it before saving your edits.")


def _latest_review(session: Session, task: WorkTask) -> WorkTaskReview | None:
    return session.scalar(
        select(WorkTaskReview)
        .where(WorkTaskReview.task_id == task.id)
        .order_by(WorkTaskReview.submitted_revision.desc())
        .limit(1)
    )


def _task_response(task: WorkTask, review: WorkTaskReview | None) -> TaskResponse:
    response = TaskResponse.model_validate(task)
    if review is not None:
        response.latest_review = TaskReviewResponse.model_validate(review)
    return response


def update_task(
    session: Session, member: ProjectMember, task_id: uuid.UUID, payload: UpdateTask
) -> TaskResponse:
    task = _get_task(session, member.project_id, task_id)
    updates = payload.model_dump(exclude_unset=True, exclude={"expected_revision"})
    if member.role == "viewer" and (
        task.assignee_id != member.user_id or not updates.keys() <= {"status"}
    ):
        raise PermissionError("You can only update the status of tasks assigned to you.")
    _check_task_version(task, payload.expected_revision)
    if task.status in {"submitted", "approved"}:
        raise PlanConflict("Submitted or approved work is locked to its review.")
    if (assignee_id := updates.get("assignee_id")) is not None and _membership(
        session, member.project_id, assignee_id
    ) is None:
        raise ValueError("Assign tasks to a member of this project.")
    if any(getattr(task, field) != value for field, value in updates.items()):
        for field, value in updates.items():
            setattr(task, field, value)
        task.revision += 1
        session.flush()
    return _task_response(task, _latest_review(session, task))


def submit_task(
    session: Session, member: ProjectMember, task_id: uuid.UUID, payload: SubmitTask
) -> TaskResponse:
    task = _get_task(session, member.project_id, task_id)
    if task.assignee_id != member.user_id and (
        task.assignee_id is not None or member.role == "viewer"
    ):
        raise PermissionError("Only the assignee can submit assigned work.")
    _check_task_version(task, payload.expected_revision)
    if task.status in {"submitted", "approved"}:
        raise PlanConflict("This task has already been submitted.")
    task.status = "submitted"
    task.revision += 1
    review = WorkTaskReview(
        task_id=task.id,
        submitted_revision=task.revision,
        submitted_by_id=member.user_id,
        evidence=payload.evidence,
        checked_version_ids=[],
        verified_result=False,
    )
    session.add(review)
    session.flush()
    return _task_response(task, review)


def review_task(
    session: Session, member: ProjectMember, task_id: uuid.UUID, payload: ReviewTask
) -> TaskResponse:
    if member.role not in {"approver", "owner"}:
        raise PermissionError("Only project approvers and owners can review work.")
    task = _get_task(session, member.project_id, task_id)
    _check_task_version(task, payload.expected_revision)
    review = _latest_review(session, task)
    if task.status != "submitted" or review is None or review.decision is not None:
        raise PlanConflict("Submit this task before recording a review decision.")
    required = set(TaskCoverage.model_validate(task.coverage).requirement_version_ids)
    if not payload.checked_version_ids <= required:
        raise ValueError("Check only acceptance criteria linked to this task.")
    if payload.decision == "approved" and (
        payload.checked_version_ids != required or (not required and not payload.verified_result)
    ):
        raise ValueError("Verify every linked acceptance criterion before approving this task.")
    review.decision = payload.decision
    review.review_note = payload.note
    review.reviewer_id = member.user_id
    review.reviewed_at = datetime.now(UTC)
    review.checked_version_ids = sorted(str(version) for version in payload.checked_version_ids)
    review.verified_result = not required and payload.verified_result
    if (
        payload.decision == "changes_requested"
        and task.assignee_id is not None
        and _membership(session, member.project_id, task.assignee_id) is None
    ):
        task.assignee_id = None
    task.status = payload.decision
    task.revision += 1
    session.flush()
    return _task_response(task, review)
