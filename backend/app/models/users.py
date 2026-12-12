"""Users, projects and stakeholders."""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin

PROJECT_ROLES = ("viewer", "editor", "approver", "owner")
ROLE_LEVELS = {role: level for level, role in enumerate(PROJECT_ROLES)}


class ProjectMember(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A user's role on one project; the basis of per-project access control."""

    __tablename__ = "project_members"
    __table_args__ = (
        UniqueConstraint("project_id", "user_id", name="uq_project_members_project_id_user_id"),
        CheckConstraint(
            "role IN ('viewer', 'editor', 'approver', 'owner')",
            name="role",
        ),
        Index("ix_project_members_user_id", "user_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False, server_default="viewer")


class User(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A person who signs in to the workspace."""

    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str | None] = mapped_column(String(200))


class Project(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A engagements workspace: one product, its requirements and baselines."""

    __tablename__ = "projects"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'archived')",
            name="status",
        ),
        CheckConstraint("next_requirement_number >= 1", name="requirement_counter_positive"),
        Index("ix_projects_owner_id", "owner_id"),
        Index("ix_projects_recent", "created_at", "id"),
    )

    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None]
    trial_design: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="active")
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ai_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"))
    mode: Mapped[str | None] = mapped_column(String(40))
    budget_limit: Mapped[float | None] = mapped_column(Numeric(12, 2))
    deadline: Mapped[date | None] = mapped_column(Date)
    next_requirement_number: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="1"
    )
    next_change_number: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")


class Stakeholder(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A named person on the client side and what they may sign off."""

    __tablename__ = "stakeholders"
    __table_args__ = (Index("ix_stakeholders_project_id", "project_id"),)

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[str | None] = mapped_column(String(100))
    approval_authority: Mapped[str | None] = mapped_column(String(100))
