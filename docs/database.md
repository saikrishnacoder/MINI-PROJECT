# Database operations and recovery

Use this guide for a failed backup, lost writes, accidental edits or an unavailable database.
For deployment-only incidents, follow the [backend rollback procedure](backend.md#recover-safely).

## What is protected

The [Database recovery workflow](../.github/workflows/recovery.yml) runs a synthetic drill
at 03:23 and 15:23 UTC, on relevant pushes to main and on manual dispatch from main.
It creates, migrates and seeds a disposable PostgreSQL 17 cluster, takes a consistent
snapshot, stops the source, encrypts and decrypts the copy with a disposable age key,
then restores into another private cluster. The drill does not use production credentials.

**Check the offsite-backup job separately.** A skipped job means that run made no
production copy. In particular, pushes only run the drill. Scheduled and manual runs
can capture production once the operator enables storage below. The workflow fails
on a failed dump, restore, upload or ciphertext comparison. It never cuts over a
database, deletes remote copies or uploads a dump to Actions artifacts.

Initial planning targets are a recovery point within 24 hours and service recovery
within four hours of declaring an incident. Confirm them with the service owner.
A twice-daily schedule leaves time to investigate a failed job. GitHub may delay or
disable scheduled runs. Monitor the age of the most recent **successful offsite copy**
independently at least hourly, warn at 18 hours and alert the on-call operator at
24 hours, including if no run starts. The initial service-recovery goal is four
hours from incident declaration through readiness and authenticated data checks.
Rehearse at production scale at least quarterly and after material database or
storage changes. A small synthetic fixture's elapsed restore time does not
establish production recovery time.

## Schema changes and runtime roles

See the [schema diagram and migration handbook](schema.md) for the release compatibility matrix. In Supabase, select the private `tenor` schema in the Table Editor.

From `backend`, select the intended environment and schema, then run
`alembic upgrade head` and `alembic current --check-heads`. Use a separate
migration role; never give DDL credentials to the web runtime. Use additive
migrations when old and new builds may serve traffic. Rehearse schema changes
on an isolated copy and identify the last compatible release before deployment.

The `tenor_runtime` role needs access to application tables and only the
permissions required for application writes. Revision `0031` adds quota
policies when this role already exists; check grants if provisioning the role
after migration. Apply revision `0015_list_indexes` as part of the normal
release so project listing uses the expected indexes. Revision
`0032_account_security` adds `auth_sessions` and
`auth_codes` with row-level security and invalidates earlier tokens. Existing
users verify their address on their next sign-in; leave project data intact.
Revision `0033_account_activity` adds private `auth_activity`; grant the runtime
role only SELECT, INSERT and DELETE. A role-level RLS policy allows access through the backend. The API scopes account history to the signed-in user. Existing sessions remain valid. The prior API can run
against this schema during rollback, but will not record account activity.
After users enroll in MFA, do not roll back to a pre-MFA sign-in handler; it
would bypass the second factor.

## Quotas and database readiness

Deployed instances share authentication, prototype and map limits through
PostgreSQL, even when Upstash handles guest-design quotas. Each limit uses a
separate key in `trial_quotas`. Charged actions fail with HTTP 503 when the
store is unavailable; check database connectivity and quota table grants before
retrying. The runtime role needs only the relevant quota operations.

Readiness (`GET /api/v1/ready`) checks core tables without returning records.
If health succeeds but readiness returns 503, inspect migrations, connection
pool health, schema selection, grants and row-level security. Do not disable
RLS to make a dump or application request succeed.

## Account retention and privacy

Account exports combine a fresh profile and paged records scoped to the user
and current memberships. They omit other members' submissions, credentials,
capability links and browser-only data. Concurrent changes may appear between
pages; download again after editing has finished for a fresh copy.

Clearing security history and closing an account require the current password
and configured second factor. History clearance replaces earlier events with
one new event and schedules an email alert. Account closure rechecks memberships
under project locks; a 409 requires fresh review. Every shared project needs a
verified member selected by its owner. Members retain access to their existing
project; solo projects become inaccessible archives, invitations are removed,
guest previews are revoked, and open work is unassigned. Submitted and approved
revisions remain intact.

Closure removes sessions, email codes, personal maps, security events, incoming
invitations, memberships and sign-in details in one transaction. PostgreSQL's
append-only triggers prevent removal of actor rows; the users table retains a
disabled ID with a non-email placeholder, non-password marker and fixed
timestamp. Project records, including text, sealed evidence and release
snapshots, do not automatically expire. Never disable the triggers or reattach
a previous ID to a new registration. Handle personal details in project
records, logs, backups and third-party copies under applicable retention terms.
Never run deletion tests against a production account.

## Run a drill

On a non-root Linux runner, use Python 3.12 with `backend/requirements.txt` installed,
age with age-keygen, and PostgreSQL 17 server and client binaries on PATH. Use a
trusted, throwaway runner with enough encrypted temporary space for the cluster,
archive and working copies. The database accepts connections only over its private
Unix socket. No running database or configured application environment is needed.

```sh
export PATH="/usr/lib/postgresql/17/bin:$PATH"
python scripts/recovery.py drill
```

The script checks the Alembic revision and table set, compares row counts from the
same read-only transaction snapshot as pg_dump, checks ownership and row security,
tests append-only guards, reads through a restricted application role and uses the
application verifier on every baseline with a saved manifest. It cannot verify
pre-manifest seals. The local role grants are temporary. Inspect real grants separately.

For an existing trusted file and a previously recorded manifest, the command below
only checks file name, size, SHA-256 and age. Keep the original manifest. Recreating
it after damage loses the comparison. The former manual mark-restored command was
removed because it could claim a restore without querying a database.

```sh
python scripts/backup_verify.py verify /secure/tenor.dump --max-age-hours 24
```

## Enable encrypted production copies

Supabase [managed backups](https://supabase.com/docs/guides/platform/backups) depend
on plan and configuration. Confirm actual recovery points in the dashboard.
The independent capture supports the private `tenor` schema only. It excludes rows
from auth_sessions, auth_codes and trial_quotas. It includes sensitive project text,
credential hashes and encrypted MFA material. It excludes other schemas, storage
objects, original owners, grants, service configuration and external secrets.

1. Obtain approval for the runner, backup location, retention, key holders and cost.
   Use a private, versioned S3 bucket with public access blocked. Set a retention
   lifecycle for current and noncurrent objects consistent with deletion obligations.
   Prefer immutable storage where appropriate. Restrict the backup identity to read
   and write under `tenor/` without delete access. Keep recovery access independent.
2. On a secure operator machine run `age-keygen -o /secure/tenor.agekey` once.
   Escrow the private identity separately from GitHub, the database and storage.
   Use `age-keygen -y /secure/tenor.agekey` to obtain the public recipient. Keep
   older identities until their last backups expire. Escrow the matching application
   signing secret separately because the MFA encryption key is derived from it.
3. Restrict the GitHub environment **recovery** to protected main deployments and
   review changes to scripts and workflows. Ensure environment approvals match the
   planned unattended schedule. Set these values in GitHub settings.

| Scope | Name | Purpose |
| --- | --- | --- |
| Environment secret | TENOR_BACKUP_DATABASE_URL | Dedicated read-only PostgreSQL URL using a direct or session connection on port 5432 and sslmode=verify-full. Use a hostname with a trusted certificate. |
| Environment secret | TENOR_BACKUP_RECIPIENT | Public age recipient beginning with age1. Never give the runner the private identity. |
| Environment secrets | AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY | Credentials restricted to the approved backup prefix. |
| Environment variables | AWS_DEFAULT_REGION, TENOR_BACKUP_BUCKET | Region and private bucket name without a scheme or prefix. |
| Repository variable | TENOR_BACKUP_ENABLED | Set to true only after the configuration has been approved. |

The source must support pg_export_snapshot and complete reads of protected tables.
A filtered or insufficiently privileged source fails closed. Ask the database
administrator to scope access appropriately. Never disable RLS to make a dump work.
Avoid the transaction pooler on port 6543. Use a session endpoint if direct IPv6
access is unavailable. Keep credentials out of Git, command arguments and job output.

4. Dispatch **Database recovery** on main with **preflight_only** selected. This
   checks that the storage settings are present and AWS accepts the credentials,
   the encryption recipient is valid and the database account can read all
   required tables at the expected revision.
   It exports no rows and uploads nothing. After preflight passes, dispatch without
   that option to capture a backup. Check both jobs and the UTC object key
   in the run summary. Capture tests the plaintext copy in isolation before encryption.
   The storage job downloads the ciphertext again for a byte comparison. Independently
   rehearse recovery with the escrowed key after setup, every key change and regularly
   thereafter. Until that succeeds, access to production data after a loss is unproven.

For approved, operator-managed storage, inject the two TENOR_BACKUP secrets from
a secret manager, then run `python scripts/recovery.py capture /secure/new.age`.
Use a fresh destination. Only retain the output of a successful run.

## Respond to an incident

1. Assign an incident lead and database operator. Record UTC detection time, impact,
   deployed SHA, schema revision, last known good write and suspected start time.
   Pause releases. For suspected corruption, isolate writes and preserve the affected
   system and logs. Keep secrets and customer content out of incident notes.
2. Distinguish application failure from data loss. Check the API and database probes
   in [the backend incident guide](backend.md#diagnose-an-incident), provider status, pool usage,
   migration history and the last successful backup. For backup failures keep the last
   good object. Check age, TLS, permissions, runner disk and storage access, then rerun
   on main. Escalate a missing or stale recovery point immediately.
3. Select an intact object from before the incident, verify its trusted origin and object
   version, and check out the matching commit from its name. Use an isolated machine
   with no production credentials. A PostgreSQL archive can execute SQL. Never load
   an untrusted archive. Run the restore rehearsal with the offline key.

```sh
python scripts/recovery.py restore /secure/tenor.age --identity /secure/tenor.agekey
```

The command refuses stale snapshots by default. If an older point is deliberately
chosen, document the potential loss window and use an explicit positive
`--max-age-hours`. It has no target URL option. The rehearsal server is discarded.
A failed rehearsal blocks cutover. Investigate the certificate, archive, identity,
migration revision, counts or integrity checks and try another trusted version.

4. For actual recovery, provision an empty isolated replacement. Decrypt the trusted
   age file on a secured recovery host. The plaintext is a tar containing only
   `tenor.dump` and `tenor.dump.sha256.json`. Verify the manifest before loading.
   Recreate the restricted runtime role and have the database operator confirm
   the destination and use pg_restore with a single transaction, exit-on-error,
   no owner and no privileges. Reapply reviewed schema grants and RLS policies.
   Validate the same row counts, representative projects, sealed baselines, membership,
   account access and staged migrations. Keep email, public access and writes disabled.
5. Reconcile writes and deletions after the snapshot. Prevent the return of closed
   accounts, previous passwords, consumed recovery codes, old invitations or guest
   links. Revoke stale access and arrange fresh verification where required. If the
   signing secret was compromised, coordinate MFA re-encryption or re-enrollment.
6. Record the recovery point, possible lost writes and measured time to restore.
   Obtain explicit approval before cutover. Preserve the previous database and a
   rollback route. Switch the approved deployment connection, run readiness and
   release checks, then validate authenticated reads with a designated test account
   before reopening writes. Roll back routing on a failed check and reconcile any
   divergent writes before restarting traffic.
7. Record UTC restoration time, observed data loss, validation results, approval,
   follow-up owner and next exercise date. Remove temporary plaintext and retire
   the isolated runner. Review the incident and update recovery targets.
