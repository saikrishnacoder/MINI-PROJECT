"""Record requirement reviews, clarification answers and sealed baseline manifests.

Revision ID: 0008_first_baseline
Revises: d6df8bffa808
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0008_first_baseline"
down_revision = "d6df8bffa808"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("requirement_versions", sa.Column("acceptance_criterion", sa.Text()))
    op.add_column("requirement_versions", sa.Column("reviewed_version_id", sa.Uuid()))
    op.add_column("requirement_versions", sa.Column("review_note", sa.Text()))
    op.create_foreign_key(
        "fk_req_versions_reviewed_version",
        "requirement_versions", "requirement_versions", ["reviewed_version_id"], ["id"],
        ondelete="RESTRICT",
    )
    op.add_column("ai_suggestions", sa.Column("clarification_answer", sa.Text()))
    op.add_column("baselines", sa.Column("manifest", postgresql.JSONB(none_as_null=True)))
    op.add_column("baselines", sa.Column("sealed_by_id", sa.Uuid()))
    op.create_foreign_key(
        "fk_baselines_sealed_by_id_users",
        "baselines", "users", ["sealed_by_id"], ["id"], ondelete="RESTRICT",
    )
    op.execute("""
        CREATE FUNCTION check_sealed_baseline_membership() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM baselines b
                WHERE b.id = NEW.baseline_id AND b.manifest IS NOT NULL
                AND NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(b.manifest->'requirements') AS member
                    WHERE member->>'version_id' = NEW.requirement_version_id::text
                )
            ) THEN
                RAISE EXCEPTION 'Version is outside the sealed baseline manifest'
                    USING ERRCODE = 'restrict_violation';
            END IF;
            RETURN NEW;
        END;
        $$;
    """)
    op.execute("""
        CREATE TRIGGER trg_baseline_requirements_manifest
        BEFORE INSERT ON baseline_requirements
        FOR EACH ROW EXECUTE FUNCTION check_sealed_baseline_membership();
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER trg_baseline_requirements_manifest ON baseline_requirements")
    op.execute("DROP FUNCTION check_sealed_baseline_membership()")
    op.drop_constraint("fk_baselines_sealed_by_id_users", "baselines", type_="foreignkey")
    op.drop_column("baselines", "sealed_by_id")
    op.drop_column("baselines", "manifest")
    op.drop_column("ai_suggestions", "clarification_answer")
    op.drop_constraint(
        "fk_req_versions_reviewed_version",
        "requirement_versions", type_="foreignkey",
    )
    op.drop_column("requirement_versions", "review_note")
    op.drop_column("requirement_versions", "reviewed_version_id")
    op.drop_column("requirement_versions", "acceptance_criterion")
