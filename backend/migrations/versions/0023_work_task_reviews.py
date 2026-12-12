"""Review completed work before counting it toward release readiness."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0023_work_task_reviews"
down_revision = "0022_work_plan"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "work_task_reviews",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("task_id", sa.Uuid(), nullable=False),
        sa.Column("submitted_revision", sa.Integer(), nullable=False),
        sa.Column("submitted_by_id", sa.Uuid()),
        sa.Column("evidence", sa.Text()),
        sa.Column("decision", sa.String(20)),
        sa.Column("reviewer_id", sa.Uuid()),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column("review_note", sa.Text()),
        sa.Column("checked_version_ids", JSONB(), nullable=False),
        sa.Column("verified_result", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["work_tasks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["submitted_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["reviewer_id"], ["users.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("task_id", "submitted_revision", name="uq_work_task_review_revision"),
        sa.CheckConstraint(
            "decision IN ('approved', 'changes_requested')",
            name=op.f("ck_work_task_reviews_decision"),
        ),
    )
    op.drop_constraint(op.f("ck_work_tasks_status"), "work_tasks", type_="check")
    op.execute(
        "UPDATE work_tasks SET status = 'submitted', revision = revision + 1 WHERE status = 'done'"
    )
    op.execute(
        "INSERT INTO work_task_reviews "
        "(task_id, submitted_revision, checked_version_ids, verified_result) "
        "SELECT id, revision, '[]'::jsonb, false FROM work_tasks WHERE status = 'submitted'"
    )
    op.create_check_constraint(
        op.f("ck_work_tasks_status"),
        "work_tasks",
        "status IN ('todo', 'in_progress', 'submitted', 'changes_requested', 'approved')",
    )


def downgrade() -> None:
    op.drop_constraint(op.f("ck_work_tasks_status"), "work_tasks", type_="check")
    op.execute("UPDATE work_tasks SET status = 'done' WHERE status IN ('submitted', 'approved')")
    op.execute("UPDATE work_tasks SET status = 'in_progress' WHERE status = 'changes_requested'")
    op.create_check_constraint(
        op.f("ck_work_tasks_status"), "work_tasks", "status IN ('todo', 'in_progress', 'done')"
    )
    op.drop_table("work_task_reviews")
