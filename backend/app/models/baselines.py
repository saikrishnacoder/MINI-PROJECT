"""Baselines, the versions they freeze, and stakeholder approvals."""

import uuid

from sqlalchemy import (
    CheckConstraint,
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


class Baseline(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """An immutable snapshot of agreed requirement versions."""

    __tablename__ = "baselines"
    __table_args__ = (
        UniqueConstraint("project_id", "version", name="uq_baselines_project_id_version"),
        UniqueConstraint("project_id", "id", name="uq_baselines_project_id_id"),
        Index("ix_baselines_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="RESTRICT"),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    hash: Mapped[str] = mapped_column(String(64), nullable=False)
    manifest: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    sealed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )


class BaselineRequirement(Base):
    """Join table: which requirement versions a baseline freezes. Append-only."""

    __tablename__ = "baseline_requirements"
    __table_args__ = (
        Index("ix_baseline_requirements_requirement_version_id", "requirement_version_id"),
    )

    baseline_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("baselines.id", ondelete="RESTRICT"),
        primary_key=True,
    )
    requirement_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("requirement_versions.id", ondelete="RESTRICT"),
        primary_key=True,
    )


class BaselineFeedback(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "baseline_feedback"
    __table_args__ = (
        Index("ix_baseline_feedback_project_version", "project_id", "candidate_version"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE")
    )
    reviewer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    candidate_version: Mapped[int]
    candidate_hash: Mapped[str] = mapped_column(String(64))
    comment: Mapped[str] = mapped_column(Text)


class Approval(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A stakeholder's decision on a baseline, with the time it was taken."""

    __tablename__ = "approvals"
    __table_args__ = (
        UniqueConstraint(
            "baseline_id", "stakeholder_id", name="uq_approvals_baseline_id_stakeholder_id"
        ),
        UniqueConstraint("baseline_id", "approver_id", name="uq_approvals_baseline_id_approver_id"),
        CheckConstraint("num_nonnulls(stakeholder_id, approver_id) = 1", name="signer"),
        CheckConstraint(
            "decision IN ('approved', 'rejected', 'abstained')",
            name="decision",
        ),
        Index("ix_approvals_baseline_id", "baseline_id"),
        Index("ix_approvals_stakeholder_id", "stakeholder_id"),
    )

    baseline_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("baselines.id", ondelete="CASCADE"),
        nullable=False,
    )
    stakeholder_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("stakeholders.id", ondelete="CASCADE"),
    )
    approver_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    decision: Mapped[str] = mapped_column(String(20), nullable=False)
    comment: Mapped[str | None] = mapped_column(Text)
