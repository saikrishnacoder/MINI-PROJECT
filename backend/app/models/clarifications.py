"""Project questions and recorded answers, optionally linked to a requirement."""

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    Text,
    Uuid,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class Clarification(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "clarifications"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "requirement_id"],
            ["requirements.project_id", "requirements.id"],
            name="fk_clarification_requirement_scope",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["project_id", "source_suggestion_id"],
            ["ai_suggestions.project_id", "ai_suggestions.id"],
            name="fk_clarification_intake_scope",
            ondelete="RESTRICT",
        ),
        CheckConstraint(
            "status IN ('open', 'resolved', 'dismissed')",
            name="status",
        ),
        CheckConstraint(
            "(status = 'resolved' AND answer IS NOT NULL AND resolved_at IS NOT NULL) OR "
            "(status <> 'resolved' AND answer IS NULL AND resolved_at IS NULL)",
            name="resolution",
        ),
        Index("ix_clarifications_project_status", "project_id", "status"),
        Index("ix_clarifications_project_requirement", "project_id", "requirement_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="RESTRICT"),
        nullable=False,
    )
    requirement_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    source_suggestion_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), unique=True)
    question: Mapped[str] = mapped_column(Text)
    blocking: Mapped[bool] = mapped_column(Boolean, server_default=true(), nullable=False)
    blocking_context: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), server_default="open", nullable=False)
    answer: Mapped[str | None] = mapped_column(Text)
    created_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    resolved_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
