"""A project prototype pinned to a reviewed architecture revision."""

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class ProjectPrototype(Base):
    __tablename__ = "project_prototypes"
    __table_args__ = (CheckConstraint("revision >= 1", name="revision"),)

    architecture_revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("architecture_revisions.id", ondelete="CASCADE"),
        primary_key=True,
    )
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    model: Mapped[dict] = mapped_column(JSONB, nullable=False)


class PrototypeIssue(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A finding captured with the exact prototype the reporter tested."""

    __tablename__ = "prototype_issues"
    __table_args__ = (
        CheckConstraint("prototype_revision >= 0", name="revision"),
        Index("ix_prototype_issues_architecture_revision_id", "architecture_revision_id"),
    )

    architecture_revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_revisions.id", ondelete="RESTRICT")
    )
    prototype_revision: Mapped[int] = mapped_column(Integer, nullable=False)
    screen_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    model: Mapped[dict] = mapped_column(JSONB, nullable=False)
    reported_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )


class PrototypeRetest(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Evidence from playing a saved prototype after applying a change."""

    __tablename__ = "prototype_retests"
    __table_args__ = (
        CheckConstraint("prototype_revision >= 0", name="revision"),
        CheckConstraint("outcome IN ('passed', 'failed')", name="outcome"),
        Index("ix_prototype_retests_issue_id", "issue_id"),
    )

    issue_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("prototype_issues.id", ondelete="RESTRICT")
    )
    architecture_revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_revisions.id", ondelete="RESTRICT")
    )
    tested_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT")
    )
    prototype_revision: Mapped[int] = mapped_column(Integer, nullable=False)
    outcome: Mapped[str] = mapped_column(String(6), nullable=False)
    note: Mapped[str | None] = mapped_column(Text)
    screen_path: Mapped[list] = mapped_column(JSONB, nullable=False)
    model: Mapped[dict] = mapped_column(JSONB, nullable=False)
