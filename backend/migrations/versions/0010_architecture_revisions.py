"""Store immutable architecture and trace revisions pinned to a sealed baseline."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0010_architecture_revisions"
down_revision = "0009_requirement_invariants"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_unique_constraint("uq_baselines_project_id_id", "baselines", ["project_id", "id"])
    op.create_table(
        "architecture_revisions",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("baseline_id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("model", postgresql.JSONB(), nullable=False),
        sa.Column("hash", sa.String(64), nullable=False),
        sa.Column("reviewed_by_id", sa.Uuid(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(
            ["project_id", "baseline_id"], ["baselines.project_id", "baselines.id"],
            name="fk_architecture_revision_baseline", ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(["reviewed_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.UniqueConstraint("project_id", "baseline_id", "number", name="uq_architecture_baseline_revision"),
        sa.CheckConstraint("number >= 1", name="positive_revision_number"),
    )
    op.execute("""
        CREATE TRIGGER trg_architecture_revisions_append_only
        BEFORE UPDATE OR DELETE ON architecture_revisions
        FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation()
    """)
    op.execute("""
        CREATE OR REPLACE FUNCTION check_architecture_revision_scope() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM baselines WHERE id = NEW.baseline_id
                AND project_id = NEW.project_id AND manifest IS NOT NULL
                AND sealed_by_id IS NOT NULL
            ) OR jsonb_typeof(NEW.model->'nodes') IS DISTINCT FROM 'array'
              OR jsonb_typeof(NEW.model->'tests') IS DISTINCT FROM 'array'
              OR jsonb_array_length(NEW.model->'nodes') = 0
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements((NEW.model->'nodes') || (NEW.model->'tests')) AS artifact
                LEFT JOIN LATERAL jsonb_array_elements_text(
                    CASE WHEN jsonb_typeof(artifact->'requirement_version_ids') = 'array'
                         THEN artifact->'requirement_version_ids' ELSE '[]'::jsonb END
                ) AS target(version_id) ON TRUE
                WHERE NOT EXISTS (
                    SELECT 1 FROM baseline_requirements AS member
                    WHERE member.baseline_id = NEW.baseline_id
                    AND member.requirement_version_id = target.version_id::uuid
                )
            ) THEN
                RAISE EXCEPTION 'Architecture revision must reference sealed baseline scope'
                    USING ERRCODE = 'restrict_violation';
            END IF;
            RETURN NEW;
        END;
        $$;
    """)
    op.execute("""
        CREATE TRIGGER trg_architecture_revision_scope
        BEFORE INSERT ON architecture_revisions
        FOR EACH ROW EXECUTE FUNCTION check_architecture_revision_scope()
    """)


def downgrade() -> None:
    op.drop_table("architecture_revisions")
    op.execute("DROP FUNCTION check_architecture_revision_scope()")
    op.drop_constraint("uq_baselines_project_id_id", "baselines", type_="unique")
