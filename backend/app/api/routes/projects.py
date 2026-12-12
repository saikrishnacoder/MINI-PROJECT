"""Project CRUD scoped by per-project membership."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_role
from app.db import get_session
from app.models.users import Project, ProjectMember, User
from app.schemas.projects import (
    ProjectCreateRequest,
    ProjectDetail,
    ProjectPatchRequest,
    ProjectResponse,
)
from app.services.requirements import lock_project

router = APIRouter(prefix="/projects", tags=["projects"])

member_project = require_project_role(minimum_role="viewer")
editor_project = require_project_role(minimum_role="editor")


@router.post("", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> ProjectResponse:
    """Create a project; the creator becomes its owner."""
    project = Project(
        owner_id=current_user.id,
        title=payload.title,
        description=payload.description,
        budget_limit=payload.budget_limit,
        deadline=payload.deadline,
        ai_enabled=payload.ai_enabled,
    )
    session.add(project)
    session.flush()

    session.add(ProjectMember(project_id=project.id, user_id=current_user.id, role="owner"))
    session.flush()
    return ProjectResponse.model_validate(project)


@router.get("")
def list_projects(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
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


@router.get("/{project_id}")
def get_project(
    project_id: uuid.UUID,
    membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> ProjectDetail:
    """Read one project; any member (viewer and up)."""
    project = session.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return ProjectDetail(
        **ProjectResponse.model_validate(project).model_dump(), role=membership.role
    )


@router.patch("/{project_id}")
def patch_project(
    project_id: uuid.UUID,
    payload: ProjectPatchRequest,
    _membership: ProjectMember = Depends(editor_project),
    session: Session = Depends(get_session),
) -> ProjectResponse:
    """Edit the mutable fields of a project; editors and above."""
    project = lock_project(session, project_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    session.flush()
    return ProjectResponse.model_validate(project)
