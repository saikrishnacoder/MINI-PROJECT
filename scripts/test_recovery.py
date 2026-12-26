"""Privacy-safe regression tests. No hosted database or real backup is used."""

import json
import math
import os
import shutil
import subprocess
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import UTC, datetime, timedelta
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import backup_verify
import recovery
from backup_bundle import DUMP, MANIFEST, seal, unseal


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "source"
        self.source.mkdir()
        self.dump = self.source / DUMP
        self.dump.write_bytes(b"not-a-real-postgres-backup")
        self.manifest = self.source / MANIFEST
        self.data = backup_verify.make_manifest(self.dump, self.manifest)
        backup_verify.write_manifest(self.manifest, self.data)

    def test_freshness_and_identity(self):
        backup_verify.check(self.dump, self.manifest, 24)
        for hours in (0, -1, math.inf, math.nan):
            with self.assertRaises(ValueError):
                backup_verify.check(self.dump, self.manifest, hours)
        now = datetime.now(UTC)
        for wrong in (
            {"created_at": (now - timedelta(hours=25)).isoformat()},
            {"created_at": (now + timedelta(hours=1)).isoformat()},
            {"created_at": "not-a-date"},
            {"created_at": None},
            {"file": "unrelated.dump"},
        ):
            backup_verify.write_manifest(self.manifest, {**self.data, **wrong})
            with self.assertRaises(ValueError):
                backup_verify.check(self.dump, self.manifest, 24)

    def test_manual_success_marker_removed_and_legacy_claim_ignored(self):
        with self.assertRaises(SystemExit), redirect_stderr(StringIO()):
            backup_verify.main(["mark-restored", str(self.dump)])
        backup_verify.write_manifest(
            self.manifest,
            {**self.data, "restore_check": {"result": "restored-and-queried"}},
        )
        with patch("recovery.sandbox") as sandbox, self.assertRaises(recovery.Failure):
            recovery.restore(self.source, 24)
        sandbox.assert_not_called()

    def test_corruption_is_rejected_before_starting_a_server(self):
        self.dump.write_bytes(b"changed")
        with patch("recovery.sandbox") as sandbox, self.assertRaises(ValueError):
            recovery.restore(self.source, 24)
        sandbox.assert_not_called()

    @unittest.skipUnless(
        shutil.which("initdb") and shutil.which("age-keygen") and shutil.which("age"),
        "PostgreSQL and age not installed",
    )
    def test_checksums_alone_cannot_certify_a_broken_postgres_archive(self):
        backup_verify.write_manifest(
            self.manifest, {**self.data, "revision": recovery.head(), "tables": {}}
        )
        backup_verify.check(self.dump, self.manifest, 24)
        env = recovery.clean_env()
        key = self.root / "identity"
        recovery.run("age-keygen", "-o", key, env=env)
        recipient = (
            recovery.run("age-keygen", "-y", key, env=env, stdout=subprocess.PIPE)
            .stdout.decode()
            .strip()
        )
        bundle = self.root / "broken.age"
        seal(self.source, bundle, recipient, env=env)
        result = subprocess.run(
            [
                sys.executable,
                recovery.__file__,
                "restore",
                str(bundle),
                "--identity",
                str(key),
            ],
            capture_output=True,
            text=True,
            check=False,
            timeout=120,
            env={
                **os.environ,
                "PGHOST": "production.invalid",
                "PGHOSTADDR": "192.0.2.1",
            },
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("pg_restore failed", result.stderr)
        self.assertNotIn("Verified isolated", result.stdout)

    def test_wrong_revision_fails_before_restore(self):
        backup_verify.write_manifest(
            self.manifest, {**self.data, "revision": "wrong", "tables": {}}
        )
        with patch("recovery.sandbox") as sandbox, self.assertRaises(recovery.Failure):
            recovery.restore(self.source, 24)
        sandbox.assert_not_called()

    def test_credentials_are_not_inherited_by_recovery_tools(self):
        with patch.dict(
            os.environ,
            {
                "PGHOST": "production",
                "PGPASSWORD": "secret",
                "DATABASE_URL": "secret",
                "PGOPTIONS": "unexpected",
            },
        ):
            child = recovery.pg_env(
                {"host": "/tmp/example", "dbname": "tenor_drill", "user": "drill_owner"}
            )
            self.assertEqual(child["PGHOST"], "/tmp/example")
            self.assertEqual(child["PGDATABASE"], "tenor_drill")
            self.assertNotIn("secret", child.values())
            self.assertNotIn("PGOPTIONS", child)
            with (
                redirect_stderr(StringIO()),
                redirect_stdout(StringIO()),
                self.assertRaises(SystemExit),
            ):
                recovery.main(["restore", "x", "--identity", "key", "--database-url", "secret"])

    def test_production_requires_verified_tls_and_direct_or_session_mode(self):
        url = "postgresql://backup:unused@db.example.com:5432/postgres?sslmode=verify-full"
        for value in [
            "",
            url.replace("5432", "6543"),
            url.replace("verify-full", "disable"),
            url + "&hostaddr=127.0.0.1",
        ]:
            with (
                patch.dict(os.environ, {"TENOR_BACKUP_DATABASE_URL": value}),
                self.assertRaises(recovery.Failure),
            ):
                recovery.production_source()
        with patch.dict(os.environ, {"TENOR_BACKUP_DATABASE_URL": url}):
            self.assertEqual(recovery.production_source()["host"], "db.example.com")

    def test_preflight_never_captures_rows(self):
        recipient = "age1" + "a" * 58
        url = "postgresql://backup:unused@db.example.com:5432/postgres?sslmode=verify-full"
        with (
            patch.dict(
                os.environ,
                {"TENOR_BACKUP_RECIPIENT": recipient, "TENOR_BACKUP_DATABASE_URL": url},
            ),
            patch.object(recovery.sys, "path", recovery.sys.path.copy()),
            patch.object(recovery.os, "umask"),
            patch.object(recovery, "run") as run,
            patch.object(recovery, "preflight") as preflight,
            patch.object(recovery, "capture") as capture,
        ):
            self.assertEqual(recovery.main(["preflight"]), 0)
            run.assert_called_once_with("age", "-r", recipient, env=recovery.clean_env())
            preflight.assert_called_once_with(recovery.production_source())
            capture.assert_not_called()

    def test_capture_rejects_bad_recipient_before_connecting(self):
        with (
            patch.dict(os.environ, {"TENOR_BACKUP_RECIPIENT": "age1invalid"}),
            patch.object(recovery.sys, "path", recovery.sys.path.copy()),
            patch.object(recovery.os, "umask"),
            patch.object(recovery, "production_source") as source,
            redirect_stderr(StringIO()) as error,
        ):
            self.assertEqual(recovery.main(["capture", str(self.root / "out.age")]), 1)
            self.assertIn("valid public age recipient", error.getvalue())
            source.assert_not_called()

    @unittest.skipUnless(shutil.which("age-keygen") and shutil.which("age"), "age not installed")
    def test_encrypted_roundtrip_wrong_key_and_overwrite_protection(self):
        env = recovery.clean_env()
        key = self.root / "key"
        other = self.root / "other"
        for path in [key, other]:
            recovery.run("age-keygen", "-o", path, env=env)
        recipient = (
            recovery.run("age-keygen", "-y", key, env=env, stdout=subprocess.PIPE)
            .stdout.decode()
            .strip()
        )
        sealed = self.root / "backup.age"
        seal(self.source, sealed, recipient, env=env)
        self.assertNotIn(self.dump.read_bytes(), sealed.read_bytes())
        with self.assertRaises(FileExistsError):
            seal(self.source, sealed, recipient, env=env)
        with self.assertRaises(subprocess.CalledProcessError):
            unseal(sealed, other, self.root / "bad", env=env)
        target = self.root / "valid"
        unseal(sealed, key, target, env=env)
        backup_verify.check(target / DUMP, target / MANIFEST, 24)
        self.assertEqual(json.loads((target / MANIFEST).read_text()), self.data)
