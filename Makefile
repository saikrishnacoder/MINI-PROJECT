PYTHON ?= $(shell command -v python3.12 || command -v python3)
VENV := backend/.venv
PIP := $(VENV)/bin/pip
PYTEST := $(VENV)/bin/pytest
PYTHON_SOURCES := . ../scripts ../eval

.PHONY: install setup lock api web test eval lint format migrate revision clean

install:
	$(PYTHON) -m venv $(VENV)
	$(PIP) install --upgrade pip
	$(PIP) install -r backend/requirements-dev.txt
	cd frontend && npm ci

setup: install
	test -f backend/.env || cp backend/.env.example backend/.env
	docker compose up -d --wait db
	$(MAKE) migrate

lock:
	cd backend && uv lock
	cd backend && uv export --locked --no-dev --no-emit-project --no-hashes -o requirements.txt >/dev/null
	cd backend && uv export --locked --no-emit-project --no-hashes -o requirements-dev.txt >/dev/null

api:
	cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000

web:
	cd frontend && npm run dev

test:
	cd backend && .venv/bin/pytest
	cd frontend && npm run test:run

eval:
	npm ci --prefix eval
	$(VENV)/bin/python eval/dataset.py
	$(VENV)/bin/python eval/run_eval.py

lint:
	cd backend && .venv/bin/ruff check $(PYTHON_SOURCES)
	cd backend && .venv/bin/ruff format --check $(PYTHON_SOURCES)
	cd frontend && npm run api:types -- --check
	cd frontend && npm run typecheck
	cd frontend && npm run lint
	cd frontend && npm run format:check

format:
	cd backend && .venv/bin/ruff check --fix $(PYTHON_SOURCES)
	cd backend && .venv/bin/ruff format $(PYTHON_SOURCES)
	cd frontend && npm run format

migrate:
	cd backend && .venv/bin/alembic upgrade head

revision:
	cd backend && .venv/bin/alembic revision --autogenerate -m "$(m)"

clean:
	rm -rf $(VENV) frontend/node_modules frontend/dist
	find backend -type d -name __pycache__ -prune -exec rm -rf {} +
