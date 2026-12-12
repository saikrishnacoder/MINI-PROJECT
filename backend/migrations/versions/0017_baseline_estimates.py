"""Store planning assumptions separately from immutable baselines."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0017_baseline_estimates"
down_revision = "0016_account_maps"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "baseline_estimates",
        sa.Column("project_id", sa.Uuid(), primary_key=True),
        sa.Column("baseline_id", sa.Uuid(), primary_key=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("inputs", postgresql.JSONB(), nullable=False),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["project_id", "baseline_id"],
            ["baselines.project_id", "baselines.id"],
            name=op.f("fk_baseline_estimates_project_id_baselines"),
            ondelete="CASCADE",
        ),
        sa.CheckConstraint("revision >= 1", name=op.f("ck_baseline_estimates_revision")),
    )


def downgrade() -> None:
    op.drop_table("baseline_estimates")
