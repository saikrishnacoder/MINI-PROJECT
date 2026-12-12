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
- **Intake** checks extracted source quotes, stores suggestions, and records human adoption or clarification.
- **Baselines** previews and seals B1 against the reviewed scope hash.
- **Architecture** saves reviewed model revisions tied to sealed baselines and projects Mermaid source.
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
npm.cmd install
npm.cmd run dev
```

## Salon demo

1. Create an account and a **Salon Booking** project with AI enabled. The example
   environment uses the deterministic fake provider and needs no API key.
2. In **Intake**, choose **Load salon brief** and then **Extract candidates**.
   Accept the three requirement candidates. Answer the deposit question with
   “Use a 20% deposit.”
3. In **Requirements**, open each requirement's history, edit it to add an
   acceptance criterion, and save a new version. Verify online booking by checking
   for a booking reference, deposits by checking that booking confirmation follows a
   successful deposit, and availability by checking that blocked slots disappear.
4. Confirm each latest version as the project owner. In **Baselines**, review the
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

## Documentation

- `docs/architecture.md` — business, technical, engineering and sequence views

## Licence

Not yet decided.
