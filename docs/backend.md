# Backend deployment and operations

## Release checks

Tenor serves the browser and FastAPI under one HTTPS origin. The Git integration
builds production from `main`. GitHub Actions and Vercel can run concurrently.
Passing CI does not establish which revision is serving users.

1. Before changing the database, follow the [database release and recovery
   guide](database.md#schema-changes-and-runtime-roles). Confirm a recent
   restorable backup, rehearse migrations on an isolated copy and identify the
   last compatible release. Use additive migrations when both builds may serve traffic.
2. Apply and verify schema changes using the database guide. Keep DDL credentials
   out of the web runtime and ensure the runtime role has only the required grants.
3. Set `ENVIRONMENT=production` and supply a unique random `JWT_SECRET` with
   at least 32 bytes of entropy from a secret manager. Vercel deployments
   enforce secure cookies even if the environment name is missing; other hosts
   default to production if the environment is omitted. Production startup rejects
   the fake rules provider, so configure a live `LLM_PROVIDER` and its matching key.
   Isolated non-production deployments must select their provider explicitly.
   Same-origin hosting needs no CORS entries. If the frontend runs separately,
   configure exact HTTPS origins (scheme and host only; no paths or credentials)
   and verify the same-site cookie flow. JWT signing uses fixed HS256. Configure
   custom `LLM_BASE_URL` values with HTTPS and no embedded credentials. Keep
   provider credentials out of `VITE_*`; see the [frontend guide](frontend.md)
   for public build settings.
   Production API responses add HSTS, `nosniff`, frame denial, a no-referrer
   policy and a restrictive Permissions Policy; API responses are never cached.
   Configure account email and verify delivery before enabling registration.
   Keep the signing secret stable and
   backed up. Tenor derives separate encryption keys for authenticator secrets
   and enrollment tickets from it. Plan to re-encrypt saved secrets before
   rotating it. Otherwise users need recovery codes to sign in and re-enroll.
4. Check both CI jobs and the isolated staging job for the exact pushed SHA.
   The latter sends mail only to a local test inbox. For an external staging
   check, use the signed-in smoke workflow described below.
   Only use disposable accounts and synthetic data there.
5. Match the production deployment commit in Vercel to `git rev-parse HEAD`.
   Confirm the public-links job, or run these read-only checks from that revision.

```sh
python3 scripts/monitor.py https://tenor-mini-project.vercel.app --expect-sha "$(git rev-parse HEAD)"
python3 scripts/smoke.py https://tenor-mini-project.vercel.app
```

For loopback browser setup, frontend checks and staging nginx rules, see the
[frontend guide](frontend.md#checks-and-accessibility).

For a signed-in hosted staging run, configure the GitHub `staging` environment
with an HTTPS `SMOKE_STAGING_URL`, three pre-verified accounts without MFA, and
their owner, developer and approver email/password secrets. Route staging SMTP
to a dedicated Mailpit instance; set `SMOKE_MAILPIT_URL` and, if required, its
Basic-auth credentials. Set the staging API's `INVITATION_SITE_URL` to the same
origin. Dispatch **Deployed smoke tests** from `main` with its signed-in
staging option enabled. Use only disposable accounts and data. The workflow
requires SMTP delivery and leaves its synthetic project/messages for inspection.
For local development without SMTP, run `scripts/smoke.py --workflow` to use
invitation codes returned directly by the API.

## Runtime and email configuration

`backend/.env.example` lists backend settings. Keep secrets in backend hosting
configuration, never in frontend `VITE_*` variables. Select a supported live
provider and its matching key for production; the fake provider is reserved
for local development and explicitly configured isolated non-production use.
For GPT-OSS 20B, set `LLM_PROVIDER=groq` and `GROQ_API_KEY`; for Gemini, set
`LLM_PROVIDER=gemini` and `GEMINI_API_KEY`, with `LLM_MODEL` to select a
different Gemini model.
When a live provider is enabled, project content included in a prompt is sent
to that provider. Keep custom `LLM_BASE_URL` values on HTTPS and without embedded
credentials. After changing API settings, restart the API.

The guest form and `POST /api/v1/trial/design` share validation in
`backend/app/schemas/brief.json`. After trimming, the project name must contain
3–80 characters and the brief 40–5,000 characters. Invalid submissions return
HTTP 400 before any model call. The **Write requirements manually** path
preserves the brief and opens Requirements after the project is saved.

Staging and production require SMTP for registration, email verification,
password recovery and account alerts. Configure `INVITATION_SITE_URL` to the
public app origin, plus `INVITATION_FROM`, `INVITATION_SMTP_HOST` and
`INVITATION_SMTP_PORT`. STARTTLS is enabled by default. Store optional
`INVITATION_SMTP_USER` and `INVITATION_SMTP_PASSWORD` in backend secrets.
Verify delivery with a disposable account before enabling registration.
Verification and reset codes expire after 15 minutes and can be requested once
per minute per purpose. Without local SMTP, development may return a private
shareable invitation link or verify accounts automatically.

## API limits and team access

Provider calls share `LLM_TIMEOUT_SECONDS` with at most one transport retry. The retry uses the remaining timeout after backoff. A provider response with `Retry-After` is surfaced to the caller when applicable. HTTPX applies timeouts to network phases, and a separate output correction may make another provider call.

The API rejects oversized requests with HTTP 413. The default limit is 2 MiB,
including account deletion with its list of project transfers. Other authentication
requests, analytics events and error reports allow 16 KiB. The limits apply to
declared and streamed bodies. Keep reverse proxy limits consistent with these values.
The deployed app disables interactive API docs and the schema endpoint. Generate
client types locally with `npm run api:types` from `frontend`.

The project workspace requests 25 projects per page from
`GET /api/v1/projects/page`; it fetches another page only when requested.
The unpaged `GET /api/v1/projects` endpoint remains available to API clients.

Authentication endpoints share a rolling per-client limit of 30 attempts per
minute by default. Deployed instances use PostgreSQL for authentication,
prototype and map limits even when Upstash handles guest designs. Optional
analytics has a separate per-worker limit.

Guest design allows five requests per client IP in a rolling 60-second window,
including invalid submissions. It uses PostgreSQL by default in production.
To use Upstash, configure both `UPSTASH_REDIS_REST_URL` (HTTPS) and
`UPSTASH_REDIS_REST_TOKEN` with write access. Vercel uses its platform
forwarding header; other hosts use the ASGI client address, so trust only the
intended reverse proxy. A partial Upstash configuration or unavailable quota
store returns HTTP 503 before calling the model. Local development and tests
outside Vercel use an in-memory window when both settings are absent. A 429
includes `Retry-After`.

PostgreSQL shares per-account limits across deployed workers, using separate
keyed identifiers for project AI and invitation sends. The default AI budget
is 12 requests per rolling minute across all projects. Adjust
`PROJECT_AI_PER_MINUTE` only after checking provider capacity and cost.
Invitation sends allow 10 per account per minute and 20 per project per hour.
Acceptance allows 20 attempts per IP per minute. On HTTP 429 follow the retry
delay. If the shared quota store fails, charged actions return HTTP 503.
Check database connectivity and quota table permissions in the
[database guide](database.md#quotas-and-database-readiness) before retrying.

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
checking public links. The scheduled monitor verifies that the live web and API
agree on a valid release SHA, including while a new build awaits promotion or
after a rollback.

The production Vercel build waits for **backend** and **frontend** from **CI**,
and **isolated-staging** from **Deployed smoke tests**, on the exact push to
`main`. It uses the public GitHub Actions API and no credentials. Missing or
unavailable results can be retried for up to ten minutes. Failed workflows and
missing or skipped required jobs block the deployment. Once the checks pass,
Vercel builds and releases both services together. Local builds, preview builds,
and GitHub Actions still use the ordinary build without waiting on Vercel.

If the build is blocked, inspect the checks for that SHA and rerun failed checks
before redeploying the same commit. The **public-links** job verifies the live
site after deployment.

### Browser error reports

When a user selects **Send error report**, search API logs for `Browser report`
and the 12-character support ID prefix. The server assigns a new request ID.
Compare `web_release` and `api_release` before investigating the area and category.
Reports contain fixed categories, no free text, exception strings or URLs.
Treat them as user-submitted signals. Report acceptance uses a separate in-memory
limit of 10 submissions per client per API instance per minute and requires no
database access. The report is in provider logs, subject to their retention.
A support ID confirms acceptance. It does not open a ticket.

### Idea-to-brief tracking

Analytics is off by default. Enable it with `ANALYTICS_ENABLED=true` on the API
and `VITE_ANALYTICS_ENABLED=true` on the frontend build. The API records
homepage views, successful project creation and anonymous onboarding milestones
as `tenor_engagement` events without project IDs or content.

When analytics is enabled, filter API logs for `tenor_idea` and group
`idea_viewed`, `idea_editable_brief_opened` and `idea_brief_started` by public
slug. The middle event requires an editable template after opening it from its
idea page. The last includes drafts started from the `/start` picker that reach
brief review. Compare counts over the same date range; events can include
repeat visits. Prioritize ideas with repeated starts for deeper first-pilot
instructions, acceptance checks and failure cases. Brief content and
identifiable visitor data are absent.

Pilot events use the `tenor_pilot` prefix and a random run code. Count each
milestone once per run and distinguish skipped steps from missing events by
comparing logs with facilitator notes. Events omit session cookies and respect
Global Privacy Control.

## Account security and privacy

The database guide documents schema revisions, row-level security, account
retention and closure semantics. SMTP alert delivery failures are logged as
`Account security alert delivery failed`; inspect provider delivery reports.
Alerts send after the database transaction commits and are not automatically
retried. Confirm MFA and email flows with a disposable account and Mailpit.
Never put setup keys or codes in logs.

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
`Server-Timing` exposes application response time; `SLOW_REQUEST_MS` sets the
slow-request threshold and defaults to 500 ms. Use these alongside database
and connection-pool metrics during load tests. Provider calls remain in the
request path; a durable queue would need explicit job state and retry semantics
that preserve review and execution history.

## Recover safely

For database recovery, data reconciliation and destructive cutover, use the
[database guide](database.md). Confirm the last successful offsite backup
separately from the scheduled synthetic drill.

Pause further releases during an incident. Record the affected SHA and the
last known working deployment. If its database contract still matches, use
Vercel's rollback to restore that deployment. Recheck both probes and run the
public smoke command above. After a rollback, confirm the production domain
points to the intended build and explicitly promote the verified fix if
automatic assignment is paused.

If the previous build cannot read the current schema, pause the rollback and
prepare a compatible forward fix. Avoid automatic database downgrades. Follow
the database guide before any restore or data cutover.
