"""Preserve review comments against returned baseline candidates."""

import sqlalchemy as sa
from alembic import op

revision = "0027_baseline_feedback"
down_revision = "0026_project_invitations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "baseline_feedback",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "reviewer_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
        ),
        sa.Column("candidate_version", sa.Integer(), nullable=False),
        sa.Column("candidate_hash", sa.String(64), nullable=False),
        sa.Column("comment", sa.Text(), nullable=False),
    )
    op.create_index(
        "ix_baseline_feedback_project_version",
        "baseline_feedback",
        ["project_id", "candidate_version"],
    )


def downgrade() -> None:
    op.drop_table("baseline_feedback")
