"""Measure current-requirement reads on a fresh, migrated loopback PostgreSQL database."""

import argparse
import json
import sys
from pathlib import Path
from statistics import median, quantiles
from time import perf_counter

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.config import get_settings  # noqa: E402
from app.db import postgres_url  # noqa: E402
from app.services.requirements import list_current  # noqa: E402

READS = 31
PROJECTS = 21
REQUIREMENTS = 1001
VERSIONS = 3


def seed(connection):
    connection.execute(text("LOCK TABLE users, projects IN SHARE ROW EXCLUSIVE MODE"))
    if connection.scalar(text("SELECT EXISTS (SELECT 1 FROM users)")):
        raise ValueError("Use a freshly migrated disposable database.")
    actor = connection.scalar(
        text("""
        INSERT INTO users (email, hashed_password)
        VALUES ('db-benchmark@example.invalid', 'disabled') RETURNING id
    """)
    )
    connection.execute(
        text("""
        INSERT INTO projects (owner_id, title)
        SELECT :actor, 'Fixture ' || n FROM generate_series(1, :projects) AS n
    """),
        {"actor": actor, "projects": PROJECTS},
    )
    target = connection.scalar(text("SELECT id FROM projects WHERE title = 'Fixture 1'"))
    connection.execute(
        text("""
        INSERT INTO requirements (project_id, key, type)
        SELECT projects.id, 'REQ-' || lpad(n::text, greatest(3, length(n::text)), '0'),
               'functional'
        FROM projects CROSS JOIN LATERAL generate_series(
            1, CASE WHEN projects.id = :target THEN :count ELSE 50 END
        ) AS n
    """),
        {"target": target, "count": REQUIREMENTS},
    )
    connection.execute(
        text("""
        INSERT INTO requirement_versions (requirement_id, version_number, text, provenance)
        SELECT requirements.id, n, 'Synthetic requirement text', 'human'
        FROM requirements CROSS JOIN generate_series(1, :versions) AS n
    """),
        {"versions": VERSIONS},
    )
    connection.execute(text("ANALYZE requirements, requirement_versions"))
    return target


def plan_nodes(node):
    safe_fields = (
        "Node Type",
        "Index Name",
        "Actual Rows",
        "Actual Loops",
        "Shared Hit Blocks",
        "Shared Read Blocks",
    )
    result = {key: node[key] for key in safe_fields if key in node}
    if "Plans" in node:
        result["children"] = [plan_nodes(child) for child in node["Plans"]]
    return result


def measure(connection):
    target = seed(connection)
    connection.execute(text("SET LOCAL statement_timeout = '5s'"))
    timings = []
    queries = []

    def record(_connection, _cursor, statement, parameters, _context, _executemany):
        queries.append((statement, parameters))

    with Session(bind=connection) as session:
        event.listen(connection, "before_cursor_execute", record)
        try:
            rows = list_current(session, target)
        finally:
            event.remove(connection, "before_cursor_execute", record)
        if len(rows) != REQUIREMENTS or len(queries) != 1:
            raise RuntimeError("Expected one query returning all current requirement versions.")
        for _ in range(READS):
            started = perf_counter()
            list_current(session, target)
            timings.append(1000 * (perf_counter() - started))
            session.expunge_all()

    statement, parameters = queries[0]
    explain = connection.exec_driver_sql(
        "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + statement, parameters
    ).scalar_one()[0]
    constraints = connection.execute(
        text("""
        SELECT contype, count(*) FROM pg_constraint
        WHERE convalidated AND connamespace = 'public'::regnamespace
        GROUP BY contype ORDER BY contype
    """)
    ).all()
    return {
        "revision": connection.scalar(text("SELECT version_num FROM alembic_version")),
        "postgres": connection.scalar(text("SHOW server_version")),
        "projects": PROJECTS,
        "target_requirements": REQUIREMENTS,
        "versions_per_requirement": VERSIONS,
        "iterations": READS,
        "median_ms": round(median(timings), 2),
        "p95_ms": round(quantiles(timings, n=100)[94], 2),
        "planning_ms": explain["Planning Time"],
        "sql_execution_ms": explain["Execution Time"],
        "plan": plan_nodes(explain["Plan"]),
        "max_connections": int(connection.scalar(text("SHOW max_connections"))),
        "reserved_connections": int(connection.scalar(text("SHOW superuser_reserved_connections"))),
        "validated_constraints": dict(constraints),
        "public_indexes": connection.scalar(
            text("""
            SELECT count(*) FROM pg_indexes WHERE schemaname = 'public'
        """)
        ),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--disposable", action="store_true", required=True)
    parser.add_argument("--max-p95-ms", type=float)
    options = parser.parse_args()
    settings = get_settings()
    url = postgres_url(settings.database_url)
    if (
        settings.environment != "staging"
        or url.host not in {"127.0.0.1", "::1", "localhost"}
        or url.drivername != "postgresql+psycopg"
        or url.query
        or settings.database_schema is not None
    ):
        parser.error("Use ENVIRONMENT=staging and a fresh direct loopback database.")
    engine = create_engine(url, connect_args={"connect_timeout": 5})
    try:
        with engine.connect() as connection, connection.begin() as transaction:
            connection.execute(text("SET LOCAL statement_timeout = '90s'"))
            connection.execute(text("SET LOCAL lock_timeout = '2s'"))
            report = measure(connection)
            transaction.rollback()
    finally:
        engine.dispose()
    print(json.dumps(report, indent=2))
    if options.max_p95_ms is not None and report["p95_ms"] > options.max_p95_ms:
        raise SystemExit("Current requirement query exceeded the selected p95 budget.")


if __name__ == "__main__":
    main()
