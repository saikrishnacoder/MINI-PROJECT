"""Allow the private Tenor API role to use the trial quota table."""

from alembic import op

revision = "0031_trial_quota_runtime_policy"
down_revision = "0030_trial_quotas"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Self-hosted and development databases may use the table owner directly.
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tenor_runtime') THEN
                GRANT SELECT, INSERT, UPDATE, DELETE ON trial_quotas TO tenor_runtime;
                CREATE POLICY trial_quotas_api ON trial_quotas
                    FOR ALL TO tenor_runtime USING (true) WITH CHECK (true);
            END IF;
        END
        $$
        """)


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS trial_quotas_api ON trial_quotas")
