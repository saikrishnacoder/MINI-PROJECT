"""append-only triggers on requirement_versions, baselines and baseline_requirements

Revision ID: 0003_append_only_triggers
Revises: 95a8b8c114ff
Create Date: 2026-12-03 11:30:00.000000

"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003_append_only_triggers"
down_revision: str | None = "95a8b8c114ff"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

APPEND_ONLY_TABLES = ("requirement_versions", "baselines", "baseline_requirements")

CREATE_FUNCTION = """
CREATE OR REPLACE FUNCTION reject_append_only_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% is append-only: % is not permitted', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$;
"""

DROP_FUNCTION = "DROP FUNCTION IF EXISTS reject_append_only_mutation();"

CREATE_TRIGGER = """
CREATE TRIGGER {name}
BEFORE UPDATE OR DELETE ON {table}
FOR EACH STATEMENT
EXECUTE FUNCTION reject_append_only_mutation();
"""

DROP_TRIGGER = "DROP TRIGGER IF EXISTS {name} ON {table};"


def trigger_name(table: str) -> str:
    """Name of the trigger that guards one append-only table."""
    return f"trg_{table}_append_only"


def upgrade() -> None:
    """Install the guard function and one trigger per append-only table."""
    op.execute(CREATE_FUNCTION)
    for table in APPEND_ONLY_TABLES:
        op.execute(CREATE_TRIGGER.format(name=trigger_name(table), table=table))


def downgrade() -> None:
    """Remove the triggers and the shared guard function."""
    for table in APPEND_ONLY_TABLES:
        op.execute(DROP_TRIGGER.format(name=trigger_name(table), table=table))
    op.execute(DROP_FUNCTION)
