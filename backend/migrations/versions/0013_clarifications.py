"""Track project clarifications and migrate Intake questions and answers."""

import sqlalchemy as sa
from alembic import op

revision = "0013_clarifications"
down_revision = "0012_audit_findings"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_unique_constraint("uq_requirements_project_id_id", "requirements", ["project_id", "id"])
    op.create_unique_constraint("uq_ai_suggestions_project_id_id", "ai_suggestions", ["project_id", "id"])
    op.create_table(
        "clarifications",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("project_id", sa.Uuid(), sa.ForeignKey("projects.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("requirement_id", sa.Uuid()),
        sa.Column("source_suggestion_id", sa.Uuid(), unique=True),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("blocking", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("blocking_context", sa.Text()),
        sa.Column("status", sa.String(20), server_default="open", nullable=False),
        sa.Column("answer", sa.Text()),
        sa.Column("created_by_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT")),
        sa.Column("resolved_by_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT")),
        sa.Column("resolved_at", sa.DateTime(timezone=True)),
        sa.ForeignKeyConstraint(
            ["project_id", "requirement_id"], ["requirements.project_id", "requirements.id"],
            name="fk_clarification_requirement_scope", ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["project_id", "source_suggestion_id"], ["ai_suggestions.project_id", "ai_suggestions.id"],
            name="fk_clarification_intake_scope", ondelete="RESTRICT",
        ),
        sa.CheckConstraint("status IN ('open', 'resolved', 'dismissed')", name="status"),
        sa.CheckConstraint(
            "(status = 'resolved' AND answer IS NOT NULL AND resolved_at IS NOT NULL) OR "
            "(status <> 'resolved' AND answer IS NULL AND resolved_at IS NULL)",
            name="resolution",
        ),
    )
    op.create_index("ix_clarifications_project_status", "clarifications", ["project_id", "status"])
    op.create_index(
        "ix_clarifications_project_requirement", "clarifications", ["project_id", "requirement_id"]
    )
    op.execute("""
        INSERT INTO clarifications (
            id, project_id, source_suggestion_id, requirement_id, question, blocking_context,
            status, answer, created_at, resolved_at, resolved_by_id
        )
        SELECT suggestion.id, suggestion.project_id, suggestion.id, requirement.id,
               suggestion.payload->>'text', suggestion.payload->>'blocks',
               CASE WHEN state.has_answer THEN 'resolved'
                    WHEN suggestion.status IN ('rejected', 'superseded') THEN 'dismissed'
                    ELSE 'open' END,
               CASE WHEN state.has_answer THEN suggestion.clarification_answer END,
               suggestion.created_at,
               CASE WHEN state.has_answer THEN COALESCE(suggestion.reviewed_at, suggestion.created_at) END,
               CASE WHEN state.has_answer THEN suggestion.reviewed_by_id END
        FROM ai_suggestions AS suggestion
        LEFT JOIN requirements AS requirement ON requirement.id = suggestion.target_id
            AND requirement.project_id = suggestion.project_id
        CROSS JOIN LATERAL (
            SELECT suggestion.status = 'accepted'
                AND NULLIF(btrim(suggestion.clarification_answer), '') IS NOT NULL AS has_answer
        ) AS state
        WHERE suggestion.target_table = 'extract_requirements'
          AND suggestion.payload->>'provenance' = 'open_question'
          AND NULLIF(btrim(suggestion.payload->>'text'), '') IS NOT NULL
    """)


def downgrade() -> None:
    op.drop_table("clarifications")
    op.drop_constraint("uq_ai_suggestions_project_id_id", "ai_suggestions", type_="unique")
    op.drop_constraint("uq_requirements_project_id_id", "requirements", type_="unique")
