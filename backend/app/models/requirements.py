"""Requirements, their immutable versions and acceptance criteria."""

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
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin

REQUIREMENT_TYPES = ("functional", "non_functional", "constraint")
REQUIREMENT_PRIORITIES = ("low", "medium", "high", "critical")
REQUIREMENT_STATUSES = ("draft", "in_review", "approved", "rejected", "superseded")
PROVENANCES = (
    "human",
    "ai",
    "imported",
    "explicit",
    "derived",
    "assumption",
    "recommendation",
    "open_question",
)
VALIDATION_STATUSES = ("unvalidated", "confirmed", "rejected")


class Requirement(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """The stable identity of a requirement; wording lives in its versions."""

    __tablename__ = "requirements"
    __table_args__ = (
        UniqueConstraint("project_id", "key", name="uq_requirements_project_id_key"),
        CheckConstraint(
            "type IN ('functional', 'non_functional', 'constraint')",
            name="type",
        ),
        CheckConstraint(
            "priority IN ('low', 'medium', 'high', 'critical')",
            name="priority",
        ),
        CheckConstraint(
            "current_status IN ('draft', 'in_review', 'approved', 'rejected', 'superseded')",
            name="current_status",
        ),
        Index("ix_requirements_project_id", "project_id"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    key: Mapped[str] = mapped_column(String(20), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    priority: Mapped[str] = mapped_column(String(20), nullable=False, server_default="medium")
    current_status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="draft")


class RequirementVersion(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """One immutable wording of a requirement. Append-only at the database."""

    __tablename__ = "requirement_versions"
    __table_args__ = (
        UniqueConstraint(
            "requirement_id", "version_number", name="uq_requirement_versions_requirement_id"
        ),
        CheckConstraint(
            "provenance IN ('human', 'ai', 'imported', 'explicit', 'derived', "
            "'assumption', 'recommendation', 'open_question')",
            name="provenance",
        ),
        CheckConstraint(
            "validation_status IN ('unvalidated', 'confirmed', 'rejected')",
            name="validation_status",
        ),
        CheckConstraint(
            "quality_score IS NULL OR quality_score BETWEEN 0 AND 100",
            name="quality_score_range",
        ),
        Index("ix_requirement_versions_requirement_id", "requirement_id"),
    )

    requirement_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("requirements.id", ondelete="RESTRICT"),
        nullable=False,
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str | None] = mapped_column(String(200))
    provenance: Mapped[str] = mapped_column(String(20), nullable=False, server_default="human")
    quality_score: Mapped[int | None] = mapped_column(Integer)
    validation_status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="unvalidated"
    )
    created_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )
    rationale: Mapped[str | None] = mapped_column(Text)
    acceptance_criterion: Mapped[str | None] = mapped_column(Text)
    reviewed_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(
            "requirement_versions.id", name="fk_req_versions_reviewed_version", ondelete="RESTRICT"
        ),
    )
    review_note: Mapped[str | None] = mapped_column(Text)


class AcceptanceCriterion(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A pass/fail statement attached to one requirement version."""

    __tablename__ = "acceptance_criteria"
    __table_args__ = (
        Index("ix_acceptance_criteria_requirement_version_id", "requirement_version_id"),
    )

    requirement_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("requirement_versions.id", ondelete="CASCADE"),
        nullable=False,
    )
    criterion: Mapped[str] = mapped_column(Text, nullable=False)
