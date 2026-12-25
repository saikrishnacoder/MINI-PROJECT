# Running Tenor in production

## Release checks

Tenor serves the browser and FastAPI under one HTTPS origin. The Git integration
builds production from `main`. GitHub Actions and Vercel can run concurrently.
Passing CI does not establish which revision is serving users.

1. Before changing the database, confirm a recent restorable backup, rehearse
   migrations on an isolated copy and identify the last compatible release.
   Use additive migrations when both builds may be serving traffic.
2. Use a separate migration role. From `backend`, with the intended environment
   and schema selected, run `alembic upgrade head` and
   `alembic current --check-heads`. Keep DDL credentials out of the web runtime.
   The runtime needs access to application tables and permission to select,
   insert, update and delete its quota records. Revision 0031 adds the quota
   policy when the `tenor_runtime` role already exists. Check permissions if
   provisioning that role after migrations.
3. Set `ENVIRONMENT=production` and supply a unique random `JWT_SECRET` with
   at least 32 bytes of entropy from a secret manager. Vercel deployments
   enforce secure cookies even if the environment name is missing; other hosts
   default to production if the environment is omitted. Production startup rejects
   the fake rules provider, so configure a live `LLM_PROVIDER` and its matching key.
   Isolated non-production deployments must select their provider explicitly.
   Same-origin hosting needs no CORS entries. If the frontend runs separately,
   configure exact HTTPS origins (scheme and host only; no paths or credentials)
   and verify the same-site cookie flow. JWT signing uses fixed HS256. Configure
   custom `LLM_BASE_URL` values with HTTPS and no embedded credentials. Set the
   public `VITE_SITE_URL` for the build. Keep credentials out of `VITE_*`.
   Production API responses add HSTS, `nosniff`, frame denial, a no-referrer
   policy and a restrictive Permissions Policy; API responses are never cached.
   Configure [account email](../README.md#account-security-and-email) and verify
   delivery before enabling registration. Keep the signing secret stable and
   backed up. Tenor derives separate encryption keys for authenticator secrets
   and enrollment tickets from it. Plan to re-encrypt saved secrets before
   rotating it. Otherwise users need recovery codes to sign in and re-enroll.
4. Check both CI jobs and the isolated staging job for the exact pushed SHA.
   The latter sends mail only to a local test inbox. For an external staging
   check, follow [the SMTP instructions](../README.md#deployed-smoke-tests).
   Only use disposable accounts and synthetic data there.
5. Match the production deployment commit in Vercel to `git rev-parse HEAD`.
   Confirm the public-links job, or run these read-only checks from that revision.

```sh
python3 scripts/monitor.py https://tenor-mini-project.vercel.app --expect-sha "$(git rev-parse HEAD)"
python3 scripts/smoke.py https://tenor-mini-project.vercel.app
```

The browser test intentionally accepts only a loopback HTTPS origin. To repeat it
on a disposable local stack, set `CHROME_BIN` to the Chrome or Chromium executable,
set `SMOKE_STAGING_URL` to the stack origin (for example `https://127.0.0.1:8443`)
and `SMOKE_MAILPIT_URL` to the local inbox (for example `http://127.0.0.1:8025`).
Then run `npm run browser:check` from `frontend`. Use a fresh database. The test
creates a synthetic account and a project. It checks the deployed response
headers against `vercel.json`. Keep the staging nginx rules in sync.

## API limits and team access

The API rejects oversized requests with HTTP 413. The default limit is 2 MiB,
including account deletion with its list of project transfers. Other authentication
requests, analytics events and error reports allow 16 KiB. The limits apply to
declared and streamed bodies. Keep reverse proxy limits consistent with these values.
The deployed app disables interactive API docs and the schema endpoint. Generate
client types locally with `npm run api:types` from `frontend`.

PostgreSQL shares per-account limits across deployed workers, using separate
keyed identifiers for project AI and invitation sends. The default AI budget
is 12 requests per rolling minute across all projects. Adjust
`PROJECT_AI_PER_MINUTE` only after checking provider capacity and cost.
Invitation sends allow 10 per account per minute and 20 per project per hour.
Acceptance allows 20 attempts per IP per minute. On HTTP 429 follow the retry
delay. If the shared quota store fails, charged actions return HTTP 503.
Check database connectivity and quota table permissions before retrying.

Only the project founder can see or cancel pending invitations and remove
members. The founder keeps access. If the team page reports a save in progress,
retry after it finishes. If an invitation changed, review the refreshed list
before cancelling the replacement. Check shared prototype links independently
when someone leaves a team. Previously downloaded material remains with its recipients.

## Dependency monitoring

The read-only **Dependency audit** workflow checks locked production and
development packages daily at 04:23 UTC and on relevant pushes to main.
Use **Run workflow** to repeat it. Monitor GitHub Actions failure notifications.
Python fails on any known advisory. The npm job reports all severities and
fails on high or critical findings. Neither job changes dependencies.

For a finding, inspect the affected version and dependency chain, update the
lockfile and regenerate both Python exports if relevant. Repeat the checks
below from the repository root and run CI before release. For registry or
network failures, retry the workflow and confirm both jobs completed.

```sh
uvx pip-audit==2.10.1 --disable-pip --no-deps --progress-spinner off -r backend/requirements-dev.txt
(cd frontend && npm audit --audit-level=high)
```

## Monitoring and release verification

**Production uptime** runs on GitHub Actions at minutes 17 and 47 UTC each hour.
The job also accepts a manual run on `main`. It makes read-only HTTPS requests
without credentials. It checks the homepage heading, the referenced same-origin
JavaScript entry, API liveness, database readiness and HTTP 401 for unauthenticated
account security. It verifies API request IDs and no-store headers. The run summary
shows HTTP results, durations and the verified release. Each request has a
12-second socket timeout and an 8-second latency threshold. A failure retries the
whole check after 5 seconds and then 15 seconds. Three failed attempts fail the job.

Use GitHub Actions failure notifications for this repository. Verify the duty
operator's notification settings and escalation path. GitHub can delay scheduled
runs, and may disable them after 60 days of inactivity in a public repository.
Review the last successful run as well as failures. No paging service is configured
by this workflow. Keep independent monitoring for stricter availability requirements.

### Proposed platform-readiness targets

These are proposed operating goals, not verified current performance or commitments.
Get service-owner approval before adopting them. The checks below do not establish SLOs.

| Measure | Proposed goal | How to measure |
| --- | --- | --- |
| Synthetic availability | At least 99.5% of scheduled monitor runs pass over a rolling 30 days. | Count scheduled `Production uptime` runs only; exclude manual runs. A run passes when all probes pass within the script's three attempts. Expect about 1,440 runs in 30 days. Treat a scheduled run missing for over 60 minutes as a miss. This is sampled availability, not continuous uptime. |
| Probe latency | p95 at or below 2 seconds for expected-status responses over a rolling 30 days; no accepted response above 8 seconds. | Roll up elapsed times for expected-status probes in GitHub Actions summaries. Responses above 8 seconds fail a probe; count unexpected statuses and timeouts under availability, not p95. |
| Release integrity | Every production deployment passes post-deploy smoke checks against the intended full commit SHA. | Check the `Deployed smoke tests` result for each production deployment; it compares the live web and API revisions and exercises public routes. |
| Backup freshness (RPO) | The newest verified offsite copy is no more than 24 hours old. | Compare its UTC capture timestamp with the current time at least hourly; warn at 18 hours and escalate at 24. Offsite capture is opt-in, and this workflow does not currently alert on backup age. |
| Restore time (RTO) | Restore and validate service within 4 hours of incident declaration. | Record incident declaration and completion times for a production-scale isolated restore, ending only after readiness and authenticated data checks pass. Rehearse at least quarterly and after material database or storage changes. The synthetic drill does not prove production RTO. |

The uptime and latency goals require a monthly roll-up of workflow summaries; no
dashboard or paging integration is configured. GitHub can delay or stop scheduled
runs, so assign an owner to check for missing runs and use independent alerting
before treating these goals as operational commitments. No AI-provider availability
target is proposed yet: provider-call latency and failure rates are not retained as
a service-level metric.

The build and API use `VERCEL_GIT_COMMIT_SHA` or the runner's `GITHUB_SHA`.
Only full lowercase Git SHAs are published in the `tenor-release` HTML meta tag
and the API's `X-Tenor-Release` header. Builds without a valid SHA use `local`
and fail release verification. For a local rehearsal, export `GITHUB_SHA` before
building the frontend and starting the API. Use the same commit for both.

The staging run checks its exact SHA. **Deployed smoke tests** checks out the
production deployment's SHA and verifies it against both live services before
checking public links. The scheduled monitor expects the current `main` SHA, so an
intentional rollback can trigger a revision warning. Compare the intended commit
and deployment history before taking action. The checks do not promote a build
or roll it back automatically.

### Browser error reports

When a user selects **Send error report**, search API logs for `Browser report`
and the 12-character support ID prefix. The server assigns a new request ID.
Compare `web_release` and `api_release` before investigating the area and category.
Reports contain fixed categories, no free text, exception strings or URLs.
Treat them as user-submitted signals. Report acceptance uses a separate in-memory
limit of 10 submissions per client per API instance per minute and requires no
database access. The report is in provider logs, subject to their retention.
A support ID confirms acceptance. It does not open a ticket.

## Account security release

Apply revision `0032_account_security` before publishing the API. Confirm the
`tenor_runtime` role can read and write `auth_sessions` and `auth_codes` under
row-level security. The release invalidates earlier tokens and asks existing
users to verify their address on their next sign-in. Leave projects intact.
After users enroll, keep MFA enforcement in place during incident recovery.
Rolling back to the old sign-in handler would bypass the second factor.

### Account activity and security alerts

Apply revision `0033_account_activity` before deploying the new API. It adds
`auth_activity` to the private schema. Verify row-level security and grant
`tenor_runtime` only SELECT, INSERT and DELETE on this table. The API filters
events by the signed-in user. An upgrade from 0032 leaves sessions and codes
intact. Activity starts with new events. The previous API can run against the
new schema during a rollback, though it will stop recording activity.

The last 20 successful actions per user are retained. The history includes
a device label and whether a recovery code was used. It excludes addresses,
raw user agents, credentials and code values. Device labels can repeat.
The list is for account holders. Compliance audits require separate immutable logs.

Alerts use the account SMTP transport after the database transaction commits.
Monitor logs for `Account security alert delivery failed` and check provider delivery
reports. There is no automatic retry. Use a disposable account with Mailpit to
confirm sign-in and MFA notifications. Never paste setup keys or codes into logs.

## Account privacy and retention

The privacy routes use the existing 0033 schema. The export combines a fresh
account profile and paged records scoped to the authenticated account and its
current memberships. It is a personal data export. It omits other members’
submissions, credentials, capability links and browser-only data. Concurrent
changes can appear between pages. Download again after editing has finished
if you need a stable copy.

Clearing history and closing the account require the current password and
the configured second factor. Both use the shared authentication attempt limit.
History clearance replaces prior events with one new event and schedules an
email alert. The next sign-in will have an unfamiliar device label.

Account closure rechecks memberships under project locks. A 409 requires a
fresh review. Every shared project needs a verified member chosen by the
owner. Members retain access to their existing project. Solo projects become
inaccessible archives, with invitations removed and guest previews revoked.
Open work is unassigned. Submitted and approved revisions stay intact.

In the same transaction, Tenor removes sessions, email codes, personal maps,
security events, incoming invitations, memberships and sign-in details. The
users table retains a disabled ID with a non-email placeholder, a non-password
marker and a fixed timestamp. PostgreSQL's append-only triggers prevent
removing actor rows. Project records, including text, sealed evidence and
prior release snapshots, have no automatic expiry. Treat them as sensitive.
Never disable the triggers or reattach a previous ID to a new registration.
Handle requests about embedded personal details, logs, backups or third-party
copies separately under the applicable provider and project retention terms.

Run `pytest tests/test_account_privacy.py` with a disposable database and
`npm run browser:check` against the isolated HTTPS stack. Never run a deletion
test on a production account.

## Diagnose an incident

| Signal | First action |
| --- | --- |
| `GET /api/v1/health` fails | Check routing, startup errors and required environment variables for the active revision. The probe does not open a database connection. |
| Health is OK but `GET /api/v1/ready` returns 503 | Check the connection pool, schema, migrations and application role. Readiness checks core tables without returning records. It does not exercise writes, email or AI. |
| A write returns 503 | Look up the request ID and quota store. Verify database permissions. If only guest designs fail, also check the Upstash pair and provider status. |
| HTTP 429 | Respect `Retry-After`. Check trusted proxy configuration before changing a limit. |
| A project save times out | Re-read the project to find out whether the transaction committed before trying again. |

Failed server requests and slow requests log a server-generated request ID,
route template, HTTP method, status and elapsed time. Search by the 12-character
support ID prefix and timestamp, then match the full `X-Request-ID` when needed.
Never request a user's password, invitation link, session cookie or project text.
Supplement the scheduled probes with provider alerts for sustained 5xx
responses, latency, pool exhaustion and failed backups. Route
alerts to the responsible operator and test delivery before onboarding users.

## Recover safely

Use the [database recovery runbook](recovery.md) for encrypted backups, restore
drills, incident response and data reconciliation. Confirm the last successful
offsite backup separately from the scheduled synthetic drill.

Pause further releases during an incident. Record the affected SHA and the
last known working deployment. If its database contract still matches, use
Vercel's rollback to restore that deployment. Recheck both probes and run the
public smoke command above. After a rollback, confirm the production domain
points to the intended build and explicitly promote the verified fix if
automatic assignment is paused.

If the previous build cannot read the current schema, prepare a compatible
forward fix. Avoid automatic database downgrades. Restore backups into a
separate database first. Verify record counts, project membership, baseline
history and representative project reads before any cutover. Document the
recovery point, possible lost writes and elapsed restore time. Obtain approval
for any destructive restore or data cutover.
