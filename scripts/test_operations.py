import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import backup_verify
import load_test


class OperationsTests(unittest.TestCase):
    def test_manifest_cannot_overwrite_the_backup(self):
        with TemporaryDirectory() as directory, redirect_stderr(StringIO()):
            backup = Path(directory) / "project.dump"
            backup.write_bytes(b"backup")
            manifest = Path(directory) / "alias"
            manifest.hardlink_to(backup)
            self.assertEqual(backup_verify.create(backup, manifest), 1)
            self.assertEqual(backup.read_bytes(), b"backup")

    def test_rejects_invalid_manifests_and_changed_backups(self):
        with (
            TemporaryDirectory() as directory,
            redirect_stderr(StringIO()),
            redirect_stdout(StringIO()),
        ):
            backup = Path(directory) / "project.dump"
            backup.write_bytes(b"backup")
            manifest = Path(directory) / "manifest.json"
            for invalid in (b"[]", b"null", b"\xff"):
                manifest.write_bytes(invalid)
                self.assertEqual(backup_verify.verify(backup, manifest), 1)
            self.assertEqual(backup_verify.create(backup, manifest), 0)
            self.assertEqual(backup_verify.verify(backup, manifest), 0)
            backup.write_bytes(b"edited")
            self.assertEqual(backup_verify.verify(backup, manifest), 1)

    @patch("load_test.fetch")
    def test_counts_http_errors_as_failed_requests(self, fetch):
        with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
            for status in (0, 200, 204, 404, 429, 503):
                with self.subTest(status=status):
                    fetch.return_value = (status, 1.0)
                    result = load_test.main(["https://example.invalid", "--requests", "1"])
                    self.assertEqual(result, 0 if status in (200, 204) else 1)
