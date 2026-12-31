# Tenor schema and release history

Production uses the private PostgreSQL schema `tenor`. Open the Supabase Table Editor and use the schema dropdown to select `tenor`. The app creates its own identities in `tenor.users`. FastAPI reaches PostgreSQL through the runtime role. Supabase browser roles have no access to the private schema. Keep the schema out of the Data API's exposed schema list.

## Entity relationship diagram

The diagram shows the main workflow. Some arrows represent an association through an ID in a frozen JSON snapshot. The PostgreSQL catalog remains the authority for constraints.

```mermaid
erDiagram
    USERS ||--o{ PROJECT_MEMBERS : joins
    PROJECTS ||--o{ PROJECT_MEMBERS : grants
    USERS ||--o{ AUTH_SESSIONS : signs_in
    USERS ||--o{ AUTH_ACTIVITY : records
    PROJECTS ||--o{ AI_EXECUTIONS : runs
    AI_EXECUTIONS ||--o{ AI_SUGGESTIONS : produces
    PROJECTS ||--o{ CLARIFICATIONS : tracks
    PROJECTS ||--o{ REQUIREMENTS : owns
    REQUIREMENTS ||--o{ REQUIREMENT_VERSIONS : versions
    PROJECTS ||--o{ BASELINES : seals
    BASELINES ||--o{ BASELINE_REQUIREMENTS : freezes
    REQUIREMENT_VERSIONS ||--o{ BASELINE_REQUIREMENTS : included_in
    BASELINES ||--o{ ARCHITECTURE_REVISIONS : informs
    ARCHITECTURE_REVISIONS ||--o| PROJECT_PROTOTYPES : previews
    PROJECTS ||--o{ CHANGE_REQUESTS : proposes
    CHANGE_REQUESTS ||--o{ CHANGE_IMPACT_RUNS : analyzes
    CHANGE_IMPACT_RUNS ||--o| CHANGE_DECISIONS : decides
    ARCHITECTURE_REVISIONS ||--o{ WORK_PLANS : supplies
    WORK_PLANS ||--o{ WORK_TASKS : schedules
    WORK_TASKS ||--o{ WORK_TASK_REVIEWS : reviews
    WORK_PLANS ||--o| PROJECT_RELEASES : signs
```

Intake creates pending suggestions and clarification records. A reviewer promotes a suggestion to a requirement. The stable key identifies the requirement and the immutable version records the accepted wording and provenance. A sealed baseline pins exact versions and a manifest. Approval pins the hash of a specific impact run. Apply writes the next baseline and dependent records in one transaction. Release signs a current, verified plan and saves evidence as a separate snapshot.

### Constraints worth checking after restore

| Relationship or artifact | Catalog or application check |
|---|---|
| Project membership | Unique project/user pair. Foreign keys point to the project and account. FastAPI checks the membership before selecting project records. |
| Requirements | Unique project/key and requirement/version. The latest-version lookup uses the version uniqueness index. Versions are append-only. |
| Baselines | Unique project/version. The join table has a composite primary key and foreign keys to both records. The manifest trigger rejects non-member versions. Use the verify endpoint to recompute and compare evidence. |
| Change decisions | Unique foreign key on impact run. A competing reviewer receives 409 after the project lock is released. An exact retry by the recorded reviewer returns the original decision. |
| Releases | Unique plan and unique project/release number. Sign-off checks scope, readiness and current reviews in the transaction. The database trigger preserves the signed snapshot. |

## Migration handbook

1. Pick the Git revision and the matching Alembic head. Run `alembic heads` and review `alembic history`. Pin the target database and schema before running any command.
2. Rehearse on an empty disposable PostgreSQL instance using a migration role. Use the documented runtime role before running migrations that create policies. Run `alembic upgrade head` and `alembic current --check-heads` from `backend`.
3. Inspect foreign keys, uniqueness, triggers, indexes and role grants with catalog queries. Exercise the app with the runtime role, no DDL privileges and synthetic data. Run the workflow contract and the encrypted recovery drill from [Database operations](database.md).
4. Rehearse production changes on an isolated restored copy. Record a fresh verified backup, the prior compatible release and required write pauses. Review locks and index build costs against the dataset size. Snapshots and the migration version should be read using the target schema.
5. Prefer rolling back the application when the old build can read the new schema and still enforces current security rules. Reverting DDL carries separate risk. Rehearse the downgrade and re-upgrade on disposable data. Compare the catalog as well as the version marker. A dropped table's data requires a compatible restore.
6. Check `/api/v1/ready`, run the staged role workflow and compare baseline and release evidence before reopening writes. Record PostgreSQL version, schema revision, Git SHA and verified backup time.

