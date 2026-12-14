"""User-recorded verification and discussion data."""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class ArchitectureTestResult(Base):
    __tablename__ = "architecture_test_results"
    __table_args__ = (CheckConstraint("outcome IN ('passed', 'failed')", name="outcome"),)

    revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(), ForeignKey("architecture_revisions.id"), primary_key=True
    )
    test_id: Mapped[uuid.UUID] = mapped_column(Uuid(), primary_key=True)
    recorded_by_id: Mapped[uuid.UUID] = mapped_column(Uuid(), ForeignKey("users.id"))
    outcome: Mapped[str] = mapped_column(String(10))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ChangeComment(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "change_comments"
    __table_args__ = (Index("ix_change_comments_change_id", "change_id", "created_at"),)

    change_id: Mapped[uuid.UUID] = mapped_column(Uuid(), ForeignKey("change_requests.id"))
    author_id: Mapped[uuid.UUID] = mapped_column(Uuid(), ForeignKey("users.id"))
    body: Mapped[str] = mapped_column(Text)
