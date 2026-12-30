"""Project CRUD scoped by per-project membership."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, tuple_
from sqlalchemy.orm import Session, load_only

from app.api.deps import REQUEST_TRANSACTION, get_current_user, require_project_role
from app.models.users import Project, ProjectMember, User
from app.schemas.projects import (
    ProjectCreateRequest,
    ProjectDetail,
    ProjectListItem,
    ProjectPage,
    ProjectPatchRequest,
    ProjectResponse,
)
from app.services.project_workflow import project_workflow
from app.services.requirements import create_requirement, lock_project

router = APIRouter(prefix="/projects", tags=["projects"])

member_project = require_project_role(minimum_role="viewer")
owner_project = require_project_role(roles=("owner",))


@router.post("", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> ProjectResponse:
    """Create a project; the creator becomes its owner."""
    project = Project(
        owner_id=current_user.id,
        title=payload.title,
        description=payload.description,
        budget_limit=payload.budget_limit,
        deadline=payload.deadline,
        ai_enabled=payload.ai_enabled,
        trial_design=payload.trial_design.model_dump(mode="json") if payload.trial_design else None,
    )
    session.add(project)
    session.flush()

    session.add(ProjectMember(project_id=project.id, user_id=current_user.id, role="owner"))
    session.flush()
    for requirement in payload.initial_requirements:
        if requirement.validation_status != "unvalidated":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Create a draft before recording a review.",
            )
        create_requirement(
            session,
            project_id=project.id,
            actor=current_user,
            **requirement.model_dump(exclude={"validation_status"}),
        )
    return ProjectResponse.model_validate(project)


@router.get("")
def list_projects(
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> list[ProjectResponse]:
    """List only the projects the caller belongs to."""
    projects = (
        session.execute(
            select(Project)
            .join(ProjectMember, ProjectMember.project_id == Project.id)
            .where(ProjectMember.user_id == current_user.id)
            .order_by(Project.created_at)
        )
        .scalars()
        .all()
    )
    return [ProjectResponse.model_validate(project) for project in projects]


@router.get("/page")
def page_projects(
    limit: int = Query(default=25, ge=1, le=100),
    after: uuid.UUID | None = None,
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> ProjectPage:
    """Read a bounded page of the caller's projects, newest first."""
    visible = (
        select(Project)
        .options(
            load_only(
                Project.id,
                Project.title,
                Project.status,
                Project.released_at,
                Project.budget_limit,
                Project.deadline,
                Project.ai_enabled,
                Project.created_at,
            )
        )
        .join(ProjectMember, ProjectMember.project_id == Project.id)
        .where(ProjectMember.user_id == current_user.id)
    )
    if after is not None:
        anchor = session.scalar(visible.where(Project.id == after))
        if anchor is None:
            raise HTTPException(status_code=404, detail="Project page cursor not found")
        visible = visible.where(
            tuple_(Project.created_at, Project.id) < tuple_(anchor.created_at, anchor.id)
        )
    projects = session.scalars(
        visible.order_by(Project.created_at.desc(), Project.id.desc()).limit(limit + 1)
    ).all()
    items = projects[:limit]
    return ProjectPage(
        items=[ProjectListItem.model_validate(project) for project in items],
        next_cursor=items[-1].id if len(projects) > limit else None,
    )


@router.get("/{project_id}")
def get_project(
    project_id: uuid.UUID,
    membership: ProjectMember = Depends(member_project),
    session: Session = REQUEST_TRANSACTION,
) -> ProjectDetail:
    """Read one project; any member (viewer and up)."""
    project = session.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    stage, next_action = project_workflow(
        session, project_id, prioritize_approval=membership.role == "approver"
    )
    return ProjectDetail(
        **ProjectResponse.model_validate(project).model_dump(),
        role=membership.role,
        trial_design=project.trial_design,
        workflow_stage=stage,
        next_action=next_action,
    )


@router.patch("/{project_id}")
def patch_project(
    project_id: uuid.UUID,
    payload: ProjectPatchRequest,
    _membership: ProjectMember = Depends(owner_project),
    session: Session = REQUEST_TRANSACTION,
) -> ProjectResponse:
    """Edit the brief and project settings as the founder."""
    project = lock_project(session, project_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    session.flush()
    return ProjectResponse.model_validate(project)
