"""Architecture components, interfaces, diagrams and decision records."""

import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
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

COMPONENT_TYPES = ("service", "module", "datastore", "ui", "external_system")
DIAGRAM_TYPES = ("context", "container", "sequence", "er", "other")
ADR_STATUSES = ("proposed", "accepted", "rejected", "superseded", "deprecated")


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


class ArchitectureComponent(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A building block of the system the requirements describe."""

    __tablename__ = "architecture_components"
    __table_args__ = (
        UniqueConstraint("project_id", "key", name="uq_architecture_components_project_id_key"),
        CheckConstraint(
            "type IN ('service', 'module', 'datastore', 'ui', 'external_system')",
            name="type",
        ),
        Index("ix_architecture_components_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    key: Mapped[str] = mapped_column(String(20), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    responsibility: Mapped[str | None] = mapped_column(Text)
    technology: Mapped[str | None] = mapped_column(String(200))
    explanation: Mapped[str | None] = mapped_column(Text)


class Interface(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A directed connection between two architecture components."""

    __tablename__ = "interfaces"
    __table_args__ = (
        Index("ix_interfaces_source_id", "source_id"),
        Index("ix_interfaces_target_id", "target_id"),
    )

    source_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("architecture_components.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("architecture_components.id", ondelete="CASCADE"),
        nullable=False,
    )
    protocol: Mapped[str] = mapped_column(String(50), nullable=False)
    data: Mapped[str | None] = mapped_column(Text)


class Diagram(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A Mermaid diagram projected from the model."""

    __tablename__ = "diagrams"
    __table_args__ = (
        CheckConstraint(
            "type IN ('context', 'container', 'sequence', 'er', 'other')",
            name="type",
        ),
    )

    type: Mapped[str] = mapped_column(String(20), nullable=False)
    mermaid_source: Mapped[str] = mapped_column(Text, nullable=False)
    generated_from_model: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="false"
    )
    model_version: Mapped[str | None] = mapped_column(String(50))


class ADR(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """An architecture decision record."""

    __tablename__ = "adrs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('proposed', 'accepted', 'rejected', 'superseded', 'deprecated')",
            name="status",
        ),
    )

    decision: Mapped[str] = mapped_column(Text, nullable=False)
    alternatives: Mapped[str | None] = mapped_column(Text)
    rationale: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="proposed")
