#!/usr/bin/env python3
"""Exercise a Tenor logical backup in a fresh PostgreSQL instance. See docs/database.md."""

import argparse
import os
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

import backup_verify
import psycopg
from alembic.config import Config
from alembic.script import ScriptDirectory
from backup_bundle import DUMP, MANIFEST, seal, unseal, validate_recipient
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict
from sqlalchemy import create_engine, select, text
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session

BACKEND = Path(__file__).resolve().parents[1] / "backend"
# Session credentials, short-lived email challenges and IP quota counters expire on recovery.
TRANSIENT = ("auth_sessions", "auth_codes", "trial_quotas")
DB = "tenor_drill"
OWNER = "drill_owner"


class Failure(Exception):
    """Only fixed, non-sensitive diagnostic messages are safe to log."""


def require(condition, message):
    if not condition:
        raise Failure(message)


def run(*command, env, timeout=120, stdout=subprocess.DEVNULL):
    try:
        return subprocess.run(
            command,
            env=env,
            check=True,
            stdin=subprocess.DEVNULL,
            stdout=stdout,
            stderr=subprocess.DEVNULL,
            timeout=timeout,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        raise Failure(f"{Path(command[0]).name} failed or timed out") from exc


def clean_env():
    # Do not inherit PGHOST, PGOPTIONS, service files or a real application URL.
    return {
        "PATH": os.environ["PATH"],
        "LC_ALL": "C",
        "PGCONNECT_TIMEOUT": "10",
        "PGPASSFILE": os.devnull,
    }


@contextmanager
def sandbox():
    """Only a private Unix socket, no TCP listener or caller-supplied restore URL."""
    with tempfile.TemporaryDirectory(prefix="tenor-pg-", dir="/tmp") as tmp:
        data = Path(tmp) / "data"
        env = clean_env()
        run(
            "initdb",
            "-D",
            data,
            "-U",
            "postgres",
            "--auth-local=trust",
            "--auth-host=reject",
            "--no-locale",
            "--encoding=UTF8",
            env=env,
        )
        with (data / "postgresql.conf").open("a") as config:
            config.write(f"\nlisten_addresses = ''\nunix_socket_directories = '{tmp}'\n")
        run(
            "pg_ctl",
            "-D",
            data,
            "-w",
            "-l",
            Path(tmp) / "postgres.log",
            "start",
            env=env,
        )
        try:
            with psycopg.connect(
                host=tmp, dbname="postgres", user="postgres", port=5432, autocommit=True
            ) as admin:
                admin.execute("CREATE ROLE drill_owner LOGIN NOSUPERUSER")
                admin.execute("CREATE ROLE tenor_runtime LOGIN NOSUPERUSER")
                admin.execute("CREATE DATABASE tenor_drill OWNER drill_owner TEMPLATE template0")
            yield {"host": tmp, "port": "5432", "user": OWNER, "dbname": DB}
        finally:
            run("pg_ctl", "-D", data, "-w", "-m", "fast", "stop", env=env)


def pg_env(options):
    return {
        **clean_env(),
        **{("PGDATABASE" if k == "dbname" else "PG" + k.upper()): v for k, v in options.items()},
    }


def production_source():
    # A direct or session-mode TLS connection is needed for snapshot sharing.
    value = os.environ.get("TENOR_BACKUP_DATABASE_URL", "")
    require(value.startswith("postgresql://"), "Missing TENOR_BACKUP_DATABASE_URL")
    config = conninfo_to_dict(value)
    allowed = {"host", "port", "user", "password", "dbname", "sslmode", "sslrootcert"}
    require(
        config.keys() <= allowed
        and all(config.get(k) for k in ("host", "user", "password", "dbname"))
        and config.get("port", "5432") == "5432"
        and config.get("sslmode") == "verify-full"
        and not config["host"].startswith("/")
        and "," not in config["host"],
        "Use a direct PostgreSQL TLS URL with sslmode=verify-full on port 5432",
    )
    return {"port": "5432", "sslrootcert": "system", **config}


def head():
    config = Config()
    config.set_main_option("script_location", str(BACKEND / "migrations"))
    return ScriptDirectory.from_config(config).get_current_head()


def snapshot_tables(connection):
    version = connection.execute("SELECT version_num FROM tenor.alembic_version").fetchall()
    require(version == [(head(),)], "Migration revision differs from this checkout")
    tables = connection.execute(
        "SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname='tenor' ORDER BY tablename"
    ).fetchall()
    from app.models import Base

    expected = set(Base.metadata.tables) | {"alembic_version"}
    require(
        {row[0] for row in tables} == expected,
        "Unexpected or missing application tables",
    )
    return [row[0] for row in tables]


def inventory(connection):
    return {
        table: connection.execute(
            sql.SQL("SELECT count(*) FROM tenor.{}").format(sql.Identifier(table))
        ).fetchone()[0]
        for table in snapshot_tables(connection)
    }


def preflight(source):
    """Verify the backup connection without exporting application rows."""
    with psycopg.connect(**source, connect_timeout=10) as connection:
        connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        connection.execute("SET LOCAL row_security=off")
        connection.execute("SET LOCAL statement_timeout='10s'")
        tables = snapshot_tables(connection)
        for table in tables:
            # PostgreSQL still checks privileges and row-level security with LIMIT 0.
            connection.execute(
                sql.SQL("SELECT 1 FROM tenor.{} LIMIT 0").format(sql.Identifier(table))
            )
        connection.execute("SELECT pg_export_snapshot()")
    print(f"Backup preflight passed for {len(tables)} tables at {head()}.")


def capture(source, directory):
    """Share one repeatable-read snapshot between row counts and pg_dump."""
    directory.mkdir(mode=0o700)
    archive = directory / DUMP
    with psycopg.connect(**source, connect_timeout=10) as connection:
        connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        connection.execute("SET LOCAL row_security=off")
        connection.execute("SET LOCAL statement_timeout='60s'")
        snapshot = connection.execute("SELECT pg_export_snapshot()").fetchone()[0]
        created = datetime.now(UTC).isoformat()
        counts = inventory(connection)
        for table in TRANSIENT:
            counts[table] = 0
        with archive.open("xb") as stream:
            run(
                "pg_dump",
                "--no-password",
                "--format=custom",
                "--no-owner",
                "--no-privileges",
                "--schema=tenor",
                "--strict-names",
                "--lock-wait-timeout=10s",
                "--snapshot=" + snapshot,
                *("--exclude-table-data=tenor." + t for t in TRANSIENT),
                env={
                    **pg_env(source),
                    "PGOPTIONS": "-c default_transaction_read_only=on",
                },
                stdout=stream,
                timeout=600,
            )
    manifest = directory / MANIFEST
    data = backup_verify.make_manifest(archive, manifest)
    data.update(created_at=created, revision=head(), tables=counts)
    backup_verify.write_manifest(manifest, data)


def database_url(target):
    return URL.create(
        "postgresql+psycopg",
        username=OWNER,
        database=DB,
        query={"host": target["host"], "port": "5432"},
    )


def seed(target):
    """Create a real approval and seal using the same service calls as the application."""
    from app.models import AccountMap, Project, ProjectMember, User
    from app.services import baselines, requirements

    env = {
        **clean_env(),
        "ENVIRONMENT": "test",
        "VERCEL": "0",
        "LLM_PROVIDER": "fake",
        "JWT_SECRET": "unused-disposable-drill-only",
        "DATABASE_SCHEMA": "tenor",
        "DATABASE_URL": database_url(target).render_as_string(hide_password=False),
    }
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=BACKEND,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=120,
        check=True,
    )
    engine = create_engine(database_url(target))
    try:
        with Session(engine) as session, session.begin():
            session.execute(text("SET LOCAL search_path TO tenor"))
            user = User(
                email="drill@example.invalid",
                hashed_password="unused",
                email_verified_at=datetime.now(UTC),
            )
            session.add(user)
            session.flush()
            project = Project(owner_id=user.id, title="Recovery drill")
            session.add(project)
            session.flush()
            session.add(ProjectMember(user_id=user.id, project_id=project.id, role="owner"))
            session.add(AccountMap(user_id=user.id, version=1, snapshot={"drill": True}))
            item = requirements.create_requirement(
                session,
                project_id=project.id,
                actor=user,
                text="Export a receipt.",
                type="functional",
                acceptance_criterion="Receipt downloaded.",
            )
            requirements.review_version(
                session,
                requirement=item.requirement,
                actor=user,
                role="owner",
                version_number=1,
            )
            candidate = baselines.preview_baseline(session, project.id)
            baselines.approve_baseline(
                session, project.id, user.id, None, expected_hash=candidate.hash
            )
            session.execute(
                text("""
                INSERT INTO auth_activity(user_id, kind, device, used_recovery)
                VALUES (:uid, 'SIGN_IN', 'Drill', false)
                """),
                {"uid": user.id},
            )
            session.execute(
                text("""
                INSERT INTO auth_sessions(user_id, device, expires_at)
                VALUES (:uid, 'Drill', now()+interval '1 hour')
            """),
                {"uid": user.id},
            )
            session.execute(
                text("""
                INSERT INTO auth_codes(user_id,purpose,digest,issued_at,expires_at)
                VALUES (:uid, 'reset', repeat('0',64), now(),now()+interval '1 hour')
            """),
                {"uid": user.id},
            )
            session.execute(text("INSERT INTO trial_quotas(peer_key) VALUES ('test')"))
    finally:
        engine.dispose()


