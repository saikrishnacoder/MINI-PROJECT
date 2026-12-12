"""Store grounded AI findings and human decisions on exact requirement versions."""

import sqlalchemy as sa
from alembic import op

revision = "0012_audit_findings"
down_revision = "0011_governed_changes"
branch_labels = None
depends_on = None

LINKS = (
    ("execution_id", "ai_executions"),
    ("decided_by_id", "users"),
    ("applied_version_id", "requirement_versions"),
)


def upgrade() -> None:
    op.add_column(
        "audit_findings",
        sa.Column("status", sa.String(20), nullable=False, server_default="open"),
    )
    op.add_column("audit_findings", sa.Column("fingerprint", sa.String(64)))
    op.add_column("audit_findings", sa.Column("ears_rewrite", sa.Text()))
    op.add_column("audit_findings", sa.Column("decision_reason", sa.Text()))
    op.add_column("audit_findings", sa.Column("decided_at", sa.DateTime(timezone=True)))
    for column, target in LINKS:
        op.add_column("audit_findings", sa.Column(column, sa.Uuid()))
        op.create_foreign_key(
            f"fk_audit_findings_{column}_{target}", "audit_findings", target,
            [column], ["id"], ondelete="RESTRICT",
        )
    op.create_check_constraint(
        "status", "audit_findings", "status IN ('open', 'accepted', 'dismissed', 'applied')"
    )
    op.create_unique_constraint(
        "uq_audit_finding_fingerprint", "audit_findings",
        ["requirement_version_id", "source", "fingerprint"],
    )


def downgrade() -> None:
    op.drop_constraint("uq_audit_finding_fingerprint", "audit_findings", type_="unique")
    op.drop_constraint("status", "audit_findings", type_="check")
    for column, target in reversed(LINKS):
        op.drop_constraint(
            f"fk_audit_findings_{column}_{target}", "audit_findings", type_="foreignkey"
        )
        op.drop_column("audit_findings", column)
    for column in ("decided_at", "decision_reason", "ears_rewrite", "fingerprint", "status"):
        op.drop_column("audit_findings", column)
