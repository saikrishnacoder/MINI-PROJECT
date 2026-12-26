"""Effort estimates per project scenario."""

import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKeyConstraint,
    Integer,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class BaselineEstimate(Base):
    """The current editable planning assumptions for one immutable baseline."""

    __tablename__ = "baseline_estimates"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "baseline_id"],
            ["baselines.project_id", "baselines.id"],
            ondelete="CASCADE",
        ),
        CheckConstraint("revision >= 1", name="revision"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    baseline_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    inputs: Mapped[dict] = mapped_column(JSONB, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