def validate(target, counts, drill):
    from app.models import Baseline
    from app.services.baselines import verify_baseline

    with psycopg.connect(**target) as connection:
        require(
            inventory(connection) == counts,
            "Restored table counts differ from the snapshot",
        )
        require(
            all(counts.get(t) == 0 for t in TRANSIENT),
            "Transient credentials were restored",
        )
        connection.execute("SET LOCAL search_path TO tenor")
        invalid = connection.execute("""
            SELECT 1 FROM projects p
            WHERE (p.status='active' AND NOT EXISTS (
                SELECT 1 FROM project_members m WHERE m.project_id=p.id
                AND m.user_id=p.owner_id AND m.role='owner'))
            OR EXISTS (SELECT 1 FROM project_members m WHERE m.project_id=p.id
                AND m.role='owner' AND m.user_id<>p.owner_id)
            LIMIT 1
        """).fetchone()
        require(not invalid, "Project ownership is inconsistent")
        protected = connection.execute("""
            SELECT tablename FROM pg_catalog.pg_tables
            WHERE schemaname='tenor' AND rowsecurity
        """).fetchall()
        require(
            set(TRANSIENT + ("auth_activity",)) <= {row[0] for row in protected},
            "Protected tables lost row security",
        )
        missing = connection.execute("""
            SELECT 1 FROM pg_trigger WHERE tgrelid IN
            (SELECT oid FROM pg_class WHERE relnamespace='tenor'::regnamespace)
            AND tgenabled='D' LIMIT 1
        """).fetchone()
        require(not missing, "Disabled integrity triggers")
        # Test actual append-only behavior. These guards are statement-level.
        for table in ("baselines", "requirement_versions", "audit_events"):
            try:
                with connection.transaction():
                    connection.execute(
                        sql.SQL("DELETE FROM {} WHERE false").format(sql.Identifier(table))
                    )
            except psycopg.errors.RestrictViolation:
                continue
            raise Failure("Append-only protections are missing")
        if drill:
            require(
                counts["baselines"] == counts["account_maps"] == counts["audit_events"] == 1
                and counts["requirement_versions"] == 2,
                "Fixture missing from recovered database",
            )
        # Grants are deliberately excluded from dumps. Rehearse reads with a fresh local role.
        connection.execute("GRANT USAGE ON SCHEMA tenor TO tenor_runtime")
        connection.execute("GRANT SELECT ON ALL TABLES IN SCHEMA tenor TO tenor_runtime")
    engine = create_engine(database_url(target).set(username="tenor_runtime"))
    try:
        with Session(engine) as session:
            session.execute(text("SET TRANSACTION READ ONLY"))
            session.execute(text("SET LOCAL search_path TO tenor"))
            access = session.execute(
                text("""
                SELECT u.email_verified_at, p.title, m.role, a.kind
                FROM users u JOIN project_members m ON m.user_id=u.id
                JOIN projects p ON p.id=m.project_id
                LEFT JOIN auth_activity a ON a.user_id=u.id LIMIT 1
            """)
            ).first()
            require(
                not counts["project_members"] or access is not None,
                "Application role cannot read project memberships",
            )
            require(
                session.scalar(text("SELECT count(*) FROM auth_activity"))
                == counts["auth_activity"],
                "Application role cannot read protected account activity",
            )
            if drill:
                require(
                    access is not None and access.role == "owner" and access.kind == "SIGN_IN",
                    "Project or activity fixture missing",
                )
                require(
                    session.scalar(text("SELECT snapshot->>'drill' FROM account_maps")) == "true",
                    "Saved map missing",
                )
            rows = session.execute(
                select(Baseline.project_id, Baseline.id).where(Baseline.manifest.is_not(None))
            ).all()
            for project_id, baseline_id in rows:
                require(
                    verify_baseline(session, project_id, baseline_id).valid,
                    "Sealed baseline failed application verification",
                )
    finally:
        engine.dispose()


