"""Append-only project release sign-offs."""

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Integer, Text, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class ProjectRelease(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "project_releases"
    __table_args__ = (
        UniqueConstraint("project_id", "number", name="uq_project_release_number"),
        UniqueConstraint("plan_id", name="uq_project_release_plan"),
        CheckConstraint("number >= 1", name="number"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="RESTRICT")
    )
    plan_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("work_plans.id", ondelete="RESTRICT")
    )
    number: Mapped[int] = mapped_column(Integer)
    summary: Mapped[str] = mapped_column(Text)
    snapshot: Mapped[dict] = mapped_column(JSONB)
