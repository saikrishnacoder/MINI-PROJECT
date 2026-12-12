"""Keep the trial design available in the private project workspace."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0018_project_trial_design"
down_revision = "0017_baseline_estimates"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("trial_design", postgresql.JSONB(none_as_null=True)))


def downgrade() -> None:
    op.drop_column("projects", "trial_design")