## Restore-to-release compatibility

| Restored database | App selection and decision |
|---|---|
| Snapshot at `0034_retire_empty_legacy` | Restore with the checkout at the cleanup head. If an older release needs the catalog at 0033, rehearse the downgrade on the isolated restore. It recreates the ten empty table definitions. |
| Snapshot at `0033_account_activity` | Use a checkout whose Alembic head matches the snapshot for `scripts/recovery.py restore`. Keep writes disabled until readiness and the signed-in workflow pass. CI stabilization and the workflow contract use this head. For the cleanup release, first test the forward migration to `0034_retire_empty_legacy`. |
| Snapshot at `0032_account_security` | Restore using the matching checkout. Upgrade the isolated target to `0033_account_activity` and test before promoting a build that reads activity. |
| Rolling back an app on a schema at `0033_account_activity` | Select a previously tested build compatible with account security and the schema. Preserve the activity table. Builds before activity recording leave a gap in new history. |
| Snapshot or app from before MFA support | Treat as incident recovery. Upgrade the restored copy before reopening application traffic and reconcile changes since capture. A build that predates the current second-factor checks cannot serve users enrolled in MFA. |
| Snapshot and checkout heads differ | The restore helper stops. Choose the matching checkout and restore there first. Use forward migrations to reach the approved release. |
| Storage or data loss | Restore into a separate database and verify grants, counts and sealed evidence. The archive excludes instance configuration and runtime secrets. Record the recovery point and review the write gap before cutover. |

The `0033 → 0032 → 0033` rehearsal applies to a disposable database. The `0033` downgrade drops `auth_activity`. It is a destructive operation on any database that has recorded sign-ins.

## Query and connection measurements

Run `scripts/benchmark_db.py --disposable` from a fresh migrated PostgreSQL database on loopback, with `ENVIRONMENT=staging` and `LLM_PROVIDER=fake`. Run this command with the backend Python environment. The script refuses a populated database, sets a bounded SQL statement and lock timeout, and rolls back its fixture. It records 31 reads against 1,001 current requirements with three versions each, across 21 synthetic projects, plus a normalized JSON `EXPLAIN (ANALYZE, BUFFERS)`. Run the base and candidate consecutively on the same host with the same PostgreSQL major and data shape. Use `--max-p95-ms` with the applicable staging budget. Do not run the write-seeding benchmark on the hosted database.

The direct SQLAlchemy pool allows up to `DATABASE_POOL_SIZE + DATABASE_POOL_OVERFLOW` connections per process. The defaults are five steady and ten overflow slots. Connection and pool acquisition have five-second limits by default. The Supabase transaction pooler on port 6543 uses `NullPool`. Supavisor owns its server pool and must be budgeted separately. For direct connections, multiply the configured per-process sum by peak worker count and account for other applications, maintenance and reserved connections. A snapshot of active sessions does not establish peak use.

For backups, read the synthetic restore, capture and offsite copy verification outcomes separately in the [recovery workflow summary](../.github/workflows/recovery.yml). Confirm the timestamp of the latest verified copy from storage. Deploy-time readiness and a successful synthetic restore do not measure the age or completeness of production copies.


## Empty legacy tables

Revision `0034_retire_empty_legacy` removes the legacy tables below. Current architecture, impact, test and approval evidence lives in the versioned records in the diagram.

- `acceptance_criteria`, `adrs`, `architecture_components`, `change_impacts`, `diagrams`
- `estimate_scenarios`, `interfaces`, `risks`, `test_cases`, `trace_links`

The migration locks the selected tables, checks them for rows and removes them in a single transaction. Its fixed drop order handles the internal references from interfaces to components. PostgreSQL blocks removal when a dependent object outside the set exists. If the five-second lock budget expires, inspect active transactions and retry during an approved migration window. The down migration restores the empty definitions. When a nonempty table blocks the upgrade, keep its data and review the migration scope.
