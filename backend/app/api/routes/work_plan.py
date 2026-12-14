"""Project work plan generation, assignments and status updates."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.config import Settings, get_settings
from app.db import get_session
from app.models.users import ProjectMember, User
from app.models.work_plan import WorkTask
from app.schemas.work_plan import (
    AddPlanMember,
    PlanMember,
    PlanSource,
    PlanWorkspace,
    ReviewTask,
    SubmitTask,
    TaskResponse,
    UpdateTask,
)
from app.services import work_plan as service
from app.services.mail import send_workspace_notice
from app.services.requirements import lock_project

router = APIRouter(prefix="/projects/{project_id}/work-plan", tags=["work plan"])
viewer = require_project_role(minimum_role="viewer")
editor = require_project_role(roles=("editor", "developer", "approver", "owner"))
approver = require_project_role(minimum_role="approver")
owner = require_project_role(minimum_role="owner")


@router.get("")
def read(
    project_id: uuid.UUID,
    plan_id: uuid.UUID | None = None,
    member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> PlanWorkspace:
    try:
        return service.workspace(session, project_id, member.user_id, plan_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("", status_code=201)
def generate(
    project_id: uuid.UUID,
    payload: PlanSource,
    member: ProjectMember = Depends(editor),
    session: Session = Depends(get_session),
) -> PlanWorkspace:
    try:
        plan_id = service.generate_plan(session, project_id, payload)
        return service.workspace(session, project_id, member.user_id, plan_id)
    except service.PlanConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/members", status_code=201)
def add_member(
    project_id: uuid.UUID,
    payload: AddPlanMember,
    _member: ProjectMember = Depends(owner),
    session: Session = Depends(get_session),
) -> PlanMember:
    try:
        return service.add_member(session, project_id, payload.email)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.patch("/tasks/{task_id}")
def update_task(
    project_id: uuid.UUID,
    task_id: uuid.UUID,
    payload: UpdateTask,
    member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> TaskResponse:
    try:
        previous = None
        if settings.invitation_smtp_host and payload.assignee_id:
            lock_project(session, project_id)
            previous = session.get(WorkTask, task_id)
        previous_assignee = previous.assignee_id if previous is not None else None
        result = service.update_task(session, member, task_id, payload)
        if previous is not None and result.assignee_id and result.assignee_id != previous_assignee:
            recipient = session.get(User, result.assignee_id)
            if recipient is not None:
                path = f"/projects/{project_id}/work-plan?plan={previous.plan_id}&task={task_id}"
                session.commit()
                send_workspace_notice(
                    settings,
                    recipient.email,
                    "New Tenor work assignment",
                    path,
                )
        return result
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except service.PlanConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/tasks/{task_id}/submit")
def submit_task(
    task_id: uuid.UUID,
    payload: SubmitTask,
    member: ProjectMember = Depends(viewer),
    session: Session = Depends(get_session),
) -> TaskResponse:
    try:
        return service.submit_task(session, member, task_id, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except service.PlanConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/tasks/{task_id}/review")
def review_task(
    task_id: uuid.UUID,
    payload: ReviewTask,
    member: ProjectMember = Depends(approver),
    session: Session = Depends(get_session),
) -> TaskResponse:
    try:
        return service.review_task(session, member, task_id, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except service.PlanConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
