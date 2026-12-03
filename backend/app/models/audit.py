"""Audit findings raised on requirement versions."""

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, Numeric, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin

AUDIT_SEVERITIES = ("low", "medium", "high", "critical")
AUDIT_SOURCES = ("ai", "rule")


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
