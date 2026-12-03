"""Effort estimates per project scenario."""

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, Numeric, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class EstimateScenario(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A three-point estimate (low, expected, high) with its assumptions."""

    __tablename__ = "estimate_scenarios"
    __table_args__ = (
        CheckConstraint("low >= 0", name="low"),
        CheckConstraint("expected >= low AND expected <= high", name="range"),
        CheckConstraint("confidence >= 0 AND confidence <= 1", name="confidence"),
        Index("ix_estimate_scenarios_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    low: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    expected: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    high: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    assumptions: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[float | None] = mapped_column(Numeric(4, 3))
