"""Persist work plans and assignable tasks with pinned coverage."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0022_work_plan"
down_revision = "0021_prototype_retests"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "work_plans",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("architecture_revision_id", sa.Uuid(), nullable=False),
        sa.Column("prototype_revision", sa.Integer(), nullable=False),
        sa.Column("snapshot", JSONB(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["architecture_revision_id"], ["architecture_revisions.id"], ondelete="RESTRICT"
        ),
        sa.UniqueConstraint(
            "architecture_revision_id", "prototype_revision", name="uq_work_plan_source"
        ),
        sa.CheckConstraint(
            "prototype_revision >= 0", name=op.f("ck_work_plans_prototype_revision")
        ),
    )
    op.create_index("ix_work_plans_project_id", "work_plans", ["project_id"])
    op.create_table(
        "work_tasks",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("plan_id", sa.Uuid(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(180), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("assignee_id", sa.Uuid()),
        sa.Column("coverage", JSONB(), nullable=False),
        sa.ForeignKeyConstraint(["plan_id"], ["work_plans.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assignee_id"], ["users.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("plan_id", "position", name="uq_work_task_position"),
        sa.CheckConstraint(
            "status IN ('todo', 'in_progress', 'done')", name=op.f("ck_work_tasks_status")
        ),
    )


def downgrade() -> None:
    op.drop_table("work_tasks")
    op.drop_table("work_plans")
