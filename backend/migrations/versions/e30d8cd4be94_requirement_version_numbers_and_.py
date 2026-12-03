"""requirement version numbers, quality score and validation status

Revision ID: e30d8cd4be94
Revises: 0004_project_members
Create Date: 2026-12-03 11:52:24.637374

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e30d8cd4be94"
down_revision: str | None = "0004_project_members"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Number existing versions per requirement, then add review fields."""
    op.add_column(
        "requirement_versions",
        sa.Column("version_number", sa.Integer(), nullable=True),
    )
    # Existing rows were never numbered; number them in creation order per requirement.
    # The append-only trigger rejects UPDATE, so it is paused for this one backfill.
    op.execute("ALTER TABLE requirement_versions DISABLE TRIGGER USER")
    op.execute(
        """
        UPDATE requirement_versions AS rv
        SET version_number = numbered.position
        FROM (
            SELECT id,
                   row_number() OVER (
                       PARTITION BY requirement_id ORDER BY created_at, id
                   ) AS position
            FROM requirement_versions
        ) AS numbered
        WHERE rv.id = numbered.id
        """
    )
    op.execute("ALTER TABLE requirement_versions ENABLE TRIGGER USER")
    op.alter_column(
        "requirement_versions",
        "version_number",
        existing_type=sa.Integer(),
        nullable=False,
    )
    op.add_column("requirement_versions", sa.Column("quality_score", sa.Integer(), nullable=True))
    op.add_column(
        "requirement_versions",
        sa.Column(
            "validation_status",
            sa.String(length=20),
            server_default="unvalidated",
            nullable=False,
        ),
    )
    op.create_unique_constraint(
        "uq_requirement_versions_requirement_id",
        "requirement_versions",
        ["requirement_id", "version_number"],
    )
    op.create_check_constraint(
        "ck_requirement_versions_validation_status",
        "requirement_versions",
        "validation_status IN ('unvalidated', 'confirmed', 'rejected')",
    )
    op.create_check_constraint(
        "ck_requirement_versions_quality_score_range",
        "requirement_versions",
        "quality_score IS NULL OR quality_score BETWEEN 0 AND 100",
    )
    # A row inserted without an explicit number (raw SQL, migrations, tests)
    # still gets the next number for its requirement.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION requirement_versions_next_number() RETURNS trigger AS $$
        BEGIN
            IF NEW.version_number IS NULL THEN
                SELECT COALESCE(MAX(version_number), 0) + 1
                INTO NEW.version_number
                FROM requirement_versions
                WHERE requirement_id = NEW.requirement_id;
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_requirement_versions_number
        BEFORE INSERT ON requirement_versions
        FOR EACH ROW EXECUTE FUNCTION requirement_versions_next_number()
        """
    )


def downgrade() -> None:
    """Drop the review fields and the per-requirement version numbering."""
    op.execute("DROP TRIGGER IF EXISTS trg_requirement_versions_number ON requirement_versions")
    op.execute("DROP FUNCTION IF EXISTS requirement_versions_next_number()")
    op.drop_constraint(
        "ck_requirement_versions_quality_score_range",
        "requirement_versions",
        type_="check",
    )
    op.drop_constraint(
        "ck_requirement_versions_validation_status",
        "requirement_versions",
        type_="check",
    )
    op.drop_constraint(
        "uq_requirement_versions_requirement_id",
        "requirement_versions",
        type_="unique",
    )
    op.drop_column("requirement_versions", "validation_status")
    op.drop_column("requirement_versions", "quality_score")
    op.drop_column("requirement_versions", "version_number")
