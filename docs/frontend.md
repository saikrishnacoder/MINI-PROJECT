# Frontend development and deployment

The React/Vite frontend is served from the public app origin. This guide covers
client configuration, static routing, build checks and browser verification.
For API configuration, operations and deployment verification, see the
[backend guide](backend.md). For migrations, persistent quotas and recovery,
see the [database guide](database.md).

## Configuration and publishing

Set `VITE_SITE_URL` to the public HTTPS origin before `npm run build`. The
frontend build exposes only public settings: `VITE_API_BASE_URL`,
`VITE_ANALYTICS_ENABLED` and `VITE_SITE_URL`. Never put credentials in a
`VITE_*` variable. Configure a separately hosted API with exact HTTPS origins
on the backend and verify the same-site cookie flow.

Builds with a public site URL prerender public pages and generate
`robots.txt` and `sitemap.xml`. Without that URL, the build marks every page
`noindex` and omits the sitemap. After building, run `npm run seo:check` with
the same origin to check metadata, favicon, structured data and sitemap.
Submit `/sitemap.xml` to Google Search Console after publishing.

Configure the static host to serve generated page directories before SPA
fallbacks, return `X-Robots-Tag: noindex` for private and authentication routes,
and preserve HTTP 404 for unknown paths. Route project IDs and recognized
project sections to `app.html`, `/api/*` to FastAPI, and `404.html` with a 404
status for unknown URLs. Keep Vercel rewrites in `vercel.json` and staging
nginx rules in `.github/staging/nginx.conf` aligned.

When adding a project section, update
[`projectSections.js`](../frontend/src/lib/projectSections.js) and
[`AppRoutes.jsx`](../frontend/src/routes/AppRoutes.jsx), then update both host
configurations. Run this focused route and sign-in test:

```sh
cd frontend
npm run test:run -- src/lib/projectSections.test.js src/routes/Navigation.test.jsx
```

Idea links preserve `/start?idea=…` across reloads and can be shared. Keep the
brief schema at `backend/app/schemas/brief.json` available to both builds.

## Checks and accessibility

Use the lockfile for reproducible installs and run the same checks as CI:

```sh
cd frontend
npm ci
npm run api:types -- --check
npm run typecheck
npm run lint
npm run format:check
npm run test:run
npm run build
npm run bundle:check
npm run seo:check
```

The API type check requires backend dependencies. Run it without `--check` only
when intentionally regenerating the declarations after an API schema change.
Check keyboard navigation, narrow screens, reduced motion, and loading, empty,
and error states when changing interactions or layout.

For the full browser smoke test, use a disposable local HTTPS stack and fresh
database. Set `CHROME_BIN` to Chrome or Chromium, `SMOKE_STAGING_URL` to the
loopback HTTPS origin (for example `https://127.0.0.1:8443`) and
`SMOKE_MAILPIT_URL` to the local inbox (for example `http://127.0.0.1:8025`).
Run `npm run browser:check`. This test creates a synthetic account and project,
and checks accessibility, sessions, persistence, sign-out and deployed headers.
The [backend guide](backend.md#release-checks) describes the hosted staging
workflow and production smoke checks.

## Performance budgets

Workspace screens load on demand. The architecture map starts with a lightweight
preview; the 3D view is loaded only when opened. Homepage and brief scenes load
Three.js near the viewport when supported and data saving is off.

After `npm run build`, `npm run bundle:check` enforces CI budgets: entry scripts
and preloads must stay within 135 kB combined gzip, and individual JavaScript
files within 500 kB uncompressed. These are build budgets, not user timing
targets.

## Analytics and error reports

Analytics is off by default. To enable it, set `VITE_ANALYTICS_ENABLED=true`
for the frontend build and `ANALYTICS_ENABLED=true` for the API. Events respect
Global Privacy Control. The backend guide describes event names, log handling
and the privacy characteristics of browser error reports.

**Download diagnostics** keeps a separate file on the user's device. **Send
error report** submits a fixed page category, failure type and frontend release
and returns a support ID; it does not include free-form exception text or a URL.
See [backend error-report operations](backend.md#browser-error-reports) for
support-ID lookup and retention.
