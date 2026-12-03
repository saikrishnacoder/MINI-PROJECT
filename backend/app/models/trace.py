"""Test cases and trace links between model entities."""

import uuid

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin

TEST_CASE_TYPES = ("unit", "integration", "acceptance", "other")
TEST_CASE_STATUSES = ("draft", "active", "passing", "failing", "retired")
TRACE_RELATIONS = (
    "implements",
    "verifies",
    "derives",
    "depends_on",
    "refines",
    "conflicts_with",
)
TRACE_PROVENANCES = ("human", "ai", "rule", "imported")
TRACE_STATUSES = ("confirmed", "suggested", "suspect")


class TestCase(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A check that proves a requirement."""

    __tablename__ = "test_cases"
    __table_args__ = (
        UniqueConstraint("project_id", "key", name="uq_test_cases_project_id_key"),
        CheckConstraint(
            "type IN ('unit', 'integration', 'acceptance', 'other')",
            name="type",
        ),
        CheckConstraint(
            "status IN ('draft', 'active', 'passing', 'failing', 'retired')",
            name="status",
        ),
        Index("ix_test_cases_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    key: Mapped[str] = mapped_column(String(20), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    criterion: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="draft")


class TraceLink(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A typed, directed link between any two model entities.

    ``source_id`` and ``target_id`` are deliberately polymorphic: the pair is
    interpreted together with ``source_type``/``target_type``.
    """

    __tablename__ = "trace_links"
    __table_args__ = (
        CheckConstraint(
            "relation IN ('implements', 'verifies', 'derives', 'depends_on',"
            " 'refines', 'conflicts_with')",
            name="relation",
        ),
        CheckConstraint(
            "provenance IN ('human', 'ai', 'rule', 'imported')",
            name="provenance",
        ),
        CheckConstraint(
            "status IN ('confirmed', 'suggested', 'suspect')",
            name="status",
        ),
        CheckConstraint("confidence >= 0 AND confidence <= 1", name="confidence"),
        Index("ix_trace_links_source", "source_type", "source_id"),
        Index("ix_trace_links_target", "target_type", "target_id"),
    )

    source_type: Mapped[str] = mapped_column(String(50), nullable=False)
    source_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    target_type: Mapped[str] = mapped_column(String(50), nullable=False)
    target_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    relation: Mapped[str] = mapped_column(String(30), nullable=False)
    provenance: Mapped[str] = mapped_column(String(20), nullable=False, server_default="human")
    confidence: Mapped[float | None] = mapped_column(Numeric(4, 3))
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="confirmed")
