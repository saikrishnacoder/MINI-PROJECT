"""AI execution log and the suggestions it produced.

Nothing here is authoritative. A suggestion only becomes a requirement,
link or estimate when a person promotes it through a service function.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class AIExecution(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """One call to the LLM provider, kept for audit and replay."""

    __tablename__ = "ai_executions"
    __table_args__ = (
        CheckConstraint(
            "reviewer_status IN ('pending', 'accepted', 'rejected', 'edited')",
            name="reviewer_status",
        ),
        Index("ix_ai_executions_project_task", "project_id", "task"),
        Index("ix_ai_executions_project_recent", "project_id", "created_at", "id"),
    )

    project_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
    )
    #: The registered task name, e.g. "smoke_test".
    task: Mapped[str | None] = mapped_column(String(80))
    #: SHA-256 of the exact redacted system and user text that was sent.
    input_hash: Mapped[str | None] = mapped_column(String(64))
    model: Mapped[str] = mapped_column(String(100), nullable=False)
    prompt_version: Mapped[str | None] = mapped_column(String(50))
    input_refs: Mapped[dict | None] = mapped_column(JSONB)
    output: Mapped[dict | None] = mapped_column(JSONB)
    reviewer_status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="pending"
    )


class AISuggestion(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A proposed change to a governed record, awaiting a human decision."""

    __tablename__ = "ai_suggestions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'accepted', 'rejected', 'superseded')",
            name="status",
        ),
        Index("ix_ai_suggestions_execution_id", "execution_id"),
        Index("ix_ai_suggestions_project_id", "project_id"),
        Index("ix_ai_suggestions_target", "target_table", "target_id"),
        UniqueConstraint("project_id", "id", name="uq_ai_suggestions_project_id_id"),
    )

    execution_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("ai_executions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_table: Mapped[str] = mapped_column(String(50), nullable=False)
    target_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    payload: Mapped[dict] = mapped_column(JSONB, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="pending")
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    clarification_answer: Mapped[str | None] = mapped_column(Text)
