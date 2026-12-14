"""Record discussions and verification results beside their governed artifacts."""

import sqlalchemy as sa
from alembic import op

revision = "0029_workflow_records"
down_revision = "0028_developer_role"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "architecture_test_results",
        sa.Column(
            "revision_id", sa.Uuid(), sa.ForeignKey("architecture_revisions.id"), primary_key=True
        ),
        sa.Column("test_id", sa.Uuid(), primary_key=True),
        sa.Column("recorded_by_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("outcome", sa.String(10), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("outcome IN ('passed', 'failed')", name="outcome"),
    )
    op.create_table(
        "change_comments",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("change_id", sa.Uuid(), sa.ForeignKey("change_requests.id"), nullable=False),
        sa.Column("author_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_change_comments_change_id", "change_comments", ["change_id", "created_at"])


def downgrade() -> None:
    op.drop_table("change_comments")
    op.drop_table("architecture_test_results")
