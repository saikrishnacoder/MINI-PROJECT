"""Index the ordered project and AI execution lists."""

from alembic import op

revision = "0015_list_indexes"
down_revision = "0014_baseline_governance"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_projects_recent", "projects", ["created_at", "id"])
    op.create_index(
        "ix_ai_executions_project_recent", "ai_executions", ["project_id", "created_at", "id"]
    )


def downgrade() -> None:
    op.drop_index("ix_ai_executions_project_recent", table_name="ai_executions")
    op.drop_index("ix_projects_recent", table_name="projects")
