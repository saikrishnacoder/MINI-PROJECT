# Tenor

Requirements governance and change-impact workspace for small software projects.

## Overview

Tenor turns an informal client request into audited requirements, freezes what was
approved as a baseline, links requirements to architecture and tests, and shows what a
change affects before anyone approves it. AI suggests; deterministic code calculates and
records; humans approve.

The current workflow takes a brief through intake, requirements review, a sealed
baseline, reviewed architecture, and controlled changes to the approved scope.

- **Auth** provides registration, login, and authenticated project access.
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
- **Work plan** turns the latest sealed requirements, reviewed architecture and saved prototype into assignable tasks. Project owners can add existing Tenor accounts to the team. Tasks show their source screens, requirements and acceptance criteria, and a new plan retains earlier plans and assignments for reference.
- **Task review and release readiness** lets assignees submit completion evidence for owners or approvers to verify. Approve each linked acceptance criterion or return the task with feedback. Release readiness uses the latest plan and lists incomplete work, open prototype issues, approved changes awaiting application, and unresolved audit or clarification blockers.
- **Release sign-off** lets an owner or approver mark the project released once the latest work plan has cleared all blockers. The release history stores the shipped scope, exact artifact revisions, verified criteria and tasks, review evidence, and the identities of the reviewers and signer.
- **Estimates** saves effort, cost and capacity assumptions for each sealed baseline. It compares the ranges with the project budget and deadline when the inputs support the comparison, and lists missing component or planned test links and open project questions.
- **Trace links and tests** show planned verification coverage by requirement version and architecture revision.
- **Changes and impact** save add, edit, and remove proposals against a sealed baseline and its reviewed architecture revision. Impact reports preserve trace paths, coverage gaps, and optional estimate assumptions. Approval covers one frozen report. Applying it creates a new sealed baseline.
- **Frontend** provides workspace screens for these modules.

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
eval/       Evaluation dataset and scripts (empty for now)
docs/       Architecture and design documents
.github/    Continuous integration workflows
```

## Prerequisites

- Python 3.12
- Node.js 20 or newer
- PostgreSQL 16, for the database-backed phases

## Setup

```bash
make install
cp backend/.env.example backend/.env
```

## Running locally

```bash
make api    # http://localhost:8000/api/v1/health
make web    # http://localhost:5173
```

On Windows, start PostgreSQL with `docker compose up -d db` from the repository root
or configure `backend/.env` for an existing PostgreSQL 16 instance. The following
commands use PowerShell and Python 3.12.

```powershell
# API terminal, from the repository root
Set-Location backend
Copy-Item .env.example .env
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

Open [Tenor locally](http://localhost:5173/) to write a project brief. Use **Try the
brief review** to explore a system overview, proposed components, and a clickable
workflow based on actions in your brief. You can add scope notes before signing in.
The private project opens the saved design in Overview and the reviewed brief is
ready in Intake. Private projects use the `/api` proxy to the local backend.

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

1. Start a **Salon Booking** project with a brief that covers online appointments,
   deposits, and staff availability. Try the brief review, then sign in or register
   to create the project.
   The example environment uses the deterministic fake provider and needs no API key.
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
| `make install` | Create the backend virtualenv, install Python and Node dependencies |
| `make api` | Run the FastAPI app with reload on port 8000 |
| `make web` | Run the Vite dev server on port 5173 |
| `make test` | Run pytest and Vitest |
| `make lint` | Run Ruff, ESLint and the Prettier format check |
| `make format` | Apply Ruff and Prettier formatting |
| `make migrate` | Apply Alembic migrations |
| `make revision m="..."` | Generate an Alembic revision |

## Testing and linting

```bash
make test
make lint
```

The backend suite needs two disposable PostgreSQL databases. Alembic must be at head
on `DATABASE_URL` before the run. The integration fixtures recreate the schema on
`TEST_DATABASE_URL`, so use a separate database for it. With the default Compose
setup, create it once with `docker compose exec db createdb -U tenor tenor_test`.

## Environment variables

`backend/.env.example` lists the variables the application reads. Copy it to
`backend/.env`; never commit the real file.

For a production deployment, set `ENVIRONMENT=production`, use HTTPS, and
generate a unique JWT signing secret. Serve `/api/v1` through the web origin
or configure the exact trusted frontend origins in `CORS_ORIGINS`. The
browser session uses an HttpOnly, SameSite=Strict cookie with a 30-minute
default lifetime. Production sets the Secure flag. Keep provider credentials
in backend secret storage. The frontend build exposes only the public
`VITE_API_BASE_URL` and `VITE_ANALYTICS_ENABLED` settings.

The authentication rate limit counts requests per client IP and API worker.
For a multi-worker deployment, enforce a shared limit at the reverse proxy
or gateway and only trust forwarding headers from that proxy. Keep
PostgreSQL on a private network and provision a least-privilege runtime role,
with a separate role for migrations. When real AI providers are enabled,
project content used in a prompt is sent to the configured provider.

## Performance

The browser loads workspace screens on demand. The landing illustration
uses a CSS preview while the Three.js scene loads when it enters the
viewport. Browsers that request data savings keep the CSS version.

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

## Documentation

- [Architecture](docs/architecture.md) covers the product, technical design and sequence diagrams.
- [Frontend conventions and publishing](docs/frontend.md) covers shared components, accessibility checks, search metadata and optional analytics.

## Licence

Not yet decided.
