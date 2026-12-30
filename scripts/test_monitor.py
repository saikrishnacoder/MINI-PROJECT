"""Exercise release checks offline, including misleading HTTP 200 responses."""

import unittest
from contextlib import redirect_stdout
from dataclasses import replace
from io import StringIO
from unittest.mock import patch

import monitor

SHA = "0123456789" * 4
ORIGIN = "https://example.invalid"
ASSET = "/assets/index-ABC_123.js"


def responses():
    html = f"""
    <meta name="tenor-release" content="{SHA}" />
    <script type="module" crossorigin src="{ASSET}"></script>
    <section class="role-landing"><h1 id="role-title">Choose your role.</h1></section>
    """.encode()
    api = {
        "content-type": "application/json; charset=utf-8",
        "x-request-id": "1" * 32,
        "cache-control": "private,no-store",
        "x-tenor-release": SHA,
    }
    return {
        "/": monitor.Result(200, {"content-type": "text/html"}, html, 250),
        ASSET: monitor.Result(200, {"content-type": "text/javascript"}, b"const app = 1", 25),
        "/api/v1/health": monitor.Result(200, api, b'{"service":"tenor-api","status":"ok"}', 99),
        "/api/v1/ready": monitor.Result(200, api, b'{"service":"tenor-api","status":"ready"}', 383),
        "/api/v1/auth/security": monitor.Result(401, api, b'{"detail":"private"}', 100),
    }


class MonitorTests(unittest.TestCase):
    def setUp(self):
        self.site = responses()
        self.logs = StringIO()
        self.enterContext(redirect_stdout(self.logs))
        self.fetch = self.enterContext(
            patch.object(monitor, "fetch", side_effect=lambda origin, path: self.site[path])
        )
        self.sleep = self.enterContext(patch.object(monitor, "sleep"))

    def test_checks_the_web_app_and_all_services(self):
        self.assertEqual(monitor.main([ORIGIN, "--expect-sha", SHA]), 0)
        self.assertIn(SHA, self.logs.getvalue())
        self.assertEqual(self.fetch.call_count, 5)
        self.sleep.assert_not_called()

    def test_bad_status_body_or_cache_fails_even_with_http_200(self):
        for path, change in (
            ("/api/v1/auth/security", {"status": 200}),
            ("/api/v1/ready", {"body": b'{"service":"tenor-api","status":"unavailable"}'}),
            ("/api/v1/health", {"headers": {"content-type": "application/json"}}),
            ("/api/v1/health", {"body": b"<html>private text</html>"}),
            ("/", {"status": 302}),
            ("/", {"body": b"<html>error</html>"}),
            (ASSET, {"body": b"<!doctype html>"}),
            (ASSET, {"elapsed_ms": monitor.SLOW_MS + 1}),
        ):
            with self.subTest(path=path, change=change):
                self.site = responses()
                self.site[path] = replace(self.site[path], **change)
                with self.assertRaises(monitor.Problem):
                    monitor.check_once(ORIGIN, SHA)

    def test_revision_mismatch_and_absent_revision(self):
        with self.assertRaisesRegex(monitor.Problem, "differs from expected"):
            monitor.check_once(ORIGIN, "a" * 40)
        page = self.site["/"]
        for revision in ("b" * 40, "local"):
            self.site["/"] = replace(page, body=page.body.replace(SHA.encode(), revision.encode()))
            with self.assertRaisesRegex(monitor.Problem, "releases differ"):
                monitor.check_once(ORIGIN, None)

    def test_fails_closed_on_untrusted_assets_and_keeps_other_checks_running(self):
        page = self.site["/"]
        self.site["/"] = replace(page, body=page.body.replace(ASSET.encode(), b"//untrusted/x.js"))
        with self.assertRaisesRegex(monitor.Problem, "application script"):
            monitor.check_once(ORIGIN, SHA)
        self.assertEqual(self.fetch.call_count, 4)
        self.fetch.assert_any_call(ORIGIN, "/api/v1/ready")

    def test_retries_transient_failures_and_redacts_exception_messages(self):
        def transient(origin, path):
            if self.fetch.call_count == 1:
                raise TimeoutError("private credentials")
            return self.site[path]

        self.fetch.side_effect = transient
        self.assertEqual(monitor.main([ORIGIN]), 0)
        self.sleep.assert_called_once_with(5)
        self.assertNotIn("private", self.logs.getvalue())

    def test_outage_returns_failure_and_reveals_only_a_support_id(self):
        path = "/api/v1/ready"
        self.site[path] = replace(self.site[path], status=503, body=b"private details")
        self.assertEqual(monitor.main([ORIGIN]), 1)
        self.assertEqual(self.sleep.call_count, 2)
        output = self.logs.getvalue()
        self.assertIn("Database", output)
        self.assertIn("support ID " + "1" * 12, output)
        self.assertNotIn("private", output)
