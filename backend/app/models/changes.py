"""Risks, change requests and their impacts."""

import uuid

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin

RISK_STATUSES = ("open", "mitigated", "accepted", "closed")
CHANGE_REQUEST_STATUSES = ("open", "analysing", "approved", "rejected", "withdrawn")
IMPACT_SOURCES = ("graph", "ai")


class Risk(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A project risk scored on probability and impact."""

    __tablename__ = "risks"
    __table_args__ = (
        CheckConstraint("probability BETWEEN 1 AND 5", name="probability"),
        CheckConstraint("impact BETWEEN 1 AND 5", name="impact"),
        CheckConstraint(
            "status IN ('open', 'mitigated', 'accepted', 'closed')",
            name="status",
        ),
        Index("ix_risks_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    probability: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    impact: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    mitigation: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="open")


class ChangeRequest(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A proposed change against a frozen baseline."""

    __tablename__ = "change_requests"
    __table_args__ = (
        CheckConstraint(
            "status IN ('open', 'analysing', 'approved', 'rejected', 'withdrawn')",
            name="status",
        ),
        Index("ix_change_requests_project_id", "project_id"),
        Index("ix_change_requests_source_baseline_id", "source_baseline_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    source_baseline_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("baselines.id", ondelete="RESTRICT"),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="open")
    decision: Mapped[str | None] = mapped_column(String(50))


class ChangeImpact(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """One affected entity found by walking the trace graph or suggested by AI."""

    __tablename__ = "change_impacts"
    __table_args__ = (
        CheckConstraint("source IN ('graph', 'ai')", name="source"),
        Index("ix_change_impacts_change_request_id", "change_request_id"),
        Index("ix_change_impacts_entity", "entity_type", "entity_id"),
    )

    change_request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("change_requests.id", ondelete="CASCADE"),
        nullable=False,
    )
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    explanation: Mapped[str | None] = mapped_column(Text)
    source: Mapped[str] = mapped_column(String(20), nullable=False, server_default="graph")
