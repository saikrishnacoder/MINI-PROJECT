"""Close access atomically, preserving project evidence and team ownership."""

from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.models import (
    AccountMap,
    ArchitectureRevision,
    Project,
    ProjectInvitation,
    ProjectMember,
    PrototypeShare,
    User,
    WorkTask,
)
from app.models.users import AuthActivity
from app.schemas.privacy import DeletionReview, OwnedProject, Teammate
from app.services import account_security

REVIEW_CHANGED = "Project ownership or team membership changed. Review deletion again."


def review(session: Session, user: User) -> DeletionReview:
    projects = session.execute(
        select(Project.id, Project.title, Project.owner_id, ProjectMember.role)
        .join(ProjectMember)
        .where(ProjectMember.user_id == user.id)
        .order_by(Project.title, Project.id)
    ).all()
    owned = {}
    for project in projects:
        if (project.owner_id == user.id) != (project.role == "owner"):
            raise HTTPException(409, "Contact your administrator to reconcile project ownership.")
        if project.owner_id == user.id:
            owned[project.id] = OwnedProject(id=project.id, title=project.title, teammates=[])
    if owned:
        team = session.execute(
            select(ProjectMember.project_id, User.id, User.email, User.email_verified_at)
            .join(User)
            .where(ProjectMember.project_id.in_(owned), User.id != user.id)
            .order_by(User.email)
        )
        for row in team:
            owned[row.project_id].teammates.append(
                Teammate(id=row.id, email=row.email, verified=row.email_verified_at is not None)
            )
    return DeletionReview(
        account_id=user.id,
        email=user.email,
        mfa_enabled=bool(user.mfa_secret),
        owned=list(owned.values()),
        joined_count=len(projects) - len(owned),
    )


def close_account(session: Session, user: User, successors: dict[UUID, UUID | None]) -> None:
    """Caller holds the user lock. Serialize with team changes and invitation acceptance."""
    memberships = select(ProjectMember.project_id).where(ProjectMember.user_id == user.id)
    projects = session.scalars(
        select(Project)
        .where((Project.id.in_(memberships)) | (Project.owner_id == user.id))
        .order_by(Project.id)
        .with_for_update()
    ).all()
    owned = {project.id: project for project in projects if project.owner_id == user.id}
    current = review(session, user)
    if owned.keys() != successors.keys() or len(current.owned) != len(owned):
        raise HTTPException(409, REVIEW_CHANGED)
    archived = []
    for project in current.owned:
        successor = successors[project.id]
        if not project.teammates and successor is None:
            owned[project.id].status = "archived"
            archived.append(project.id)
        elif any(member.id == successor and member.verified for member in project.teammates):
            owned[project.id].owner_id = successor
            session.execute(
                update(ProjectMember)
                .where(ProjectMember.project_id == project.id, ProjectMember.user_id == successor)
                .values(role="owner")
            )
        else:
            raise HTTPException(409, REVIEW_CHANGED)

    if archived:
        revisions = select(ArchitectureRevision.id).where(
            ArchitectureRevision.project_id.in_(archived)
        )
        session.execute(
            update(PrototypeShare)
            .where(
                PrototypeShare.architecture_revision_id.in_(revisions),
                PrototypeShare.revoked_at.is_(None),
            )
            .values(revoked_at=func.now())
        )
    session.execute(
        delete(ProjectInvitation).where(
            (ProjectInvitation.email == user.email) | ProjectInvitation.project_id.in_(archived)
        )
    )
    # Release active work without rewriting the revision pinned to a submission.
    session.execute(
        update(WorkTask)
        .where(WorkTask.assignee_id == user.id, WorkTask.status.not_in(("submitted", "approved")))
        .values(assignee_id=None, revision=WorkTask.revision + 1)
    )
    session.execute(delete(ProjectMember).where(ProjectMember.user_id == user.id))
    account_security.invalidate(session, user)
    session.execute(delete(AuthActivity).where(AuthActivity.user_id == user.id))
    session.execute(delete(AccountMap).where(AccountMap.user_id == user.id))

    # Deleting even an unused user triggers ON DELETE SET NULL statements on
    # append-only tables. Retain a disabled actor without any sign-in identity.
    user.created_at = func.to_timestamp(0)
    user.email = f"deleted-{user.id.hex}"
    user.hashed_password = User.DISABLED_PASSWORD
    user.email_verified_at = user.full_name = None
    user.mfa_secret = user.mfa_last_step = user.recovery_hashes = None
