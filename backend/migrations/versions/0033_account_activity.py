"""Keep a short, private history of successful account actions."""

from alembic import op

revision = "0033_account_activity"
down_revision = "0032_account_security"
branch_labels = None
depends_on = None

DDL = """
CREATE TABLE auth_activity (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind varchar(32) NOT NULL,
    device varchar(80) NOT NULL,
    used_recovery boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ix_auth_activity_user_time ON auth_activity(user_id, created_at, id);

REVOKE ALL ON auth_activity FROM PUBLIC;
ALTER TABLE auth_activity ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tenor_runtime') THEN
        -- The private schema grants UPDATE on new tables by default.
        REVOKE ALL ON auth_activity FROM tenor_runtime;
        GRANT SELECT, INSERT, DELETE ON auth_activity TO tenor_runtime;
        CREATE POLICY auth_activity_api ON auth_activity FOR ALL TO tenor_runtime
            USING (true) WITH CHECK (true);
    END IF;
END
$$;
"""


def upgrade() -> None:
    op.execute(DDL)


def downgrade() -> None:
    op.drop_table("auth_activity")
