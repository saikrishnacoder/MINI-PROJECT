"""Store email-bound project invitations."""

import sqlalchemy as sa
from alembic import op

revision = "0026_project_invitations"
down_revision = "0025_prototype_shares"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "project_invitations",
        sa.Column("code_hash", sa.String(64), primary_key=True),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("role IN ('viewer', 'editor', 'approver')", name="invitation_role"),
    )
    op.create_index(
        "ix_project_invitations_project_email", "project_invitations", ["project_id", "email"]
    )


def downgrade() -> None:
    op.drop_index("ix_project_invitations_project_email", table_name="project_invitations")
    op.drop_table("project_invitations")
