"""Check a deployed Tenor site and optionally exercise a disposable staging project."""

import argparse
import json
import os
import re
from base64 import b64encode
from html.parser import HTMLParser
from http.cookiejar import CookieJar
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import (
    HTTPCookieProcessor,
    HTTPRedirectHandler,
    Request,
    build_opener,
)
from uuid import uuid4

INVITATION_SUBJECT = "Your Tenor project invitation"
INVITATION_CODE = r"[A-Za-z0-9_-]{43}"


def checked_origin(value):
    origin = value.rstrip("/")
    url = urlsplit(origin)
    if (
        not url.hostname
        or url.username
        or url.password
        or url.path
        or url.query
        or url.fragment
        or (
            url.scheme != "https"
            and not (url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1"})
        )
    ):
        raise ValueError("Supply an HTTPS origin or a loopback HTTP origin.")
    return origin


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Browser:
    def __init__(self, origin, *, headers=None):
        self.origin = origin
        self.headers = {"Accept": "application/json, text/html", **(headers or {})}
        self.opener = build_opener(NoRedirects(), HTTPCookieProcessor(CookieJar()))

    def request(self, path, *, data=None, method=None, status=200, step, canonical=None):
        body = None if data is None else json.dumps(data).encode()
        headers = self.headers.copy()
        if body is not None:
            headers.update({"Content-Type": "application/json", "X-Tenor-Request": "1"})
        request = Request(self.origin + path, data=body, headers=headers, method=method)
        try:
            response = self.opener.open(request, timeout=30)
        except HTTPError as exc:
            response = exc
        with response:
            # Staging can serve a bookmark directly. Vercel removes the trailing slash
            # before selecting a service. Only accept the exact expected Location.
            if canonical is not None and response.status == 308:
                assert response.headers.get("Location") in (canonical, self.origin + canonical), (
                    f"{step}: unexpected redirect"
                )
                return self.request(canonical, step=step)
            assert response.status == status, (
                f"{step}: expected HTTP {status}, got {response.status}"
            )
            content = response.read().decode()
        return content

    def api(self, path, data=None, *, method=None, status=200):
        step = re.sub(r"[\da-f]{8}(?:-[\da-f]+){4}", "<id>", path)
        result = self.request(f"/api/v1{path}", data=data, method=method, status=status, step=step)
        return json.loads(result) if result else None


class InvitationInbox:
    def __init__(self, origin, *, username="", password=""):
        if bool(username) != bool(password):
            raise ValueError("Set both SMOKE_MAILPIT_USERNAME and SMOKE_MAILPIT_PASSWORD.")
        headers = {}
        if username:
            encoded = b64encode(f"{username}:{password}".encode()).decode()
            headers["Authorization"] = f"Basic {encoded}"
        self.browser = Browser(checked_origin(origin), headers=headers)

    def invitation_ids(self, email, subject=INVITATION_SUBJECT):
        query = urlencode({"query": f'to:"{email}" subject:"{subject}"'})
        result = self.browser.api(f"/search?{query}")
        return {
            message["ID"]
            for message in (result.get("messages") or [])
            if message["Subject"] == subject
            and any(
                recipient["Address"].casefold() == email.casefold() for recipient in message["To"]
            )
        }

    def account_code(self, email, subject="Verify your Tenor email", *, timeout=15):
        """Only for fresh, randomly named accounts in the disposable test inbox."""
        patterns = {
            "Verify your Tenor email": r"^([0-9]{6})\r?$",
            "Reset your Tenor password": r"^([a-f0-9]{20})\r?$",
        }
        pattern = patterns[subject]
        deadline = monotonic() + timeout
        while monotonic() < deadline:
            ids = self.invitation_ids(email, subject)
            if len(ids) == 1:
                message_id = quote(ids.pop(), safe="")
                message = self.browser.api(f"/message/{message_id}")
                match = re.search(pattern, message["Text"], re.MULTILINE)
                if match:
                    return match[1]
            sleep(0.25)
        raise RuntimeError("Expected one account code for the staging address.")

    def wait_for_code(self, email, tenor_origin, previous_ids, *, timeout=60):
        deadline = monotonic() + timeout
        while True:
            fresh_ids = self.invitation_ids(email) - previous_ids
            if len(fresh_ids) > 1:
                raise RuntimeError("Multiple new invitations arrived in the staging inbox.")
            if fresh_ids:
                message_id = quote(fresh_ids.pop(), safe="")
                message = self.browser.api(f"/message/{message_id}")
                links = re.findall(
                    rf"^{re.escape(tenor_origin)}/join#({INVITATION_CODE})[ \t\r]*$",
                    message.get("Text") or "",
                    flags=re.MULTILINE,
                )
                if len(links) != 1:
                    raise RuntimeError("The new email did not contain one invitation for staging.")
                return links[0]
            remaining = deadline - monotonic()
            if remaining <= 0:
                raise RuntimeError("Timed out waiting for a new staging invitation email.")
            sleep(min(1, remaining))


def invite_member(owner, recipient, path, email, role, inbox, *, require_smtp=False):
    previous_ids = inbox.invitation_ids(email) if inbox else set()
    invitation = owner.api(f"{path}/invitations", {"email": email, "role": role}, status=201)
    emailed = invitation.get("email_sent") is True
    if emailed:
        if inbox is None:
            raise RuntimeError("SMTP delivered the invitation. Set SMOKE_MAILPIT_URL to read it.")
        code = inbox.wait_for_code(email, owner.origin, previous_ids)
    else:
        if require_smtp:
            raise RuntimeError(f"The {role} invitation was not delivered by SMTP.")
        code = invitation.get("code")
    if not isinstance(code, str) or not re.fullmatch(INVITATION_CODE, code):
        raise RuntimeError("The staging invitation did not contain a valid code.")

    accepted = recipient.api("/invitations/accept", {"code": code})
    assert accepted["project_id"] == path.rsplit("/", 1)[-1], (
        "Accepted an invitation for another project"
    )
    assert recipient.api(path)["role"] == role
    print(f"Verified {role} handoff via {'SMTP' if emailed else 'inline invitation'}")


def check_api(browser):
    for path, expected in (("/health", "ok"), ("/ready", "ready")):
        result = browser.api(path)
        if result != {"status": expected, "service": "tenor-api"}:
            raise RuntimeError(f"Unexpected API status for {path}")


class HomeHero(HTMLParser):
    """Check the rendered landing page without depending on class order or styling."""

    def __init__(self):
        super().__init__()
        self.section_depth = 0
        self.has_heading = False

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "section" and (
            self.section_depth or "role-landing" in (fields.get("class") or "").split()
        ):
            self.section_depth += 1
        if self.section_depth and tag == "h1" and fields.get("id") == "role-title":
            self.has_heading = True

    def handle_endtag(self, tag):
        if tag == "section" and self.section_depth:
            self.section_depth -= 1


def check_homepage(html):
    hero = HomeHero()
    hero.feed(html)
    hero.close()
    if not hero.has_heading:
        raise AssertionError("/: missing Tenor hero or its main heading")


def public_links(browser):
    check_api(browser)
    check_homepage(browser.request("/", step="/"))
    sections = {
        "/welcome": "Know what changes",
        "/demo": "Change a rule. Follow the impact.",
        "/product": "Keep scope clear as work changes.",
        "/start": "Project name",
        "/start?idea=appointment-waitlist": "Project name",
        "/ideas": "Startup ideas",
        "/funding": "Find funding for your startup",
        "/login": "Sign in",
        "/register": "Create an account",
        "/account": "Account and privacy",
        "/privacy": "Privacy",
    }
    for path, marker in sections.items():
        assert marker in browser.request(path, step=path), f"{path}: missing {marker}"
    for category in ("software", "climate", "health", "small-business", "community"):
        path = f"/funding?category={category}"
        guide = browser.request(path, step=path)
        assert f'id="funding-{category}"' in guide, f"Funding guide missing {category}"

    ideas = browser.request("/ideas", step="idea index")
    paths = sorted(set(re.findall(r'href="(/ideas/[a-z0-9-]+)"', ideas)))
    assert len(paths) >= 51, f"Expected at least 51 idea deep links, found {len(paths)}"
    for path in paths:
        slug = path.rsplit("/", 1)[1]
        page = browser.request(path, step=path)
        assert f'href="/start?idea={slug}"' in page, f"Missing editable brief on {path}"
        assert "First workflow" in page, f"Missing prerendered workflow on {path}"

    workspace = browser.request("/projects/example/team", step="project deep link")
    assert "Projects | Tenor" in workspace and 'name="robots" content="noindex' in workspace
    bookmark = browser.request(
        "/projects/example/team/?from=bookmark",
        canonical="/projects/example/team?from=bookmark",
        step="project bookmark with trailing slash",
    )
    assert "Projects | Tenor" in bookmark
    for path in ("/missing-smoke-page", "/projects/example/missing-page"):
        missing = browser.request(path, status=404, step=path)
        assert "Tenor" in missing and "Page not found" in missing
    print(
        f"Public smoke passed: {len(sections) + 1} routes, 5 funding links, "
        f"{len(paths)} idea links, project deep link and branded HTTP 404s"
    )


def sign_in(origin, role):
    browser = Browser(origin)
    email = os.environ[f"SMOKE_{role}_EMAIL"]
    password = os.environ[f"SMOKE_{role}_PASSWORD"]
    browser.api("/auth/session", {"email": email, "password": password})
    assert browser.api("/auth/session")["email"].casefold() == email.casefold()
    return browser, email


def project_workflow(origin, *, require_smtp=False):
    mailpit_origin = os.environ.get("SMOKE_MAILPIT_URL")
    if require_smtp and not mailpit_origin:
        raise RuntimeError("Set SMOKE_MAILPIT_URL to verify SMTP delivery.")
    inbox = (
        InvitationInbox(
            mailpit_origin,
            username=os.environ.get("SMOKE_MAILPIT_USERNAME", ""),
            password=os.environ.get("SMOKE_MAILPIT_PASSWORD", ""),
        )
        if mailpit_origin
        else None
    )
    owner, owner_email = sign_in(origin, "OWNER")
    developer, developer_email = sign_in(origin, "DEVELOPER")
    approver, approver_email = sign_in(origin, "APPROVER")
    assert (
        len(
            {
                owner_email.casefold(),
                developer_email.casefold(),
                approver_email.casefold(),
            }
        )
        == 3
    )

    brief = "Offer an appointment to the next contact and reserve the slot for 30 minutes."
    project = owner.api(
        "/projects",
        {"title": f"Synthetic workflow smoke {uuid4().hex[:10]}", "description": brief},
        status=201,
    )
    path = f"/projects/{project['id']}"
    saved_project = owner.api(path)
    assert saved_project["description"] == brief and saved_project["role"] == "owner"

    for client, email, role in (
        (developer, developer_email, "developer"),
        (approver, approver_email, "approver"),
    ):
        invite_member(owner, client, path, email, role, inbox, require_smtp=require_smtp)

    for wording, check in (
        (
            "Offer a cancelled appointment to the next eligible contact.",
            "The first eligible contact receives the offer.",
        ),
        (
            "Hold the offered appointment for 30 minutes.",
            "An unclaimed appointment is released after 30 minutes.",
        ),
    ):
        requirement = owner.api(
            f"{path}/requirements",
            {"text": wording, "type": "functional", "acceptance_criterion": check},
            status=201,
        )
        approver.api(f"{path}/requirements/{requirement['id']}/versions/1/confirm", {})
    candidate = approver.api(f"{path}/baselines/candidate")
    approval = {"expected_hash": candidate["hash"]}
    developer.api(f"{path}/baselines", approval, status=403)
    baseline = approver.api(f"{path}/baselines", approval)
    assert baseline["version"] == 1
    requirements = [item["version_id"] for item in baseline["manifest"]["requirements"]]

    revisions = f"{path}/architecture/revisions"
    first_node, hold_node = str(uuid4()), str(uuid4())
    model = {
        "nodes": [
            {
                "id": first_node,
                "name": "Offer screen",
                "kind": "ui",
                "responsibility": "Show the offered appointment.",
                "requirement_version_ids": requirements[:1],
            },
            {
                "id": hold_node,
                "name": "Hold screen",
                "kind": "ui",
                "responsibility": "Show when the offer expires.",
                "requirement_version_ids": requirements[1:],
            },
        ],
        "connections": [{"source_id": first_node, "target_id": hold_node, "label": "Continue"}],
        "tests": [
            {
                "id": str(uuid4()),
                "name": "Offer expires",
                "procedure": "Wait without accepting.",
                "expected_result": "The appointment is released.",
                "requirement_version_ids": requirements[1:],
            }
        ],
    }
    architecture = developer.api(
        revisions,
        {"baseline_id": baseline["id"], "expected_revision": 0, "model": model},
    )
    prototype = f"{path}/prototypes/{architecture['id']}"
    initial = developer.api(prototype)
    hold_screen = next(
        screen
        for screen in initial["model"]["screens"]
        if requirements[1] in screen["requirement_version_ids"]
    )
    issue = owner.api(
        f"{prototype}/issues",
        {
            "prototype_revision": initial["revision"],
            "screen_id": hold_screen["id"],
            "title": "Shorter hold needed",
            "description": "Release unclaimed appointments after 15 minutes.",
        },
        status=201,
    )
    revised_text = "Hold the offered appointment for 15 minutes."
    change = owner.api(
        f"{path}/changes",
        {
            "baseline_id": baseline["id"],
            "architecture_revision_id": architecture["id"],
            "prototype_issue_id": issue["id"],
            "proposal": {
                "title": "Shorten the hold",
                "rationale": "Release unclaimed appointments sooner.",
                "operations": [
                    {
                        "operation": "edit",
                        "version_id": requirements[1],
                        "text": revised_text,
                        "acceptance_criterion": (
                            "The slot is released after 15 minutes without confirmation."
                        ),
                    }
                ],
            },
        },
        status=201,
    )
    change_path = f"{path}/changes/{change['id']}"
    report = developer.api(f"{change_path}/analyze", {"expected_revision": 1})["current_run"]
    assert report["snapshot"]["prototype"]["issue"]["screen_id"] == hold_screen["id"]
    assert {"component", "test"} <= {
        impact["artifact_type"] for impact in report["snapshot"]["impacts"]
    }
    review = {"expected_hash": report["hash"], "decision": "approved"}
    developer.api(f"{change_path}/review", review, status=403)
    reviewed = approver.api(f"{change_path}/review", review)
    assert reviewed["current_run"]["decision"]["decision"] == "approved"
    applied = approver.api(f"{change_path}/apply", {"expected_hash": report["hash"]})

    new_id = applied["result_baseline_id"]
    current = owner.api(f"{path}/baselines/{new_id}")
    assert current["version"] == 2
    assert any(entry["text"] == revised_text for entry in current["manifest"]["requirements"])
    for sealed in (baseline["id"], new_id):
        assert owner.api(f"{path}/baselines/{sealed}/verify")["valid"]
    carry = developer.api(f"{revisions}?baseline_id={new_id}")[0]
    revised_prototype = f"{path}/prototypes/{carry['id']}"
    flow = developer.api(revised_prototype)
    updated_screen = next(
        screen for screen in flow["model"]["screens"] if screen["id"] == hold_screen["id"]
    )
    updated_screen["body"] = "You have 15 minutes to accept this offer."
    saved = developer.api(
        revised_prototype,
        {"expected_revision": flow["revision"], "model": flow["model"]},
        method="PUT",
    )
    issue_path = f"{path}/prototypes/issues/{issue['id']}"
    first_screen = flow["model"]["start_screen_id"]
    result = owner.api(
        f"{issue_path}/retests",
        {
            "architecture_revision_id": carry["id"],
            "prototype_revision": saved["revision"],
            "screen_path": [first_screen, hold_screen["id"]]
            if first_screen != hold_screen["id"]
            else [first_screen],
            "outcome": "passed",
            "note": "The offer shows the 15-minute hold.",
        },
        status=201,
    )
    assert result["latest_retest"]["outcome"] == "passed"
    assert owner.api(issue_path)["latest_retest"]["outcome"] == "passed"
    print(
        "Workflow smoke passed: owner brief, developer trace, approver B1 and review, "
        "applied B2, saved prototype, passing retest"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin")
    parser.add_argument(
        "--workflow",
        action="store_true",
        help="Run write operations on disposable staging",
    )
    parser.add_argument("--require-smtp", action="store_true", help="Require emailed invitations")
    args = parser.parse_args()
    if args.require_smtp and not args.workflow:
        parser.error("--require-smtp requires --workflow")
    try:
        origin = checked_origin(args.origin)
    except ValueError as exc:
        parser.error(str(exc))
    if args.workflow:
        project_workflow(origin, require_smtp=args.require_smtp)
    else:
        public_links(Browser(origin))


if __name__ == "__main__":
    main()
