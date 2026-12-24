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
   enforce secure cookies even if the environment name is missing. Same-origin
   hosting needs no CORS entries. If the frontend runs separately, configure
   exact trusted HTTPS origins and verify the same-site cookie flow. Set the
   public `VITE_SITE_URL` for the build. Keep credentials out of `VITE_*`.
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
   Confirm the public-links job, or run the following read-only check.

```sh
python3 scripts/smoke.py https://tenor-mini-project.vercel.app
```

The browser test intentionally accepts only a loopback HTTPS origin. To repeat it
on a disposable local stack, set `CHROME_BIN` to the Chrome or Chromium executable,
set `SMOKE_STAGING_URL` to the stack origin (for example `https://127.0.0.1:8443`)
and `SMOKE_MAILPIT_URL` to the local inbox (for example `http://127.0.0.1:8025`).
Then run `npm run browser:check` from `frontend`. Use a fresh database. The test
creates a synthetic account and a project. It checks the deployed response
headers against `vercel.json`. Keep the staging nginx rules in sync.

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
Configure external availability monitoring for both probes and alerts for
sustained 5xx responses, latency, pool exhaustion and failed backups. Route
alerts to the responsible operator and test delivery before onboarding users.

## Recover safely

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
