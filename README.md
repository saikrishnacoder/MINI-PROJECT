# Tenor

Requirements governance and change-impact workspace for small software projects.

## Overview

Tenor turns an informal client request into audited requirements, freezes what was
approved as a baseline, links requirements to architecture and tests, and shows what a
change affects before anyone approves it. AI suggests; deterministic code calculates and
records; humans approve.

This repository currently contains the runnable skeleton only. No feature module is
implemented yet.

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
make api    # http://localhost:8000/health
make web    # http://localhost:5173
```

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

## Environment variables

`backend/.env.example` lists the variables the application reads. Copy it to
`backend/.env`; never commit the real file.

## Documentation

- `docs/architecture.md` — business, technical, engineering and sequence views

## Licence

Not yet decided.
