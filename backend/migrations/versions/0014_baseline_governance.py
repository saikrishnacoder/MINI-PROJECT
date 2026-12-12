"""Record the approver and an immutable event for each new seal."""

import sqlalchemy as sa
from alembic import op

revision = "0014_baseline_governance"
down_revision = "0013_clarifications"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("approvals", sa.Column("approver_id", sa.Uuid(), nullable=True))
    op.alter_column("approvals", "stakeholder_id", existing_type=sa.Uuid(), nullable=True)
    op.create_foreign_key(
        "fk_approvals_approver_id_users",
        "approvals",
        "users",
        ["approver_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_unique_constraint(
        "uq_approvals_baseline_id_approver_id",
        "approvals",
        ["baseline_id", "approver_id"],
    )
    op.create_check_constraint(
        op.f("ck_approvals_signer"), "approvals", "num_nonnulls(stakeholder_id, approver_id) = 1"
    )
    op.create_table(
        "audit_events",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("baseline_id", sa.Uuid(), nullable=False),
        sa.Column(
            "actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
        ),
        sa.Column("event_type", sa.String(50), nullable=False),
        sa.Column("manifest_hash", sa.String(64), nullable=False),
        sa.ForeignKeyConstraint(
            ["project_id", "baseline_id"],
            ["baselines.project_id", "baselines.id"],
            name="fk_audit_events_baseline_scope",
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint(
            "baseline_id", "event_type", name="uq_audit_events_baseline_event_type"
        ),
    )
    op.create_index("ix_audit_events_project_id", "audit_events", ["project_id"])
    op.execute("""
        CREATE TRIGGER trg_audit_events_append_only
        BEFORE UPDATE OR DELETE ON audit_events
        FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation()
    """)


def downgrade() -> None:
    # The earlier schema cannot represent user approvals. Preserve them by refusing
    # downgrade after a baseline has been sealed under this revision.
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM approvals WHERE approver_id IS NOT NULL) THEN
                RAISE EXCEPTION 'Cannot downgrade after a baseline has a user approval';
            END IF;
        END;
        $$;
    """)
    op.drop_table("audit_events")
    op.drop_constraint(op.f("ck_approvals_signer"), "approvals", type_="check")
    op.drop_constraint("uq_approvals_baseline_id_approver_id", "approvals", type_="unique")
    op.drop_constraint("fk_approvals_approver_id_users", "approvals", type_="foreignkey")
    op.alter_column("approvals", "stakeholder_id", existing_type=sa.Uuid(), nullable=False)
    op.drop_column("approvals", "approver_id")
