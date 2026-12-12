"""Work plans derived from a specific approved scope and saved workflow."""

import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class WorkPlan(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "work_plans"
    __table_args__ = (
        UniqueConstraint(
            "architecture_revision_id", "prototype_revision", name="uq_work_plan_source"
        ),
        CheckConstraint("prototype_revision >= 0", name="prototype_revision"),
        Index("ix_work_plans_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE")
    )
    architecture_revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_revisions.id", ondelete="RESTRICT")
    )
    prototype_revision: Mapped[int] = mapped_column(Integer)
    snapshot: Mapped[dict] = mapped_column(JSONB)


class WorkTask(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "work_tasks"
    __table_args__ = (
        CheckConstraint(
            "status IN ('todo', 'in_progress', 'submitted', 'changes_requested', 'approved')",
            name="status",
        ),
        UniqueConstraint("plan_id", "position", name="uq_work_task_position"),
    )

    plan_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("work_plans.id", ondelete="CASCADE")
    )
    position: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(180))
    status: Mapped[str] = mapped_column(String(20))
    revision: Mapped[int] = mapped_column(Integer)
    assignee_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    coverage: Mapped[dict] = mapped_column(JSONB)


class WorkTaskReview(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A submission and its one review decision."""

    __tablename__ = "work_task_reviews"
    __table_args__ = (
        UniqueConstraint("task_id", "submitted_revision", name="uq_work_task_review_revision"),
        CheckConstraint("decision IN ('approved', 'changes_requested')", name="decision"),
    )

    task_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("work_tasks.id", ondelete="CASCADE")
    )
    submitted_revision: Mapped[int] = mapped_column(Integer)
    submitted_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    evidence: Mapped[str | None] = mapped_column(Text)
    decision: Mapped[str | None] = mapped_column(String(20))
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_note: Mapped[str | None] = mapped_column(Text)
    checked_version_ids: Mapped[list] = mapped_column(JSONB)
    verified_result: Mapped[bool]
