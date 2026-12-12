"""Capture prototype issues and link them to change requests."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0020_prototype_issues"
down_revision = "0019_project_prototypes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "prototype_issues",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("architecture_revision_id", sa.Uuid(), nullable=False),
        sa.Column("prototype_revision", sa.Integer(), nullable=False),
        sa.Column("screen_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("model", JSONB(), nullable=False),
        sa.Column("reported_by_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["architecture_revision_id"], ["architecture_revisions.id"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["reported_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.CheckConstraint("prototype_revision >= 0", name=op.f("ck_prototype_issues_revision")),
    )
    op.create_index(
        "ix_prototype_issues_architecture_revision_id",
        "prototype_issues",
        ["architecture_revision_id"],
    )
    op.add_column("change_requests", sa.Column("prototype_issue_id", sa.Uuid()))
    op.create_foreign_key(
        op.f("fk_change_requests_prototype_issue_id_prototype_issues"),
        "change_requests",
        "prototype_issues",
        ["prototype_issue_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_unique_constraint(
        op.f("uq_change_requests_prototype_issue_id"), "change_requests", ["prototype_issue_id"]
    )


def downgrade() -> None:
    op.drop_column("change_requests", "prototype_issue_id")
    op.drop_table("prototype_issues")
