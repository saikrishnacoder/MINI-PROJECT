"""Record prototype retests after applying approved changes."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0021_prototype_retests"
down_revision = "0020_prototype_issues"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "prototype_retests",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("issue_id", sa.Uuid(), nullable=False),
        sa.Column("architecture_revision_id", sa.Uuid(), nullable=False),
        sa.Column("tested_by_id", sa.Uuid(), nullable=False),
        sa.Column("prototype_revision", sa.Integer(), nullable=False),
        sa.Column("outcome", sa.String(6), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("screen_path", JSONB(), nullable=False),
        sa.Column("model", JSONB(), nullable=False),
        sa.ForeignKeyConstraint(["issue_id"], ["prototype_issues.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["architecture_revision_id"], ["architecture_revisions.id"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["tested_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.CheckConstraint("prototype_revision >= 0", name=op.f("ck_prototype_retests_revision")),
        sa.CheckConstraint(
            "outcome IN ('passed', 'failed')", name=op.f("ck_prototype_retests_outcome")
        ),
    )
    op.create_index("ix_prototype_retests_issue_id", "prototype_retests", ["issue_id"])


def downgrade() -> None:
    op.drop_table("prototype_retests")
