"""Store revocable prototype snapshots and identify guest feedback."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0025_prototype_shares"
down_revision = "0024_project_releases"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "prototype_shares",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("architecture_revision_id", sa.Uuid(), nullable=False),
        sa.Column("prototype_revision", sa.Integer(), nullable=False),
        sa.Column("model", JSONB(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.ForeignKeyConstraint(
            ["architecture_revision_id"], ["architecture_revisions.id"], ondelete="RESTRICT"
        ),
        sa.CheckConstraint(
            "prototype_revision >= 1", name=op.f("ck_prototype_shares_saved_revision")
        ),
    )
    op.create_index(
        "ix_prototype_shares_architecture_revision_id",
        "prototype_shares",
        ["architecture_revision_id"],
    )
    op.create_index(
        "uq_prototype_shares_active_architecture",
        "prototype_shares",
        ["architecture_revision_id"],
        unique=True,
        postgresql_where=sa.text("revoked_at IS NULL"),
    )
    op.add_column("prototype_issues", sa.Column("share_id", sa.Uuid()))
    op.create_foreign_key(
        op.f("fk_prototype_issues_share_id_prototype_shares"),
        "prototype_issues",
        "prototype_shares",
        ["share_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index("ix_prototype_issues_share_id", "prototype_issues", ["share_id"])
    op.alter_column("prototype_issues", "reported_by_id", nullable=True)
    op.create_check_constraint(
        op.f("ck_prototype_issues_one_report_source"),
        "prototype_issues",
        "(reported_by_id IS NULL) <> (share_id IS NULL)",
    )


def downgrade() -> None:
    if op.get_bind().scalar(
        sa.text("SELECT EXISTS (SELECT 1 FROM prototype_issues WHERE share_id IS NOT NULL)")
    ):
        raise RuntimeError("Cannot downgrade while guest feedback references prototype shares.")
    op.drop_constraint(op.f("ck_prototype_issues_one_report_source"), "prototype_issues")
    op.alter_column("prototype_issues", "reported_by_id", nullable=False)
    op.drop_index("ix_prototype_issues_share_id", table_name="prototype_issues")
    op.drop_column("prototype_issues", "share_id")
    op.drop_table("prototype_shares")
