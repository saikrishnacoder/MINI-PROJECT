"""Verified email, single-use challenges and revocable sessions."""

from alembic import op

revision = "0032_account_security"
down_revision = "0031_trial_quota_runtime_policy"
branch_labels = None
depends_on = None

# The private Supabase schema also uses this SQL, with a transaction-local search path.
DDL = """
ALTER TABLE users
    ADD COLUMN email_verified_at timestamptz,
    ADD COLUMN mfa_secret text,
    ADD COLUMN mfa_last_step bigint,
    ADD COLUMN recovery_hashes jsonb;

CREATE TABLE auth_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    device varchar(80) NOT NULL
);
CREATE INDEX ix_auth_sessions_user_id_expires_at ON auth_sessions(user_id, expires_at);
CREATE INDEX ix_auth_sessions_expires_at ON auth_sessions(expires_at);

CREATE TABLE auth_codes (
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose varchar(12) NOT NULL CHECK (purpose IN ('verify', 'reset')),
    digest varchar(64) NOT NULL,
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    PRIMARY KEY (user_id, purpose)
);
CREATE INDEX ix_auth_codes_expires_at ON auth_codes(expires_at);

REVOKE ALL ON auth_codes, auth_sessions FROM PUBLIC;
ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_codes ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tenor_runtime') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON auth_codes, auth_sessions TO tenor_runtime;
        CREATE POLICY auth_codes_api ON auth_codes FOR ALL TO tenor_runtime
            USING (true) WITH CHECK (true);
        CREATE POLICY auth_sessions_api ON auth_sessions FOR ALL TO tenor_runtime
            USING (true) WITH CHECK (true);
    END IF;
END
$$;
"""


def upgrade() -> None:
    op.execute(DDL)


def downgrade() -> None:
    op.drop_table("auth_codes")
    op.drop_table("auth_sessions")
    for column in ("recovery_hashes", "mfa_last_step", "mfa_secret", "email_verified_at"):
        op.drop_column("users", column)
