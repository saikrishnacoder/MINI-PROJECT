"""Sign off current, verified work and read past releases."""

import uuid
from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.releases import ProjectRelease
from app.models.users import ProjectMember, User
from app.schemas.architecture import ArchitectureModel
from app.schemas.releases import (
    ReleaseDetail,
    ReleasedRequirement,
    ReleasePerson,
    ReleaseSnapshot,
    ReleaseSummary,
    SignOffRelease,
)
from app.services import release_readiness, work_plan
from app.services.requirements import lock_project


class ReleaseConflict(ValueError):
    """The requested release cannot be signed against the current project."""


def _detail(record: ProjectRelease) -> ReleaseDetail:
    snapshot = ReleaseSnapshot.model_validate(record.snapshot)
    return ReleaseDetail(
        id=record.id,
        plan_id=record.plan_id,
        number=record.number,
        created_at=record.created_at,
        source=snapshot.source,
        approver=snapshot.approver,
        summary=record.summary,
        snapshot=snapshot,
    )


def list_releases(session: Session, project_id: uuid.UUID) -> list[ReleaseSummary]:
    records = session.execute(
        select(
            ProjectRelease.id,
            ProjectRelease.plan_id,
            ProjectRelease.number,
            ProjectRelease.created_at,
            ProjectRelease.snapshot["source"].label("source"),
            ProjectRelease.snapshot["approver"].label("approver"),
        )
        .where(ProjectRelease.project_id == project_id)
        .order_by(ProjectRelease.number.desc())
    )
    return [ReleaseSummary.model_validate(row._mapping) for row in records]


def get_release(session: Session, project_id: uuid.UUID, release_id: uuid.UUID) -> ReleaseDetail:
    record = session.scalar(
        select(ProjectRelease).where(
            ProjectRelease.project_id == project_id, ProjectRelease.id == release_id
        )
    )
    if record is None:
        raise LookupError("Release record not found.")
    return _detail(record)


def sign_off(session: Session, member: ProjectMember, payload: SignOffRelease) -> ReleaseDetail:
    project = lock_project(session, member.project_id)
    existing = session.scalar(
        select(ProjectRelease).where(
            ProjectRelease.project_id == project.id,
            ProjectRelease.plan_id == payload.expected_plan_id,
        )
    )
    if existing is not None:
        record = _detail(existing)
        if record.approver.id == member.user_id and record.summary == payload.summary:
            return record
        raise ReleaseConflict(f"This plan was already signed off as R{record.number}.")
    if project.status != "active":
        raise ReleaseConflict("Only active projects can be signed off.")

    baseline, revision, prototype, source = work_plan.latest_inputs(session, project.id)
    plan = work_plan.plan_for_source(session, project.id, source) if source else None
    if plan is None or plan.id != payload.expected_plan_id:
        raise ReleaseConflict("The release inputs changed. Review the latest work plan first.")
    detail = work_plan.plan_detail(session, plan)
    readiness = release_readiness.assess(session, project.id, baseline.id, True, detail)
    if readiness.blockers:
        raise ReleaseConflict("Release blockers remain. Review the updated readiness checks.")

    verified = defaultdict(list)
    people_ids = {member.user_id}
    for task in detail.tasks:
        review = task.latest_review
        if (
            review is None
            or review.decision != "approved"
            or review.reviewed_at is None
            or set(review.checked_version_ids) != set(task.coverage.requirement_version_ids)
            or (not review.checked_version_ids and not review.verified_result)
        ):
            raise ReleaseConflict(f"Task “{task.title}” needs a recorded acceptance review.")
        for version_id in review.checked_version_ids:
            verified[version_id].append(task.id)
        people_ids.update(
            actor_id
            for actor_id in (review.reviewer_id, review.submitted_by_id, task.assignee_id)
            if actor_id is not None
        )
    requirements = []
    for item in detail.snapshot.requirements:
        if not verified[item.version_id]:
            raise ReleaseConflict(f"{item.key} needs a verified task before release.")
        requirements.append(
            ReleasedRequirement(**item.model_dump(), verified_task_ids=verified[item.version_id])
        )
    people = [
        ReleasePerson.model_validate(user)
        for user in session.scalars(select(User).where(User.id.in_(people_ids)).order_by(User.id))
    ]
    snapshot = ReleaseSnapshot(
        project_title=project.title,
        source=source,
        baseline_hash=baseline.hash,
        architecture_hash=revision.hash,
        architecture=ArchitectureModel.model_validate(revision.model),
        prototype=prototype.model,
        requirements=requirements,
        tasks=detail.tasks,
        people=people,
        approver=next(person for person in people if person.id == member.user_id),
        approver_role=member.role,
    )
    last_number = session.scalar(
        select(func.max(ProjectRelease.number)).where(ProjectRelease.project_id == project.id)
    )
    record = ProjectRelease(
        project_id=project.id,
        plan_id=plan.id,
        number=(last_number or 0) + 1,
        summary=payload.summary,
        snapshot=snapshot.model_dump(mode="json"),
        created_at=func.clock_timestamp(),
    )
    session.add(record)
    session.flush()
    project.released_at = record.created_at
    session.flush()
    return _detail(record)
