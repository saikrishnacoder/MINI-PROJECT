"""Architecture components, interfaces, diagrams and decision records."""

import uuid

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    String,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class ArchitectureRevision(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A reviewed model and typed trace registry pinned to one sealed baseline."""

    __tablename__ = "architecture_revisions"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "baseline_id"],
            ["baselines.project_id", "baselines.id"],
            name="fk_architecture_revision_baseline",
            ondelete="RESTRICT",
        ),
        UniqueConstraint(
            "project_id", "baseline_id", "number", name="uq_architecture_baseline_revision"
        ),
        UniqueConstraint("project_id", "baseline_id", "id", name="uq_architecture_revision_scope"),
        CheckConstraint("number >= 1", name="positive_revision_number"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    baseline_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    number: Mapped[int] = mapped_column(Integer, nullable=False)
    model: Mapped[dict] = mapped_column(JSONB, nullable=False)
    hash: Mapped[str] = mapped_column(String(64), nullable=False)
    reviewed_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
