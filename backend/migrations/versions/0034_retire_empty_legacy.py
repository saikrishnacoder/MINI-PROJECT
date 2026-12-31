"""Remove empty legacy tables that are no longer used by the API."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0034_retire_empty_legacy"
down_revision = "0033_account_activity"
branch_labels = None
depends_on = None

TABLES = (
    "interfaces",
    "acceptance_criteria",
    "adrs",
    "architecture_components",
    "change_impacts",
    "diagrams",
    "estimate_scenarios",
    "risks",
    "test_cases",
    "trace_links",
)


def upgrade() -> None:
    # Hold the locks through the emptiness checks and all DDL.
    # No CASCADE: a dependent object outside this list must stop the migration.
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("LOCK TABLE " + ", ".join(TABLES) + " IN ACCESS EXCLUSIVE MODE")
    for table in TABLES:
        op.execute(f"""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM {table} LIMIT 1) THEN
                    RAISE EXCEPTION 'Refusing to remove nonempty legacy table {table}';
                END IF;
            END
            $$;
            """)
    for table in TABLES:
        op.drop_table(table)


def downgrade() -> None:
    # Recreate the empty definitions from the original core schema migration.
    op.create_table(
        "adrs",
        sa.Column("decision", sa.Text(), nullable=False),
        sa.Column("alternatives", sa.Text(), nullable=True),
        sa.Column("rationale", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="proposed", nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('proposed', 'accepted', 'rejected', 'superseded', 'deprecated')",
            name=op.f("ck_adrs_status"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_adrs")),
    )
    op.create_table(
        "diagrams",
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("mermaid_source", sa.Text(), nullable=False),
        sa.Column("generated_from_model", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("model_version", sa.String(length=50), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "type IN ('context', 'container', 'sequence', 'er', 'other')",
            name=op.f("ck_diagrams_type"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_diagrams")),
    )
    op.create_table(
        "trace_links",
        sa.Column("source_type", sa.String(length=50), nullable=False),
        sa.Column("source_id", sa.Uuid(), nullable=False),
        sa.Column("target_type", sa.String(length=50), nullable=False),
        sa.Column("target_id", sa.Uuid(), nullable=False),
        sa.Column("relation", sa.String(length=30), nullable=False),
        sa.Column("provenance", sa.String(length=20), server_default="human", nullable=False),
        sa.Column("confidence", sa.Numeric(precision=4, scale=3), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="confirmed", nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "provenance IN ('human', 'ai', 'rule', 'imported')",
            name=op.f("ck_trace_links_provenance"),
        ),
        sa.CheckConstraint(
            "relation IN ('implements', 'verifies', 'derives', 'depends_on', 'refines', 'conflicts_with')",
            name=op.f("ck_trace_links_relation"),
        ),
        sa.CheckConstraint(
            "status IN ('confirmed', 'suggested', 'suspect')", name=op.f("ck_trace_links_status")
        ),
        sa.CheckConstraint(
            "confidence >= 0 AND confidence <= 1", name=op.f("ck_trace_links_confidence")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_trace_links")),
    )
    op.create_index(
        "ix_trace_links_source", "trace_links", ["source_type", "source_id"], unique=False
    )
    op.create_index(
        "ix_trace_links_target", "trace_links", ["target_type", "target_id"], unique=False
    )
    op.create_table(
        "architecture_components",
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("key", sa.String(length=20), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("responsibility", sa.Text(), nullable=True),
        sa.Column("technology", sa.String(length=200), nullable=True),
        sa.Column("explanation", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "type IN ('service', 'module', 'datastore', 'ui', 'external_system')",
            name=op.f("ck_architecture_components_type"),
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_architecture_components_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_architecture_components")),
        sa.UniqueConstraint("project_id", "key", name="uq_architecture_components_project_id_key"),
    )
    op.create_index(
        "ix_architecture_components_project_id",
        "architecture_components",
        ["project_id"],
        unique=False,
    )
    op.create_table(
        "estimate_scenarios",
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("low", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("expected", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("high", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("assumptions", sa.Text(), nullable=True),
        sa.Column("confidence", sa.Numeric(precision=4, scale=3), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "confidence >= 0 AND confidence <= 1", name=op.f("ck_estimate_scenarios_confidence")
        ),
        sa.CheckConstraint(
            "expected >= low AND expected <= high", name=op.f("ck_estimate_scenarios_range")
        ),
        sa.CheckConstraint("low >= 0", name=op.f("ck_estimate_scenarios_low")),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_estimate_scenarios_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_estimate_scenarios")),
    )
    op.create_index(
        "ix_estimate_scenarios_project_id", "estimate_scenarios", ["project_id"], unique=False
    )
    op.create_table(
        "risks",
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("probability", sa.SmallInteger(), nullable=False),
        sa.Column("impact", sa.SmallInteger(), nullable=False),
        sa.Column("mitigation", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="open", nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('open', 'mitigated', 'accepted', 'closed')", name=op.f("ck_risks_status")
        ),
        sa.CheckConstraint("impact BETWEEN 1 AND 5", name=op.f("ck_risks_impact")),
        sa.CheckConstraint("probability BETWEEN 1 AND 5", name=op.f("ck_risks_probability")),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_risks_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_risks")),
    )
    op.create_index("ix_risks_project_id", "risks", ["project_id"], unique=False)
    op.create_table(
        "test_cases",
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("key", sa.String(length=20), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("criterion", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="draft", nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'active', 'passing', 'failing', 'retired')",
            name=op.f("ck_test_cases_status"),
        ),
        sa.CheckConstraint(
            "type IN ('unit', 'integration', 'acceptance', 'other')",
            name=op.f("ck_test_cases_type"),
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_test_cases_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_test_cases")),
        sa.UniqueConstraint("project_id", "key", name="uq_test_cases_project_id_key"),
    )
    op.create_index("ix_test_cases_project_id", "test_cases", ["project_id"], unique=False)
    op.create_table(
        "interfaces",
        sa.Column("source_id", sa.Uuid(), nullable=False),
        sa.Column("target_id", sa.Uuid(), nullable=False),
        sa.Column("protocol", sa.String(length=50), nullable=False),
        sa.Column("data", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["source_id"],
            ["architecture_components.id"],
            name=op.f("fk_interfaces_source_id_architecture_components"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["target_id"],
            ["architecture_components.id"],
            name=op.f("fk_interfaces_target_id_architecture_components"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interfaces")),
    )
    op.create_index("ix_interfaces_source_id", "interfaces", ["source_id"], unique=False)
    op.create_index("ix_interfaces_target_id", "interfaces", ["target_id"], unique=False)
    op.create_table(
        "acceptance_criteria",
        sa.Column("requirement_version_id", sa.Uuid(), nullable=False),
        sa.Column("criterion", sa.Text(), nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["requirement_version_id"],
            ["requirement_versions.id"],
            name=op.f("fk_acceptance_criteria_requirement_version_id_requirement_versions"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_acceptance_criteria")),
    )
    op.create_index(
        "ix_acceptance_criteria_requirement_version_id",
        "acceptance_criteria",
        ["requirement_version_id"],
        unique=False,
    )
    op.create_table(
        "change_impacts",
        sa.Column("change_request_id", sa.Uuid(), nullable=False),
        sa.Column("entity_type", sa.String(length=50), nullable=False),
        sa.Column("entity_id", sa.Uuid(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=True),
        sa.Column("source", sa.String(length=20), server_default="graph", nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("source IN ('graph', 'ai')", name=op.f("ck_change_impacts_source")),
        sa.ForeignKeyConstraint(
            ["change_request_id"],
            ["change_requests.id"],
            name=op.f("fk_change_impacts_change_request_id_change_requests"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_change_impacts")),
    )
    op.create_index(
        "ix_change_impacts_change_request_id", "change_impacts", ["change_request_id"], unique=False
    )
    op.create_index(
        "ix_change_impacts_entity", "change_impacts", ["entity_type", "entity_id"], unique=False
    )
