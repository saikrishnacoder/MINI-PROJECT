"""Store shared rolling guest quotas in Postgres."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0030_trial_quotas"
down_revision = "0029_workflow_records"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "trial_quotas",
        sa.Column("peer_key", sa.String(64), primary_key=True),
        sa.Column(
            "admissions",
            postgresql.ARRAY(sa.Float(precision=53)),
            nullable=False,
            server_default=sa.text("'{}'::double precision[]"),
        ),
        sa.Column("last_admission", sa.Float(precision=53), nullable=False, server_default="0"),
    )
    op.create_index("ix_trial_quotas_last_admission", "trial_quotas", ["last_admission"])
    op.execute("ALTER TABLE trial_quotas ENABLE ROW LEVEL SECURITY")
    op.execute("REVOKE ALL ON TABLE trial_quotas FROM PUBLIC")


def downgrade() -> None:
    op.drop_table("trial_quotas")
