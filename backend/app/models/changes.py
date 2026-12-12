"""Risks, change requests and their impacts."""

import uuid

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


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
            "status IN ('open', 'analysing', 'draft', 'analyzed', 'approved', "
            "'applied', 'rejected', 'withdrawn')",
            name="status",
        ),
        Index("ix_change_requests_project_id", "project_id"),
        Index("ix_change_requests_source_baseline_id", "source_baseline_id"),
        UniqueConstraint("project_id", "number", name="uq_change_number"),
        ForeignKeyConstraint(
            ["project_id", "source_baseline_id", "architecture_revision_id"],
            [
                "architecture_revisions.project_id",
                "architecture_revisions.baseline_id",
                "architecture_revisions.id",
            ],
            name="fk_change_architecture_scope",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["project_id", "result_baseline_id"],
            ["baselines.project_id", "baselines.id"],
            name="fk_change_result_scope",
            ondelete="RESTRICT",
        ),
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
    number: Mapped[int | None] = mapped_column(Integer)
    revision: Mapped[int | None] = mapped_column(Integer)
    architecture_revision_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    result_baseline_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    proposal: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    prototype_issue_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("prototype_issues.id", ondelete="RESTRICT"), unique=True
    )
    requested_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )


class ChangeImpactRun(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Frozen proposal and graph analysis for a single change revision."""

    __tablename__ = "change_impact_runs"
    __table_args__ = (
        UniqueConstraint("change_request_id", "revision", name="uq_impact_change_revision"),
    )

    change_request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("change_requests.id", ondelete="RESTRICT"), nullable=False
    )
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    hash: Mapped[str] = mapped_column(String(64), nullable=False)
    snapshot: Mapped[dict] = mapped_column(JSONB, nullable=False)


class ChangeDecision(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A human decision on an exact impact run and the proposal it contains."""

    __tablename__ = "change_decisions"
    __table_args__ = (
        CheckConstraint("decision IN ('approved', 'rejected')", name="decision"),
        CheckConstraint("role IN ('approver', 'owner')", name="reviewer_role"),
    )

    impact_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("change_impact_runs.id", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
    )
    reviewer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    decision: Mapped[str] = mapped_column(String(20), nullable=False)
    note: Mapped[str | None] = mapped_column(Text)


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