def restore(directory, max_age_hours, *, drill=False):
    started = time.monotonic()
    archive, manifest = directory / DUMP, directory / MANIFEST
    data = backup_verify.check(archive, manifest, max_age_hours)
    require(data.get("revision") == head(), "Use the checkout matching the backup revision")
    require(
        isinstance(data.get("tables"), dict)
        and all(type(n) is int and n >= 0 for n in data["tables"].values()),
        "Missing snapshot counts",
    )
    with sandbox() as target:
        run(
            "pg_restore",
            "--no-password",
            "--no-owner",
            "--no-privileges",
            "--exit-on-error",
            "--single-transaction",
            "--dbname=" + DB,
            archive,
            env=pg_env(target),
            timeout=600,
        )
        validate(target, data["tables"], drill)
    require(
        backup_verify.check(archive, manifest, max_age_hours) == data,
        "Archive changed during restore",
    )
    print(
        f"Verified isolated PostgreSQL restore at {head()} in {time.monotonic() - started:.1f}s. "
        f"Counts for {len(data['tables'])} tables, ownership, access, append-only guards "
        "and sealed history passed."
    )


def drill(root):
    print("Starting a synthetic migration and backup drill.")
    with sandbox() as source:
        seed(source)
        preflight(source)
        capture(source, root / "snapshot")
    key = root / "drill.agekey"
    run("age-keygen", "-o", key, env=clean_env())
    recipient = run("age-keygen", "-y", key, env=clean_env(), stdout=subprocess.PIPE)
    bundle = root / "fixture.age"
    seal(root / "snapshot", bundle, recipient.stdout.decode().strip(), env=clean_env())
    unseal(bundle, key, root / "recovered", env=clean_env())
    print("Encrypted backup round trip passed. Testing the decrypted archive.")
    restore(root / "recovered", 24, drill=True)
    print("Synthetic recovery drill passed. Production backup coverage was not tested.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("drill", help="Rehearse with synthetic data and a disposable key")
    commands.add_parser("preflight", help="Check backup settings without exporting rows")
    export = commands.add_parser("capture", help="Capture and rehearse TENOR_BACKUP_DATABASE_URL")
    export.add_argument("archive", type=Path)
    verify = commands.add_parser("restore", help="Test a trusted archive in a new private cluster")
    verify.add_argument("archive", type=Path)
    verify.add_argument("--identity", type=Path, required=True)
    verify.add_argument("--max-age-hours", type=float, default=24)
    args = parser.parse_args(argv)
    # The app imports must never inherit real runtime connections or signing credentials.
    for key in list(os.environ):
        if key.startswith("PG"):
            del os.environ[key]
    os.environ.update(
        DATABASE_URL="postgresql+psycopg://localhost/unused",
        DATABASE_SCHEMA="tenor",
        JWT_SECRET="unused-drill",
        VERCEL="0",
        ENVIRONMENT="test",
        LLM_PROVIDER="fake",
    )
    sys.path.insert(0, str(BACKEND))
    os.umask(0o077)
    try:
        if args.command in {"preflight", "capture"}:
            recipient = os.environ.get("TENOR_BACKUP_RECIPIENT", "")
            try:
                validate_recipient(recipient)
                run("age", "-r", recipient, env=clean_env())
            except (Failure, ValueError) as exc:
                raise Failure("Configure a valid public age recipient") from exc
            source = production_source()
        if args.command == "preflight":
            preflight(source)
            return 0
        with tempfile.TemporaryDirectory(prefix="tenor-copy-") as tmp:
            root = Path(tmp)
            directory = root / "snapshot"
            if args.command == "drill":
                drill(root)
            elif args.command == "capture":
                require(
                    not args.archive.exists() and args.archive.suffix == ".age",
                    "Select a new .age destination",
                )
                print("Capturing a read-only snapshot of the private application schema.")
                capture(source, directory)
                restore(directory, 24)
                seal(directory, args.archive, recipient, env=clean_env())
                print("Backup encrypted for the configured recovery key.")
            else:
                print("Checking the supplied encrypted snapshot.")
                unseal(args.archive, args.identity, directory, env=clean_env())
                restore(directory, args.max_age_hours)
    except Failure as exc:
        print(f"Recovery check failed. {exc}.", file=sys.stderr)
        return 1
    except Exception as exc:
        # PostgreSQL exceptions can contain passwords, project text and other user data.
        print(
            f"Recovery check failed ({type(exc).__name__}). See docs/database.md.",
            file=sys.stderr,
        )
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
