"""Project-scoped change proposals, impact reports, review, and application."""

import uuid
from contextlib import contextmanager
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_role
from app.config import Settings, get_settings
from app.db import get_session
from app.models.changes import ChangeRequest
from app.models.users import ProjectMember, User
from app.models.work_plan import WorkPlan, WorkTask
from app.models.workflow_records import ChangeComment
from app.schemas.changes import (
    AnalyzeChange,
    ApplyChange,
    ChangeResponse,
    ChangeSummary,
    NewChange,
    ReviewChange,
    RunResponse,
    UpdateChange,
)
from app.schemas.requirements import RequirementText
from app.services import architecture, requirements
from app.services import changes as service
from app.services.mail import send_workspace_notice

router = APIRouter(prefix="/projects/{project_id}/changes", tags=["changes"])
member = require_project_role(minimum_role="viewer")
editor = require_project_role(roles=("editor", "developer", "owner"))
approver = require_project_role(minimum_role="approver")


@contextmanager
def change_errors():
    try:
        yield
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except (
        service.ChangeConflict,
        architecture.ArchitectureConflict,
        requirements.VersionConflict,
    ) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except service.InvalidProposal as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("")
def list_changes(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[ChangeSummary]:
    return service.list_changes(session, project_id)


class ChangePage(BaseModel):
    items: list[ChangeSummary]
    next_cursor: uuid.UUID | None


@router.get("/page")
def page_changes(
    project_id: uuid.UUID,
    limit: int = Query(default=25, ge=1, le=100),
    after: uuid.UUID | None = None,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ChangePage:
    visible = select(ChangeRequest).where(
        ChangeRequest.project_id == project_id, ChangeRequest.proposal.is_not(None)
    )
    if after is not None:
        with change_errors():
            anchor = service.get_change(session, project_id, after)
        visible = visible.where(ChangeRequest.number < anchor.number)
    rows = session.scalars(visible.order_by(ChangeRequest.number.desc()).limit(limit + 1)).all()
    return ChangePage(
        items=[ChangeSummary.model_validate(row) for row in rows[:limit]],
        next_cursor=rows[limit - 1].id if len(rows) > limit else None,
    )


@router.post("", status_code=201)
def create_change(
    project_id: uuid.UUID,
    payload: NewChange,
    membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.create_change(session, project_id, membership.user_id, payload)
        return service.change_response(session, change)


@router.get("/{change_id}")
def get_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        return service.change_response(session, service.get_change(session, project_id, change_id))


class CommentRequest(BaseModel):
    body: RequirementText


class CommentResponse(CommentRequest):
    id: uuid.UUID
    author: str
    created_at: datetime


@router.get("/{change_id}/comments")
def read_comments(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[CommentResponse]:
    with change_errors():
        service.get_change(session, project_id, change_id)
    rows = session.execute(
        select(ChangeComment, User.full_name)
        .join(User, User.id == ChangeComment.author_id)
        .where(ChangeComment.change_id == change_id)
        .order_by(ChangeComment.created_at, ChangeComment.id)
    )
    return [
        CommentResponse(
            id=comment.id,
            body=comment.body,
            created_at=comment.created_at,
            author=name or "Project member",
        )
        for comment, name in rows
    ]


@router.post("/{change_id}/comments", status_code=201)
def post_comment(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: CommentRequest,
    _membership: ProjectMember = Depends(member),
    actor: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> CommentResponse:
    with change_errors():
        service.get_change(session, project_id, change_id)
    comment = ChangeComment(change_id=change_id, author_id=actor.id, body=payload.body)
    session.add(comment)
    session.flush()
    return CommentResponse(
        id=comment.id,
        body=comment.body,
        created_at=comment.created_at,
        author=actor.full_name or "Project member",
    )


@router.get("/{change_id}/impact-runs")
def list_impact_runs(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[RunResponse]:
    with change_errors():
        return service.list_runs(session, service.get_change(session, project_id, change_id))


@router.patch("/{change_id}")
def update_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: UpdateChange,
    _membership: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.update_change(session, project_id, change_id, payload)
        return service.change_response(session, change)


@router.post("/{change_id}/analyze")
def analyze_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: AnalyzeChange,
    _membership: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> ChangeResponse:
    with change_errors():
        if settings.invitation_smtp_host:
            requirements.lock_project(session, project_id)
        previous_status = service.get_change(session, project_id, change_id).status
        change = service.analyze_change(
            session, project_id, change_id, payload.expected_revision, payload.recommendation
        )
        result = service.change_response(session, change)
        if settings.invitation_smtp_host and previous_status == "draft" and result.current_run:
            snapshot = result.current_run.snapshot
            versions = {str(item.baseline_version_id) for item in snapshot.working_versions}
            for operation in snapshot.proposal.operations:
                if operation.operation == "add":
                    versions.update(str(version_id) for version_id in operation.related_version_ids)
            components = {
                item.artifact_id for item in snapshot.impacts if item.artifact_type == "component"
            }
            plan_id = session.scalar(
                select(WorkPlan.id)
                .where(
                    WorkPlan.project_id == project_id,
                    WorkPlan.architecture_revision_id == snapshot.architecture_revision_id,
                )
                .order_by(WorkPlan.prototype_revision.desc())
                .limit(1)
            )
            rows = (
                session.execute(
                    select(User.email, WorkTask.coverage)
                    .join(WorkTask, WorkTask.assignee_id == User.id)
                    .join(ProjectMember, ProjectMember.user_id == User.id)
                    .where(
                        WorkTask.plan_id == plan_id,
                        ProjectMember.project_id == project_id,
                        ProjectMember.role == "developer",
                    )
                )
                if plan_id
                else ()
            )
            recipients = {
                email
                for email, scope in rows
                if versions.intersection(scope["requirement_version_ids"])
                or components.intersection(scope["component_ids"])
            }
            if recipients:
                session.commit()
                path = (
                    f"/projects/{project_id}/impact?change={change_id}&run={result.current_run.id}"
                )
                for email in recipients:
                    send_workspace_notice(
                        settings,
                        email,
                        "Tenor change affects your work",
                        path,
                    )
        return result


@router.post("/{change_id}/review")
def review_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: ReviewChange,
    membership: ProjectMember = Depends(approver),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.review_change(session, project_id, change_id, membership.user_id, payload)
        return service.change_response(session, change)


@router.post("/{change_id}/apply")
def apply_change(
    project_id: uuid.UUID,
    change_id: uuid.UUID,
    payload: ApplyChange,
    _membership: ProjectMember = Depends(approver),
    actor: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> ChangeResponse:
    with change_errors():
        change = service.apply_change(session, project_id, change_id, actor, payload.expected_hash)
        return service.change_response(session, change)
