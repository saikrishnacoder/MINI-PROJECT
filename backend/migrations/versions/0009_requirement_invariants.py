"""Allocate requirement IDs from a locked project counter and freeze approvals.

Revision ID: 0009_requirement_invariants
Revises: 0008_first_baseline
"""

import sqlalchemy as sa
from alembic import op

revision = "0009_requirement_invariants"
down_revision = "0008_first_baseline"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "projects",
        sa.Column("next_requirement_number", sa.BigInteger(), nullable=False, server_default="1"),
    )
    # Seed the counter once from legacy display IDs. Runtime allocation reads
    # and increments only the locked project row.
    op.execute("""
        UPDATE projects AS project
        SET next_requirement_number = legacy.last_number + 1
        FROM (
            SELECT project_id, max(substring(key from '^REQ-([0-9]+)$')::bigint) AS last_number
            FROM requirements
            WHERE key ~ '^REQ-[0-9]+$'
            GROUP BY project_id
        ) AS legacy
        WHERE project.id = legacy.project_id
    """)
    op.create_check_constraint(
        "requirement_counter_positive", "projects", "next_requirement_number >= 1"
    )
    op.execute("""
        CREATE TRIGGER trg_approvals_append_only
        BEFORE UPDATE OR DELETE ON approvals
        FOR EACH STATEMENT
        EXECUTE FUNCTION reject_append_only_mutation()
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER trg_approvals_append_only ON approvals")
    op.drop_constraint("requirement_counter_positive", "projects", type_="check")
    op.drop_column("projects", "next_requirement_number")
