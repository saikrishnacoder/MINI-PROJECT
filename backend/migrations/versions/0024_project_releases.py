"""Store signed, append-only project release records."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0024_project_releases"
down_revision = "0023_work_task_reviews"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("released_at", sa.DateTime(timezone=True)))
    op.create_table(
        "project_releases",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("plan_id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("snapshot", JSONB(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["plan_id"], ["work_plans.id"], ondelete="RESTRICT"),
        sa.UniqueConstraint("project_id", "number", name="uq_project_release_number"),
        sa.UniqueConstraint("plan_id", name="uq_project_release_plan"),
        sa.CheckConstraint("number >= 1", name=op.f("ck_project_releases_number")),
    )
    op.execute("""
        CREATE TRIGGER trg_project_releases_append_only
        BEFORE UPDATE OR DELETE ON project_releases
        FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation()
    """)


def downgrade() -> None:
    op.drop_table("project_releases")
    op.drop_column("projects", "released_at")
