"""Store editable prototypes for reviewed architecture revisions."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0019_project_prototypes"
down_revision = "0018_project_trial_design"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "project_prototypes",
        sa.Column("architecture_revision_id", sa.Uuid(), primary_key=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("model", postgresql.JSONB(), nullable=False),
        sa.ForeignKeyConstraint(
            ["architecture_revision_id"],
            ["architecture_revisions.id"],
            name=op.f("fk_project_prototypes_architecture_revision_id_architecture_revisions"),
            ondelete="CASCADE",
        ),
        sa.CheckConstraint("revision >= 1", name=op.f("ck_project_prototypes_revision")),
    )


def downgrade() -> None:
    op.drop_table("project_prototypes")
