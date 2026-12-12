"""Pin change requests to immutable architecture, impact and review records."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0011_governed_changes"
down_revision = "0010_architecture_revisions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("next_change_number", sa.Integer(), server_default="1", nullable=False))
    op.create_unique_constraint(
        "uq_architecture_revision_scope", "architecture_revisions", ["project_id", "baseline_id", "id"]
    )
    for name in ("number", "revision"):
        op.add_column("change_requests", sa.Column(name, sa.Integer()))
    for name in ("architecture_revision_id", "result_baseline_id", "requested_by_id"):
        op.add_column("change_requests", sa.Column(name, sa.Uuid()))
    op.add_column("change_requests", sa.Column("proposal", postgresql.JSONB(none_as_null=True)))
    op.drop_constraint(op.f("ck_change_requests_status"), "change_requests", type_="check")
    op.create_check_constraint(
        op.f("ck_change_requests_status"), "change_requests",
        "status IN ('open', 'analysing', 'draft', 'analyzed', 'approved', 'applied', 'rejected', 'withdrawn')",
    )
    op.create_unique_constraint("uq_change_number", "change_requests", ["project_id", "number"])
    op.create_foreign_key(
        "fk_change_architecture_scope", "change_requests", "architecture_revisions",
        ["project_id", "source_baseline_id", "architecture_revision_id"], ["project_id", "baseline_id", "id"],
        ondelete="RESTRICT",
    )
    op.create_foreign_key(
        "fk_change_result_scope", "change_requests", "baselines",
        ["project_id", "result_baseline_id"], ["project_id", "id"], ondelete="RESTRICT",
    )
    op.create_foreign_key(
        "fk_change_requests_requested_by_id_users", "change_requests", "users",
        ["requested_by_id"], ["id"], ondelete="RESTRICT",
    )
    op.create_table(
        "change_impact_runs",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("change_request_id", sa.Uuid(), sa.ForeignKey("change_requests.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("hash", sa.String(64), nullable=False),
        sa.Column("snapshot", postgresql.JSONB(), nullable=False),
        sa.UniqueConstraint("change_request_id", "revision", name="uq_impact_change_revision"),
    )
    op.create_table(
        "change_decisions",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("impact_run_id", sa.Uuid(), sa.ForeignKey("change_impact_runs.id", ondelete="RESTRICT"), unique=True, nullable=False),
        sa.Column("reviewer_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("decision", sa.String(20), nullable=False),
        sa.Column("note", sa.Text()),
        sa.CheckConstraint("decision IN ('approved', 'rejected')", name="decision"),
        sa.CheckConstraint("role IN ('approver', 'owner')", name="reviewer_role"),
    )
    for table in ("change_impact_runs", "change_decisions"):
        op.execute(f"""
            CREATE TRIGGER trg_{table}_append_only
            BEFORE UPDATE OR DELETE ON {table}
            FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation()
        """)


def downgrade() -> None:
    op.drop_table("change_decisions")
    op.drop_table("change_impact_runs")
    op.execute("UPDATE change_requests SET status = 'open' WHERE status IN ('draft', 'analyzed')")
    op.execute("UPDATE change_requests SET status = 'approved' WHERE status = 'applied'")
    op.drop_constraint(op.f("ck_change_requests_status"), "change_requests", type_="check")
    op.create_check_constraint(
        op.f("ck_change_requests_status"), "change_requests",
        "status IN ('open', 'analysing', 'approved', 'rejected', 'withdrawn')",
    )
    for constraint in ("fk_change_architecture_scope", "fk_change_result_scope", "fk_change_requests_requested_by_id_users"):
        op.drop_constraint(constraint, "change_requests", type_="foreignkey")
    op.drop_constraint("uq_change_number", "change_requests", type_="unique")
    for name in ("requested_by_id", "proposal", "result_baseline_id", "architecture_revision_id", "revision", "number"):
        op.drop_column("change_requests", name)
    op.drop_constraint("uq_architecture_revision_scope", "architecture_revisions", type_="unique")
    op.drop_column("projects", "next_change_number")
