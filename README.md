# Tenor

Tenor helps small software teams answer **“If we change this requirement, what do we need to update and retest?”** Teams turn a client brief into requirements, approve a version of the scope, and link it to components and tests. Each change request preserves the impact report and the reviewer’s decision.

[Try the demo](https://tenor-mini-project.vercel.app/demo?hold=15) without an account. A client wants to shorten a waitlist offer from 30 minutes to 15. Follow the links from that requirement to the booking portal, waitlist service and offer store, then see which tests cover expiry and duplicate confirmations.

## What uses AI?

| Feature | What happens |
| --- | --- |
| **Draft my design** on `/start` | Gemini uses the project name and brief to propose a system overview, components and a workflow. You can edit the draft before saving it. |
| **Intake** | A configured model proposes requirements and open questions. Tenor checks quoted evidence against the source brief before reviewers decide what to adopt. |
| **Audit** | A model can flag ambiguous or hard-to-test wording, suggest a rewrite for one requirement version, and identify missing non-functional requirements across a project. Reviewers decide which findings to act on. |
| **Project ideas** | A model suggests follow-on projects based on existing requirements and clarifications. The public [Startup ideas](https://tenor-mini-project.vercel.app/ideas) catalog and guest demo use curated examples. |

Tenor also runs rule-based quality checks. Code follows saved links to calculate change impact, checks release blockers and records approvals. People approve scope and sign off releases. Missing links can leave gaps in the report.

## What can I run locally?

- **Frontend only** — With Node.js 22.13+ and npm, run `cd frontend`, `npm ci` and `npm run dev`. Open [the local demo](http://localhost:5173/demo) to try the waitlist change or browse [Startup ideas](http://localhost:5173/ideas).
- **Full workspace without API keys** — [Start FastAPI, PostgreSQL and the frontend](#running-locally). Choose **Write requirements manually** on `/start`, create a local account and follow the [Salon Booking walkthrough](#project-walkthrough). You can review requirements, seal a baseline, link tests, analyze changes and record decisions. The default `LLM_PROVIDER=fake` simulates provider calls with rules and fixtures. It runs no language model and returns no project-wide audit suggestions.
- **Live AI** — [Configure Gemini or Groq](#environment-variables) for workspace suggestions. **Draft my design** specifically requires Gemini. Live calls send relevant project text to the provider and may incur charges. Use synthetic or approved data and keep keys on the backend.

## How to contribute

- **Improve audit accuracy.** Add a synthetic brief and [matching labels](eval/gold.schema.json) to the [example corpus](eval/examples). Pair a real ambiguity with similar wording that should pass. Run [the evaluation](#evaluation) and report both false positives and missed defects. The 20 bundled briefs share a template. We especially need independently reviewed examples from other domains.
- **Test change impact.** Add a case in [backend tests](backend/tests) where a requirement changes after approval or lacks a test link. Show the expected affected components and coverage gaps, and check that earlier baselines stay intact.
- **Make the workspace easier to navigate.** Try the demo using a keyboard, a narrow screen or reduced motion. Report the route, steps and expected behavior. Include a [frontend regression test](frontend/src/pages/HomePage.test.jsx) with a fix.

Start with a [reproducible issue](https://github.com/saikrishnacoder/MINI-PROJECT/issues) or a focused pull request. Include the [checks you ran](#testing-and-linting). Keep client briefs, credentials and private provider responses out of reports. Tenor is available under the [MIT License](LICENSE).

## Feature reference

- **Account security** includes email verification, password reset and change,
  optional authenticator codes, recovery code replacement, security alerts and a history
  of sign-ins and security changes under **Account**.
- **Account privacy** lets you export your data, clear security history and device
  data, and close your account with an explicit handoff for shared projects.
- **Projects** provides project creation, membership-scoped reads, and role-checked edits.
- **Requirements** assigns per-project IDs, appends versions, and records decisions by authorized reviewers.
- **Audit** runs deterministic quality checks, audits one requirement version with
  AI, and checks the project for missing NFRs. Applying a reviewed EARS rewrite
  appends a new draft version. NFR recommendations stay in the review queue.
- **Intake** checks extracted source quotes, stores suggestions, and records human adoption or clarification.
- **Clarifications** tracks Intake and manually entered questions, links them to
  requirements, and records the answers that unblock baseline sealing.
- **Baselines** seals reviewed scope with an approval and an audit event, verifies
  the SHA-256 digest against stored requirement versions, and compares any two
  verified baselines by requirement key.
- **Architecture** saves reviewed model revisions tied to sealed baselines and projects Mermaid source.
- **Prototype** provides editable screens, inputs and navigation from a reviewed architecture revision. Try the flow in the project and check the approved requirements linked to each screen or still unlinked.
- **Prototype issues** capture the screen as tested and its requirement links. Draft a change from the issue to review affected prototype screens, requirements, components, connections and tests before approval.
- **Apply and retest** seals the approved requirements and carries architecture and the editable prototype forward with updated trace links. After editing the design or workflow as needed, play the saved flow and record the outcome. A passing retest resolves the original issue, and a failed retest keeps it open.
- **Open prototype issues** continue to block release across baselines. Follow a blocker to the original screen to draft a change against the latest scope. If the issue already has an unapplied proposal from an earlier baseline, open that request and redraft it. Previous reviews stay in the history and the new revision needs fresh analysis and approval.
- **Work plan** turns the latest sealed requirements, reviewed architecture and saved prototype into assignable tasks. Project owners can add existing Tenor accounts to the team. Tasks show their source screens, requirements and acceptance criteria, and a new plan retains earlier plans and assignments for reference.
- **Task review and release readiness** lets assignees submit completion evidence for owners or approvers to verify. Approve each linked acceptance criterion or return the task with feedback. Release readiness uses the latest plan and lists incomplete work, open prototype issues, approved changes awaiting application, and unresolved audit or clarification blockers.
- **Release sign-off** lets an owner or approver mark the project released once the latest work plan has cleared all blockers. The release history stores the shipped scope, exact artifact revisions, verified criteria and tasks, review evidence, and the identities of the reviewers and signer.
- **Estimates** saves effort, cost and capacity assumptions for each sealed baseline. It compares the ranges with the project budget and deadline when the inputs support the comparison, and lists missing component or planned test links and open project questions.
- **Trace links and tests** show planned verification coverage by requirement version and architecture revision.
- **Changes and impact** save add, edit, and remove proposals against a sealed baseline and its reviewed architecture revision. Impact reports preserve trace paths, coverage gaps, and optional estimate assumptions. Approval covers one frozen report. Applying it creates a new sealed baseline.
- **Frontend** provides workspace screens for these modules.

## Keyboard navigation and deep links

Press Tab to reach **Skip to content**. In a project, use the grouped sidebar or
open the current section button on narrow screens. Press Ctrl+K (⌘K on Mac) to
search commands and projects. Use the arrow keys to select a result and Enter to
open it. Escape closes the section picker, command search or Copilot and returns
focus to the control you used.

Bookmark an account or project page to return to it after sign-in. Links keep
their query and fragment, including links to a specific revision. Only project
owners see Settings in the sidebar, section picker and command search.

## Stack

| Layer | Choice |
| --- | --- |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL 16, Pydantic v2 |
| Frontend | React 18, Vite, JavaScript with JSDoc, React Router, TanStack Query |
| Tooling | Ruff, pytest, ESLint, Prettier, Vitest, React Testing Library |

## Repository layout

```
backend/    FastAPI application, migrations and tests
frontend/   Vite React single-page application
eval/       Benchmark runner and reference-label schema
.github/    Continuous integration workflows
```

## Prerequisites

- Python 3.12 with venv and pip
- Node.js 22.13 or a newer supported LTS release and npm
- Docker with Compose v2 supporting `--wait`, or a running PostgreSQL 16 instance
- Make for the Linux and macOS shortcuts

## Running locally

From a new checkout on Linux or macOS with Docker running, use:

```bash
git clone https://github.com/saikrishnacoder/MINI-PROJECT.git
cd MINI-PROJECT
make setup
make api
```

In a second terminal in the repository root:

```bash
make web
```

Open [the API health check](http://localhost:8000/api/v1/health) and confirm
`{"status":"ok","service":"tenor-api"}`. Open [the web app](http://localhost:5173/)
and create a local account to exercise the database. The default workspace uses a simulated provider. No key is needed for the manual walkthrough.

`make setup` installs the locked dependencies, copies `backend/.env.example` if
`backend/.env` is absent, waits for the Compose database on port 5432, then runs
`make migrate`. Existing settings are preserved. Check `DATABASE_URL` before
running setup on an existing checkout, since shell variables take precedence
over the file and migrations apply to the configured database.

For an existing PostgreSQL 16 server, skip Compose. Run `make install`, copy
`backend/.env.example` to `backend/.env` if needed and set both database URLs.
Create the application database before running `make migrate`, then start
`make api` and `make web` as above.

To stop the local servers use Ctrl+C in each terminal. Stop the Compose database
with `docker compose stop db`. For later starts run `docker compose up -d --wait db`
and `make migrate` before starting the servers.

### Windows PowerShell

Run from the repository root. Skip the Docker command if using an existing
PostgreSQL database, and update `backend/.env` before applying migrations.

```powershell
# API terminal
docker compose up -d --wait db
Set-Location backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python -m alembic upgrade head
.\.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

```powershell
# Web terminal, from the repository root
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

### First project

Open [Tenor locally](http://localhost:5173/) to watch a change-impact trace and try
a sample project. The guest demo at `/demo` opens with approved requirements, a
sealed baseline, and an impact report for shortening a waitlist offer.
Open [the brief form](http://localhost:5173/start) and choose **Write requirements manually**
for the [key-free walkthrough](#project-walkthrough). Private projects use the `/api`
proxy to the local backend. Once you save a project, its brief is available in Intake.

With Gemini configured, choose **Draft my design** to review a proposed system overview,
components and workflow before signing in. The saved design appears in Overview.

Use **Edit design and workflow** in the trial to revise the design and reorder
its steps. In Overview, **Draft requirements from design** creates editable
requirements with their trial step as the source. Review and seal them, then use
**Draft architecture from trial** to load components and planned tests into the
architecture editor for approval.

Browse **Startup ideas** for public references, basic workflows, and a first pilot.
Each idea opens as an editable brief. In a private workspace, **Project ideas** uses
current requirements and clarifications to suggest follow-on briefs and saves the
latest result. The configured AI provider supplies the suggestions. Local development
with the `fake` provider uses deterministic review-based rules.

## Project walkthrough

1. With the default `fake` provider, open [the brief form](http://localhost:5173/start),
   name the project **Salon Booking** and paste the following brief. Choose
   **Write requirements manually**, then sign in or register to save the project.

   > Customers must be able to book appointments online. Customers must pay a deposit before confirmation. Staff must be able to block unavailable slots. What percentage should the deposit be?

2. In **Intake**, review the saved brief and choose **Extract candidates**.
   Accept the three requirement candidates. In **Clarifications**, link the deposit
   question to the deposit requirement and resolve it with “Use a 20% deposit.”
3. In **Requirements**, open each requirement's history, edit it to add an
   acceptance criterion and rationale, and save a new version. Verify online booking by checking
   for a booking reference, deposits by checking that booking confirmation follows a
   successful deposit, and availability by checking that blocked slots disappear.
4. Confirm each latest version as the project owner or an approver. In **Baselines**, review the
   candidate, choose **Approve and seal B1**, and confirm the dialog. The saved
   baseline retains the reviewed versions, constraints and clarification answer.
5. In **Architecture**, choose **Draft first revision**. Add components such as
   Booking page and Booking service, link each to the sealed booking requirement, and
   add a connection. Add a planned test with a procedure and expected result, then
   select the B1 requirement versions it verifies. Approve and save the revision.
6. Open **Trace links** to see test coverage and gaps across B1. Save a second
   architecture revision to add coverage, then select Revision 1 to inspect the
   original links and its business and technical Mermaid source.
7. Open **Change requests** and draft **WhatsApp appointment reminders**. Add an
   opt-in reminder requirement and its acceptance criterion. Select the booking
   requirement as related scope. Optionally enter low, expected, and high effort
   hours, the labor rate, and any external costs.
8. Save the draft and choose **Analyze impact**. Review the component, connection,
   and planned test paths and the coverage gap for the addition. Choose **Approve
   analyzed change**, then **Apply and seal B2** as an approver. The **Baselines**
   screen shows the B2 diff and links back to the exact approved impact report.

Impact analysis follows reviewed links. A connection points from a consumer to
its dependency. Impact can travel in the reverse direction when a dependency
needs review. Related paths for additions come from the scope selected by the
requester. An elapsed-time estimate uses the weekly capacity provided and reflects
planning effort.

## Make targets

| Target | Action |
| --- | --- |
| `make setup` | Install dependencies, prepare local settings, start PostgreSQL and migrate |
| `make lock` | Refresh Python lock and installation exports with uv |
| `make install` | Create the backend virtualenv, install Python and Node dependencies |
| `make api` | Run the FastAPI app with reload on port 8000 |
| `make web` | Run the Vite dev server on port 5173 |
| `make test` | Run pytest and Vitest |
| `make eval` | Validate the benchmark and run it against Tenor's services |
| `make lint` | Run Ruff, ESLint and the Prettier format check |
| `make format` | Apply Ruff and Prettier formatting |
| `make migrate` | Apply Alembic migrations |
| `make revision m="..."` | Generate an Alembic revision |

## Dependency updates

Edit Python dependencies in `backend/pyproject.toml`. Run `make lock` using uv 0.13.9
to refresh `uv.lock` and both pip exports. For intentional upgrades, run
`uv lock --upgrade-package PACKAGE` inside `backend` first. Commit all three
generated files with the manifest. CI verifies the exports and runs the pip
installation used by contributors. Use `npm ci` for reproducible frontend builds.

## Frontend type checks

Run `npm run typecheck` in `frontend` to check production JS and JSX with TypeScript.
The existing sample workflow and impact modules also run under strict mode. The
broader check allows implicit types while we add annotations to existing code.
After changing FastAPI schemas, run `npm run api:types` in `frontend` with the
backend dependencies installed. CI checks the generated declarations for drift.

## Testing and linting

```bash
make test
make lint
```

Pytest accepts a local PostgreSQL database ending in `_test` that differs from the
application database. Set `TEST_DATABASE_URL` in the environment or `backend/.env`,
or omit it to derive the name from `DATABASE_URL`. Use a direct connection without
query parameters. The default Compose role can create the database on first use.
For a restricted role, provision the database first and grant it schema creation.
Each run migrates and cleans up its own randomly named schema. Existing tables
outside that schema are left alone.

## Evaluation

The benchmark exercises Tenor's intake, audit, baseline, architecture, trace and
change services. A clean checkout runs [20 synthetic examples](eval/examples/briefs)
against their [reference labels](eval/examples/gold). See the [offline results](eval/examples/summary.md)
for precision, recall, F1, impact, agreement and timing. These are provisional,
template-based fixtures with three workflow steps, one export requirement and a
reviewer confirmation change. They exercise the pipeline and have no independent
human labels. The offline provider uses rules. Assess live model quality separately.

To use your own corpus instead, supply local Markdown briefs in `eval/briefs/` and matching JSON
reference labels in `eval/gold/`. Use the same filename stem for each pair and
follow `eval/gold.schema.json` for the labels. The runner repeats each brief three
times by default. If either local directory exists, both must be populated. Git ignores the local input directories and `eval/results/`.

Start local PostgreSQL first. The runner reads `backend/.env` or environment variables
and uses a newly created database for each run. The local PostgreSQL role needs
permission to create that database. The runner drops it when finished.

Run `make eval` on Linux or macOS. On Windows, run these commands from the repository root.

```powershell
npm.cmd ci --prefix eval
.\backend\.venv\Scripts\python.exe eval/dataset.py
.\backend\.venv\Scripts\python.exe -X utf8 eval/run_eval.py
```

The default provider is `fake`. With a live provider configured, pass
`--provider configured --output <directory>` to send the synthetic inputs to that provider.
Pass `--examples` to either `eval/dataset.py` or `eval/run_eval.py` to use only the
20 bundled synthetic cases even when local briefs exist. For a single offline pass,
run `python eval/run_eval.py --examples --repeats 1 --output eval/results/examples`.

To benchmark GPT-OSS 20B through Groq, add `GROQ_API_KEY` to the backend environment and
run `eval/run_eval.py --provider groq --repeats 1 --output eval/results/groq`.
For Gemini, add `GEMINI_API_KEY` and run
`eval/run_eval.py --provider gemini --repeats 1 --output eval/results/gemini`.
These runs check connectivity and retry a short provider quota wait once per call.
Use `--case <filename-stem> --repeats 1 --output <directory>` for a shorter run.
After changing the label schema, run `eval/dataset.py --write-schema` with the backend
Python interpreter. Use `eval/report.py` to summarize the saved observations.

The runner writes `summary.md`, `results.csv`, and `details.json` to the output
directory. It scores intake source spans, labelled audit defects, architecture and
test links, change impact, baseline integrity, Mermaid syntax, and repeatability.

## Disaster recovery

Run `python scripts/recovery.py drill` with the backend dependencies, PostgreSQL 17
tools and age installed. The scheduled drill encrypts a synthetic snapshot, restores
it into a fresh cluster and verifies project history. Production backup storage
requires separate configuration. See the [recovery runbook](docs/recovery.md)
for setup, restoration, incident roles and cutover checks.

## Environment variables

See the [production runbook](docs/production.md) for readiness checks,
release verification, incidents and rollback.

`backend/.env.example` lists the variables the application reads. Copy it to
`backend/.env`; never commit the real file.

Set `LLM_PROVIDER=groq` and `GROQ_API_KEY` in the backend environment to use GPT-OSS 20B.
Set `LLM_PROVIDER=gemini` and `GEMINI_API_KEY` to use Gemini 3.1 Flash-Lite.
Use `LLM_MODEL` to select a different Gemini model.
Restart the API after changing its environment. Keep the key on the backend and in hosting secrets.

Project founders can invite teammates and assign roles from **Team**. Founders edit the
brief. Requirements analysts and founders refine requirements. Developers own architecture,
trace links, and test results. Founders and client approvers can return a baseline with
comments, seal reviewed scope, and decide and apply analyzed changes. Any project member
can submit a change proposal and comment on changes. Existing editor accounts retain
requirements access. Assign the developer role to teammates who own technical work.

Founders can cancel pending invitations or remove a teammate from **Team**.
Removing someone ends their membership and invalidates their invitation links
for that project. Open assignments become available for reassignment. Submitted
work keeps its review history. If a reviewer requests changes after the author
leaves, the task becomes unassigned. Revoke any shared prototype links separately.

### Account security and email

Staging and production require SMTP for registration, email verification and password
recovery. Development and tests without SMTP verify new accounts automatically.
Use a local inbox such as Mailpit to exercise email flows. Verification and reset
codes expire in 15 minutes and can be requested once a minute per purpose.

Run `alembic upgrade head` before deploying. Upgrading from a version before
`0032_account_security` ends old sessions. Existing users sign in with their usual
password and select **Send verification code** to confirm their address once.
Revision `0033_account_activity` preserves existing sessions. Password resets and
changes end all sessions. **Account** lists active sessions and lets users revoke them.

With two-step verification enabled, sign-in and password changes or resets also
require an authenticator code or one of eight single-use recovery codes. Save the
codes when shown and keep them separate from the authenticator device.
To replace the set, select **Account → Replace recovery codes** and enter the
current password and a fresh six-digit authenticator code. This keeps MFA enabled,
revokes the old set and signs out all other sessions. The new codes appear once.

**Recent security activity** shows the last 20 successful actions, newest first.
Tenor emails you when a sign-in has a browser and platform label absent from the
recent sign-ins, including the first recorded sign-in. API tokens share a single
label. Two devices using the same browser and platform can share a label too.
Tenor also sends an alert after a password change or reset, MFA enrollment or
removal, recovery code use or replacement. Review unfamiliar activity in **Account**.
Change your password to end every session if you suspect unauthorized access.

Under **Account and privacy**, **Download account data** creates a private JSON file.
It includes the account profile, saved map, recent activity, active device labels and
dates, invitation metadata, current project details and your contributions. It omits
sign-in secrets, browser drafts and device settings. Keep the file somewhere safe.
**Clear security history** removes earlier events and records the clearance.
**Clear data on this device** also removes saved preferences shared across accounts
in the same browser. Close other tabs to remove their session drafts.

**Review account deletion** shows which projects you will leave, transfer or archive.
Select a verified teammate for each shared project you own. Solo projects are archived
without member or guest access. Confirm with your password, a second factor if enabled
and the word `DELETE`. This is irreversible. Project history and a disabled ID remain.
See [the retention details](docs/production.md#account-privacy-and-retention).

For account and invitation emails, set `INVITATION_SITE_URL` to the public app origin and configure
`INVITATION_FROM`, `INVITATION_SMTP_HOST` and `INVITATION_SMTP_PORT` on the backend.
STARTTLS is enabled by default. Put `INVITATION_SMTP_USER` and
`INVITATION_SMTP_PASSWORD` in backend secrets if the mail server requires authentication.
In local development without SMTP, the owner receives a link to share privately. Recipients have seven days
to accept using the invited email address. With SMTP configured, task assignments and
analyzed changes that affect a developer’s assigned work send links to the relevant item.

For a production deployment, set `ENVIRONMENT=production`, use HTTPS, and
generate a unique JWT signing secret. The backend defaults to production mode
and requires a configured live AI provider; `fake` is for local development
and explicitly configured isolated non-production environments only. Serve the API through the web
origin, or configure the exact trusted frontend origins in `CORS_ORIGINS`. The
browser session uses an HttpOnly, SameSite=Strict cookie with a 30-minute
default lifetime. Production sets the Secure flag. Keep provider credentials
in backend secret storage. The frontend build exposes the public
`VITE_API_BASE_URL`, `VITE_ANALYTICS_ENABLED`, and `VITE_SITE_URL` settings.

The guest design form and `POST /api/v1/trial/design` use the same rules in
`backend/app/schemas/brief.json`. Keep that file available to both builds.
After trimming, the project name must contain 3–80 characters and the brief
40–5,000 characters. Invalid input returns HTTP 400 before any Gemini call.

Apply the database migrations before deploying. The guest design quota uses
Postgres by default in production. To use Upstash instead, set both
`UPSTASH_REDIS_REST_URL` (HTTPS) and `UPSTASH_REDIS_REST_TOKEN` (write access)
in the API environment. Keep the token out of Vite variables.
The limit is five requests per client IP in a rolling 60-second window,
including invalid submissions. HTTP 429 includes a `Retry-After` delay.
Vercel uses its platform forwarding header. Other hosts use the ASGI client
address, so configure the server to trust only your reverse proxy.

A partial Upstash configuration or an unavailable quota store returns HTTP 503
before calling Gemini. Local development and tests outside Vercel use an
in-memory window when both Upstash settings are absent. **Write requirements
manually** preserves the brief and opens the Requirements editor after you save
the project, without calling Gemini.

Authentication endpoints share a rolling per-client limit across workers.
The default is 30 attempts per minute. Deployed instances use PostgreSQL for
authentication, prototype and map limits even when Upstash handles guest
designs. Each limit has its own key in the existing `trial_quotas` table.
A quota store failure returns HTTP 503 with a retry delay. Optional analytics
uses a separate per-worker limit. Keep PostgreSQL on a private network and
provision a least-privilege runtime role, with a separate role for migrations. When real AI providers are enabled,
project content used in a prompt is sent to the configured provider.

Each signed-in account can start 12 project AI requests per minute by default
(`PROJECT_AI_PER_MINUTE`, range 1–120). Intake, AI tasks and AI audits share
this limit across projects. Invitations have separate limits of 10 sends per
account per minute, 20 per project per hour and 20 acceptance attempts per
client IP per minute. Cancelling an invitation preserves its hourly count.
See the [production runbook](docs/production.md#api-limits-and-team-access) for
request sizes, access changes and daily dependency audits.

Configure the frontend host to serve the SPA on valid deep links and return
`X-Robots-Tag: noindex` on private and authentication routes. Run the frontend lint,
tests and production build. Check keyboard navigation, narrow screens, reduced motion,
and loading, empty, and error states.

Set `VITE_SITE_URL` to Tenor's public HTTPS origin before running `npm run build`.
The build renders the public pages into HTML and generates `robots.txt` and `sitemap.xml`.
Builds without a public origin use `noindex` for every page and omit the sitemap.
Run `npm run seo:check` from `frontend` after the build with the same origin setting
to check the generated page metadata, favicon, structured data, and sitemap.
The brief form is available at `/start`. Idea links keep their
`/start?idea=…` URLs so a chosen brief survives a reload and can be shared.
Serve the generated page directories first. Route project IDs and recognized
project sections to `app.html`, route `/api/*` to FastAPI, and serve `404.html`
with HTTP 404 for unknown paths. Submit `/sitemap.xml` in Google Search Console
after publishing the site.

When adding a section, update [the section list](frontend/src/lib/projectSections.js)
and [the page mapping](frontend/src/routes/AppRoutes.jsx). Match the project
route in `vercel.json` and `.github/staging/nginx.conf`. Run
`npm run test:run -- src/lib/projectSections.test.js src/routes/Navigation.test.jsx`
from `frontend` to check the routing rules and sign-in flow.

Analytics is off by default. To enable it, set `VITE_ANALYTICS_ENABLED=true` on
the frontend build and `ANALYTICS_ENABLED=true` on the API. The API records
homepage views, successful project creations, and anonymous onboarding milestones
as named `tenor_engagement` log entries. These events do not include project IDs or
project content and respect Global Privacy Control.

### Production reliability

[Production uptime](https://github.com/saikrishnacoder/MINI-PROJECT/actions/workflows/production-monitor.yml)
checks the homepage, its JavaScript entry file, API liveness, database readiness and
the signed-out account boundary every 30 minutes. It also compares the live web
and API revisions with `main`. To check an intended deployment from its checkout, run

```sh
python3 scripts/monitor.py https://tenor-mini-project.vercel.app --expect-sha "$(git rev-parse HEAD)"
```

A failed page offers **Send error report**. This sends the page category, failure
type and frontend release to Tenor and returns a support ID. **Download diagnostics**
keeps a separate file on the device. See the [operations guide](docs/production.md)
for alert delivery, thresholds and how to find a report.

### Deployed smoke tests

A push to `main` runs isolated staging on a GitHub-hosted runner, as does a
manual run of **Deployed smoke tests** on `main`. The job builds the frontend,
migrates a fresh PostgreSQL database, serves the site over loopback HTTPS,
and uses Chrome to test accessibility, secure sessions, project creation,
persistence and sign-out across tabs. It also runs three synthetic roles
through the approval workflow with a disposable Mailpit inbox. It uses no
live AI, user accounts or production credentials. The runner discards the
test data when the job finishes.

`python scripts/smoke.py https://tenor-mini-project.vercel.app` checks
API liveness and readiness, public pages, every idea deep link in prerendered
HTML, and the branded HTTP 404. GitHub Actions runs it when a production
deployment reports success.

For the signed-in workflow, configure the GitHub `staging` environment with an
HTTPS `SMOKE_STAGING_URL` and three pre-verified accounts without MFA. Set `SMOKE_OWNER_EMAIL`,
`SMOKE_DEVELOPER_EMAIL`, `SMOKE_APPROVER_EMAIL`, and a matching `*_PASSWORD` secret
for each role. Dispatch **Deployed smoke tests** from `main` with the staging
workflow enabled. Use a disposable database and dedicated smoke accounts. Route
staging SMTP mail to a dedicated Mailpit instance and set
`SMOKE_MAILPIT_URL` to its HTTPS API origin. If the inbox uses Basic authentication,
set `SMOKE_MAILPIT_USERNAME` and `SMOKE_MAILPIT_PASSWORD` as staging secrets.
Set `INVITATION_SITE_URL` on the staging API to the same origin as `SMOKE_STAGING_URL`.
The smoke accepts fresh messages addressed to the developer and approver and
leaves messages in the inbox for inspection. The GitHub staging workflow requires
SMTP delivery. For a local development server without SMTP, run the script with
`--workflow` alone to use invitation codes returned directly by the API.

An external signed-in staging run retains a synthetic project for inspection. The checks exercise cookie
sign-in, invitations, approval role checks, B1, impact review, B2, prototype
revision, and a recorded retest. The public check uses read-only requests and
requires no accounts.

### Idea-to-brief tracking

With analytics enabled, filter the API log for `tenor_idea` and group the
`idea_viewed`, `idea_editable_brief_opened`, and `idea_brief_started` events by
public slug. The middle event requires an editable template after opening it from
its idea page. The last also includes drafts that originated in the `/start`
picker and reached the brief review. Compare counts over the same date range,
then prioritize ideas with repeated starts for deeper first-pilot instructions,
acceptance checks, and failure cases. Counts are events and can include repeat
visits. Brief contents and identifiable visitor data are absent from these events.

## Observed client-change pilot

Recruit five people who own scope decisions for paid client work, such as agency
owners, delivery leads, or product leads. Run one 30-minute session per person.
Use a pilot environment with both analytics flags enabled. Generate one random
UUID v4 per session and open `/demo?pilot=<uuid>` in a fresh browser tab. Keep the
participant in that tab and use a separate browser profile for the facilitator.
Keep the run codes beside P01–P05 in the scorecard. Ask for consent to observe
and collect the listed milestone names before opening the link. Use the fictional
brief below and take notes without client material or personal information.

Read this same prompt to everyone:

> A client runs a booking service. When a slot frees up, the first person on the
> waitlist is offered it and has 30 minutes to accept. Unclaimed slots go to the
> next person, and a slot can only be booked once. The client wants to shorten
> the hold to 15 minutes. First, use the sample to see what the request affects.
> Then set up the original 30-minute agreement in a Tenor project. Review the
> requested change, decide whether it is ready, and prepare something you would
> send back to the client. You can think aloud as you work.

Let the participant work without navigation hints. If asked for help, first ask
“What would you try next?” Mark any instructions you later give as coaching,
with the step and elapsed time. Use the same three-minute stall threshold across
sessions. Once the participant seals B1 and initiates the developer handoff,
the facilitator plays the developer using a separate account: link the approved
hold requirement to the booking portal, waitlist service, and offer store, and
link tests for expired offers and one-time confirmation. Record the handoff wait
separately. Treat that role handoff as part of the exercise. Count a hint to find
or request the handoff as coaching. Complete the pilot when the participant
records a decision on the real impact report and finds the shareable summary.
Ask “Would you send this as it is? To whom, and what would you change first?”

Record a checkpoint or screen, elapsed time, and what the participant expected
for each visible stall, wrong turn, or request for help. Fill in one row per run.

| Run | Buyer role | Completed without coaching? | Hesitation and time | Coaching and handoff wait | Would share as-is? Why? |
| --- | --- | --- | --- | --- | --- |
| P01 | | | | | |
| P02 | | | | | |
| P03 | | | | | |
| P04 | | | | | |
| P05 | | | | | |

Filter the API logs for `tenor_pilot` and the run code. Count each milestone once
per run. Compare the funnel against the observer’s notes and distinguish a
missing event from a step the participant skipped. Report uncoached completions
and willingness to share as counts out of five, with recurring friction and the
next change to try.

| Event | Checkpoint |
| --- | --- |
| `pilot_demo_opened` | Pilot link opened |
| `pilot_demo_toggled` | Switched the demo to 15 minutes |
| `pilot_project_created` | First project saved successfully |
| `pilot_first_baseline_sealed` | B1 sealed successfully |
| `pilot_first_impact_opened` | First real impact report opened |
| `pilot_first_impact_reviewed` | First approval or rejection successfully recorded |
| `pilot_change_summary_copied` | Copy button successfully wrote the reviewed summary to the clipboard |

Pilot events contain a fixed event name and the random run code. The browser
keeps the first project ID in the tab to match later steps. Analytics requests
omit session cookies and follow Global Privacy Control. Capture manual copying,
coaching, and willingness to share in the observation notes.

## Performance

The browser loads workspace screens on demand. The architecture map shows a
lightweight preview until the visitor opens the 3D view. Homepage and brief
scenes load Three.js near the viewport when the device supports it and
data saving is off. After `npm run build` in `frontend`, run `npm run bundle:check`.
CI limits entry scripts and preloads to 135 kB combined gzip and individual JS
files to 500 kB uncompressed. These are build budgets, not user timing metrics.

The project workspace requests 25 projects per page from
`GET /api/v1/projects/page` and only fetches the next page when requested.
The existing `GET /api/v1/projects` response remains available to API clients.
Apply migration `0015_list_indexes` as part of the normal release workflow.

API responses expose application response time through `Server-Timing`.
Server logs record slow requests and 5xx responses by route template.
`SLOW_REQUEST_MS` sets the slow-request threshold and defaults to 500 ms.
Use these timings alongside database and connection-pool metrics during
a load test. AI runs still wait for providers in the request. Moving those
runs to a durable worker queue requires a job status API and retry semantics
that preserve the existing review and execution history.

## Code map

FastAPI routes in `backend/app/api/routes/` check project membership and roles.
Services in `backend/app/services/` handle requirement versions, baseline sealing,
deterministic change impact, and releases. PostgreSQL triggers protect sealed records.
The provider client in `backend/app/ai/client.py` handles model calls, and
`backend/app/ai/runner.py` validates output before it reaches the review workflow.

The React workspace uses shared form, dialog, and table components in
`frontend/src/components/`, theme tokens in `frontend/src/styles/tokens.css`,
and the API client in `frontend/src/api/client.js`. The project architecture
map uses the reviewed revision for components and links and keeps layout positions
in the browser. The map at `/product` can also be saved to an account.

## License

Tenor is licensed under the [MIT License](LICENSE). You may use, modify and distribute Tenor, including for commercial purposes. Include the copyright and permission notices in all copies or substantial portions of the software.
