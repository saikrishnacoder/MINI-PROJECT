"""Read-only Tenor uptime and release checks. No credentials or third-party services."""

import argparse
import json
import re
from dataclasses import dataclass
from html.parser import HTMLParser
from http.client import HTTPException
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.request import Request, build_opener

from smoke import NoRedirects, check_homepage, checked_origin

REVISION = re.compile(r"[a-f0-9]{40}")
ENTRY = re.compile(r"/assets/index-[a-zA-Z0-9_-]+\.js")
MAX_BYTES = 2 * 1024 * 1024
TIMEOUT = 12
SLOW_MS = 8000


class Problem(Exception):
    """Only fixed messages and validated technical identifiers belong in CI logs."""


class Home(HTMLParser):
    def __init__(self):
        super().__init__()
        self.release = ""
        self.entry = ""

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "meta" and fields.get("name") == "tenor-release":
            self.release = fields.get("content") or ""
        if tag == "script" and fields.get("type") == "module" and fields.get("src"):
            self.entry = fields["src"]


@dataclass(frozen=True)
class Result:
    status: int
    headers: dict[str, str]
    body: bytes
    elapsed_ms: int


def fetch(origin, path):
    request = Request(origin + path, headers={"Cache-Control": "no-cache"})
    started = monotonic()
    try:
        response = build_opener(NoRedirects()).open(request, timeout=TIMEOUT)
    except HTTPError as exc:
        response = exc
    with response:
        body = response.read(MAX_BYTES + 1)
        return Result(
            response.status,
            {name.lower(): value for name, value in response.headers.items()},
            body,
            round((monotonic() - started) * 1000),
        )


def check_response(result, status, types):
    if result.status != status:
        ref = result.headers.get("x-request-id", "")
        suffix = f", support ID {ref[:12]}" if re.fullmatch("[0-9a-f]{32}", ref) else ""
        raise Problem(f"expected HTTP {status}, got {result.status}{suffix}")
    if result.elapsed_ms > SLOW_MS:
        raise Problem(f"slow response ({result.elapsed_ms} ms, limit {SLOW_MS} ms)")
    if not result.body or len(result.body) > MAX_BYTES:
        raise Problem("empty or oversized response")
    if result.headers.get("content-type", "").partition(";")[0].lower() not in types:
        raise Problem("unexpected content type")


def check_api(result, expected):
    check_response(result, 401 if expected == "private" else 200, {"application/json"})
    directives = result.headers.get("cache-control", "").lower().split(",")
    if "no-store" not in {item.strip() for item in directives}:
        raise Problem("API response missing no-store")
    if not re.fullmatch("[a-f0-9]{32}", result.headers.get("x-request-id", "")):
        raise Problem("missing request ID")
    data = json.loads(result.body)
    if expected == "private":
        if not isinstance(data, dict) or not isinstance(data.get("detail"), str):
            raise Problem("unexpected account protection response")
    elif data != {"status": expected, "service": "tenor-api"}:
        raise Problem("unexpected service or health status")
    return result.headers.get("x-tenor-release", "")


def check_once(origin, expected_sha):
    """Check every independent service even if the frontend is unavailable."""
    failures = []
    releases = {}

    def probe(name, path, validate):
        try:
            result = fetch(origin, path)
            detail = validate(result)
            print(f"{name}: HTTP {result.status}, {result.elapsed_ms} ms")
            return detail
        except Problem as exc:
            failures.append(f"{name}: {exc}")
        except (HTTPException, OSError, ValueError, AssertionError, RecursionError) as exc:
            # URLs, exception messages and raw error pages may contain private values.
            failures.append(f"{name}: {type(exc).__name__}")
        return None

    def homepage(result):
        check_response(result, 200, {"text/html"})
        markup = result.body.decode()
        check_homepage(markup)
        home = Home()
        home.feed(markup)
        if not ENTRY.fullmatch(home.entry):
            raise Problem("missing or invalid application script")
        releases["web"] = home.release
        return home.entry

    def javascript(result):
        check_response(result, 200, {"application/javascript", "text/javascript"})
        if result.body.lstrip().startswith(b"<"):
            raise Problem("expected JavaScript, received markup")

    entry = probe("Homepage", "/", homepage)
    if entry:
        probe("JavaScript", entry, javascript)
    for name, path, expected in (
        ("API", "/api/v1/health", "ok"),
        ("Database", "/api/v1/ready", "ready"),
        ("Account protection", "/api/v1/auth/security", "private"),
    ):
        revision = probe(name, path, lambda result, value=expected: check_api(result, value))
        if revision is not None:
            releases[name] = revision
    for name, revision in releases.items():
        if not REVISION.fullmatch(revision):
            failures.append(f"{name}: missing or invalid release ID")
        elif expected_sha and revision != expected_sha:
            failures.append(
                f"{name}: live {revision[:12]} differs from expected {expected_sha[:12]}"
            )
    if len(set(releases.values())) > 1:
        failures.append("Frontend and API releases differ")
    if failures:
        raise Problem(" | ".join(failures))
    return releases["web"]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin", type=checked_origin)
    parser.add_argument("--expect-sha", help="Full Git SHA of the intended deployment")
    args = parser.parse_args(argv)
    if args.expect_sha is not None and not REVISION.fullmatch(args.expect_sha):
        parser.error("expected a full, lowercase Git commit SHA")
    for attempt, delay in enumerate((0, 5, 15), 1):
        if delay:
            sleep(delay)
        try:
            release = check_once(args.origin, args.expect_sha)
        except Problem as exc:
            print(f"Attempt {attempt}/3 failed. {exc}", flush=True)
        else:
            print(f"Tenor uptime and release checks passed for {release}.")
            return 0
    print("Persistent failure. See docs/production.md for recovery steps.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
