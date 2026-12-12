"""Audit findings raised on requirement versions."""

import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class AuditFinding(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A quality problem found by an audit rule or by the AI assistant."""

    __tablename__ = "audit_findings"
    __table_args__ = (
        CheckConstraint(
            "severity IN ('low', 'medium', 'high', 'critical')",
            name="severity",
        ),
        CheckConstraint("source IN ('ai', 'rule')", name="source"),
        CheckConstraint("confidence >= 0 AND confidence <= 1", name="confidence"),
        CheckConstraint("status IN ('open', 'accepted', 'dismissed', 'applied')", name="status"),
        UniqueConstraint(
            "requirement_version_id", "source", "fingerprint", name="uq_audit_finding_fingerprint"
        ),
        Index("ix_audit_findings_requirement_version_id", "requirement_version_id"),
    )

    requirement_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("requirement_versions.id", ondelete="CASCADE"),
        nullable=False,
    )
    type: Mapped[str] = mapped_column(String(50), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    evidence: Mapped[str | None] = mapped_column(Text)
    suggestion: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[float | None] = mapped_column(Numeric(4, 3))
    source: Mapped[str] = mapped_column(String(20), nullable=False, server_default="rule")
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="open")
    fingerprint: Mapped[str | None] = mapped_column(String(64))
    ears_rewrite: Mapped[str | None] = mapped_column(Text)
    execution_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ai_executions.id", ondelete="RESTRICT")
    )
    decision_reason: Mapped[str | None] = mapped_column(Text)
    decided_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    applied_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirement_versions.id", ondelete="RESTRICT")
    )


class AuditEvent(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """An append-only record of a baseline sealing operation."""

    __tablename__ = "audit_events"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "baseline_id"],
            ["baselines.project_id", "baselines.id"],
            name="fk_audit_events_baseline_scope",
            ondelete="RESTRICT",
        ),
        UniqueConstraint("baseline_id", "event_type", name="uq_audit_events_baseline_event_type"),
        Index("ix_audit_events_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True))
    baseline_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True))
    actor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    event_type: Mapped[str] = mapped_column(String(50))
    manifest_hash: Mapped[str] = mapped_column(String(64))
