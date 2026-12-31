"""Exercise real migrations, mail challenges, MFA, and session revocation."""

import re
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pyotp
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.main import create_app
from app.models.users import AuthActivity, AuthCode, User
from app.services import account_activity, account_security

BASE = "/api/v1/auth"
HEADER = {"X-Tenor-Request": "1"}
PASSWORD = "original password"
NEW = "replacement password"


@pytest.fixture
def inbox(monkeypatch):
    messages = {}
    monkeypatch.setattr(get_settings(), "invitation_smtp_host", "smtp.test")

    def deliver(_settings, email, subject, body):
        messages[email, subject] = body.split("\n\n")[1]

    def alert(_settings, email, subject, body):
        messages.setdefault((email, subject), []).append(body)

    monkeypatch.setattr(account_security, "send_email", deliver)
    monkeypatch.setattr(account_activity, "send_email", alert)
    return messages


@pytest.fixture
def browser():
    with TestClient(create_app(), headers=HEADER) as client:
        yield client


def register(client):
    identity = {"email": f"test-{uuid4()}@example.com", "password": PASSWORD}
    assert client.post(f"{BASE}/register", json=identity).status_code == 201
    return identity


def bearer(client, identity):
    result = client.post(f"{BASE}/login", json=identity)
    assert result.status_code == 200
    return {"Authorization": "Bearer " + result.json()["access_token"]}


def test_email_verification_requires_six_digits(browser, inbox):
    identity = register(browser)
    for value in ("12345", "abcdef"):
        response = browser.post(f"{BASE}/verify-email", json={**identity, "code": value})
        assert response.status_code == 422


def test_email_proof_and_code_lifetime(browser, inbox):
    identity = register(browser)
    email = identity["email"]
    code = inbox[email, "Verify your Tenor email"]
    assert re.fullmatch(r"[0-9]{6}", code)
    for path in ("session", "login"):
        response = browser.post(f"{BASE}/{path}", json=identity)
        assert response.status_code == 403
        assert response.json()["detail"]["code"] == "verification_required"
        assert code not in response.text
    assert (
        browser.post(f"{BASE}/token", data={"username": email, "password": PASSWORD}).status_code
        == 403
    )
    with SessionLocal.begin() as db:
        row = db.scalar(select(AuthCode).join(User).where(User.email == email))
        assert code not in row.digest
        row.issued_at -= timedelta(hours=1)
        row.expires_at = datetime.now(UTC) - timedelta(minutes=1)

    def verify(value, password=PASSWORD):
        return browser.post(
            f"{BASE}/verify-email", json={**identity, "password": password, "code": value}
        )

    assert verify(code).status_code == 400
    browser.post(f"{BASE}/verification/request", json={"email": email})
    valid = inbox[email, "Verify your Tenor email"]
    assert valid != code
    assert verify(valid, "wrong").status_code == 400
    assert verify(valid).status_code == 204
    assert verify(valid).status_code == 400
    assert browser.post(f"{BASE}/session", json=identity).json()["email_verified"] is True


def test_deployed_registration_requires_mail(browser, monkeypatch):
    monkeypatch.setattr(get_settings(), "environment", "production")
    response = browser.post(
        f"{BASE}/register", json={"email": "no-mail@example.com", "password": PASSWORD}
    )
    assert response.status_code == 503


def test_password_recovery_does_not_disclose_membership_and_revokes_sessions(browser, inbox):
    identity = register(browser)
    email = identity["email"]
    code = inbox[email, "Verify your Tenor email"]
    assert browser.post(f"{BASE}/verify-email", json={**identity, "code": code}).status_code == 204
    before = bearer(browser, identity)
    assert browser.post(f"{BASE}/session", json=identity).status_code == 200

    def start(address):
        return browser.post(f"{BASE}/password/request", json={"email": address})

    known, unknown = start(email), start("does-not-exist@example.com")
    assert known.status_code == unknown.status_code == 202
    assert known.content == unknown.content
    reset = inbox[email, "Reset your Tenor password"]
    assert re.fullmatch(r"[a-f0-9]{20}", reset)
    start(email)
    assert inbox[email, "Reset your Tenor password"] == reset

    def finish(value):
        return browser.post(
            f"{BASE}/password/reset", json={"email": email, "code": value, "new_password": NEW}
        )

    assert finish(code).status_code == 400
    assert finish(reset).status_code == 204
    alert = inbox[email, "Tenor security alert - Password reset"]
    assert len(alert) == 1 and reset not in alert[0]
    assert finish(reset).status_code == 400
    assert browser.get(f"{BASE}/session").status_code == 401
    assert browser.get(f"{BASE}/session", headers=before).status_code == 401
    assert browser.post(f"{BASE}/login", json=identity).status_code == 401
    bearer(browser, {**identity, "password": NEW})


def test_session_isolation_logout_and_change_password(browser):
    identity = register(browser)
    session = f"{BASE}/session"
    assert browser.post(session, json=identity).status_code == 200
    stolen_cookie = browser.cookies["tenor_session"]
    other = bearer(browser, identity)
    outsider = bearer(browser, register(browser))
    rows = browser.get(f"{BASE}/security").json()["sessions"]
    assert len(rows) == 2
    assert sum(r["current"] for r in rows) == 1
    device = next(r["id"] for r in rows if not r["current"])
    path = f"{BASE}/sessions/{device}"
    browser.delete(path, headers=outsider)
    assert browser.get(session, headers=other).status_code == 200
    assert browser.delete(path).status_code == 204
    assert browser.get(session, headers=other).status_code == 401
    assert browser.delete(session).status_code == 204
    assert (
        browser.get(session, headers={"Cookie": f"tenor_session={stolen_cookie}"}).status_code
        == 401
    )
    assert browser.post(session, json=identity).status_code == 200
    other = bearer(browser, identity)
    change = f"{BASE}/password/change"
    assert browser.post(change, json={"password": "bad", "new_password": NEW}).status_code == 400
    assert browser.post(change, json={"password": PASSWORD, "new_password": NEW}).status_code == 204
    assert browser.get(session, headers=other).status_code == 401
    assert browser.get(session).status_code == 401
    identity["password"] = NEW
    first, second = bearer(browser, identity), bearer(browser, identity)
    assert browser.delete(f"{BASE}/sessions", headers=first).status_code == 204
    for token in (first, second):
        assert browser.get(session, headers=token).status_code == 401
    assert browser.get(session, headers=outsider).status_code == 200


def test_weak_new_password_is_rejected_without_changing_current_password(browser):
    identity = register(browser)
    headers = bearer(browser, identity)
    response = browser.post(
        f"{BASE}/password/change",
        headers=headers,
        json={"password": PASSWORD, "new_password": "aaaaaaaa"},
    )
    assert response.status_code == 422
    assert browser.post(f"{BASE}/login", json=identity).status_code == 200

    reset = browser.post(
        f"{BASE}/password/reset",
        json={
            "email": identity["email"],
            "code": "not-a-real-code",
            "new_password": "aaaaaaaa",
        },
    )
    assert reset.status_code == 422


def test_mfa_enrollment_replay_and_recovery(browser):
    identity = register(browser)
    token = bearer(browser, identity)
    other = bearer(browser, identity)

    def post(path, data, headers=token):
        return browser.post(f"{BASE}/{path}", json=data, headers=headers)

    assert post("mfa/setup", {"password": "bad"}).status_code == 400
    setup = post("mfa/setup", {"password": PASSWORD}).json()
    code = pyotp.TOTP(setup["secret"]).now()
    proof = {"setup": setup["setup"], "code": code}
    assert post("mfa/enable", proof, other).status_code == 400
    enabled = post("mfa/enable", proof)
    codes = enabled.json()["recovery_codes"]
    assert len(set(codes)) == 8
    assert browser.get(f"{BASE}/session", headers=other).status_code == 401
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == identity["email"]))
        assert user.mfa_secret != setup["secret"]
        assert not set(codes).intersection(user.recovery_hashes)
    for path in ("login", "session"):
        assert post(path, identity).json()["detail"]["code"] == "mfa_required"
        assert post(path, {**identity, "mfa_code": code}).status_code == 403
    assert (
        browser.post(
            f"{BASE}/token", data={"username": identity["email"], "password": PASSWORD}
        ).status_code
        == 403
    )
    assert post("password/change", {"password": PASSWORD, "new_password": NEW}).status_code == 403
    attempt = {**identity, "mfa_code": codes[0]}
    assert post("login", attempt).status_code == 200
    assert post("login", attempt).status_code == 403
    assert post("mfa/disable", {"password": PASSWORD}).status_code == 403
    assert post("mfa/disable", {"password": PASSWORD, "mfa_code": codes[1]}).status_code == 204
    assert post("session", identity).status_code == 200


def test_password_reset_preserves_mfa_and_consumes_recovery_code(browser, inbox):
    identity = register(browser)
    email = identity["email"]

    def post(path, payload):
        return browser.post(f"{BASE}/{path}", json=payload)

    verification = inbox[email, "Verify your Tenor email"]
    assert post("verify-email", {**identity, "code": verification}).status_code == 204
    assert post("session", identity).status_code == 200
    setup = post("mfa/setup", {"password": PASSWORD}).json()
    totp = pyotp.TOTP(setup["secret"])
    enabled = post("mfa/enable", {"setup": setup["setup"], "code": totp.now()})
    recovery = enabled.json()["recovery_codes"][0]

    assert post("password/request", {"email": email}).status_code == 202
    reset = {"email": email, "code": inbox[email, "Reset your Tenor password"], "new_password": NEW}
    assert post("password/reset", reset).status_code == 403
    assert post("password/reset", {**reset, "mfa_code": recovery}).status_code == 204
    assert browser.get(f"{BASE}/session").status_code == 401
    updated = {**identity, "password": NEW}
    assert post("session", updated).status_code == 403
    assert post("session", {**updated, "mfa_code": recovery}).status_code == 403
    # Advance a single allowed interval without a sleep or relying on a clock boundary.
    fresh = totp.at(datetime.now(UTC), counter_offset=1)
    assert post("session", {**updated, "mfa_code": fresh}).status_code == 200


def verified_account(browser, inbox):
    identity = register(browser)
    code = inbox[identity["email"], "Verify your Tenor email"]
    assert browser.post(f"{BASE}/verify-email", json={**identity, "code": code}).status_code == 204
    return identity


def test_security_activity_scoped_alerts_and_logout(browser, inbox):
    first = verified_account(browser, inbox)
    second = verified_account(browser, inbox)
    email = first["email"]
    session = f"{BASE}/session"
    alerts = (email, "Tenor security alert - Signed in")
    headers = {"user-agent": "Firefox/133.0 (Windows) private-agent-string"}
    assert browser.get(f"{BASE}/security").status_code == 401
    assert browser.post(session, json={**first, "password": "bad"}).status_code == 401
    assert alerts not in inbox
    for _ in range(2):
        assert browser.post(session, json=first, headers=headers).status_code == 200
        assert browser.delete(session).status_code == 204
    assert len(inbox[alerts]) == 1
    assert "Firefox on Windows" in inbox[alerts][0]
    token = bearer(browser, first)
    assert len(inbox[alerts]) == 2
    assert "API token" in inbox[alerts][-1]
    history = browser.get(f"{BASE}/security", headers=token).json()["activity"]
    assert [entry["title"] for entry in history] == [
        "Signed in",
        "Signed out",
        "Signed in",
        "Signed out",
        "Signed in",
        "Email verified",
    ]
    assert history[1]["device"] == "Firefox on Windows"
    assert history[0]["device"] == "API token"
    assert set(history[0]) == {"id", "title", "device", "created_at", "used_recovery"}
    for private in (email, PASSWORD, "private-agent-string", token["Authorization"]):
        assert private not in str(history)
        assert private not in str(inbox[alerts])
    other = bearer(browser, second)
    own = browser.get(f"{BASE}/security", headers=other).json()["activity"]
    assert len(own) == 2
    assert {e["id"] for e in history}.isdisjoint(e["id"] for e in own)


def test_activity_retention_is_per_account(browser):
    first, second = register(browser), register(browser)
    token = bearer(browser, first)
    other = bearer(browser, second)
    with SessionLocal.begin() as db:
        user = account_security.locked_user(db, first["email"])
        for i in range(24):
            account_activity.record(db, user, account_activity.Action.SIGN_IN, f"Browser {i}")
    with SessionLocal() as db:
        rows = db.scalars(select(AuthActivity).join(User).where(User.email == first["email"])).all()
        assert len(rows) == 20
    activity = browser.get(f"{BASE}/security", headers=token).json()["activity"]
    assert [e["device"] for e in activity] == [f"Browser {i}" for i in range(23, 3, -1)]
    assert len(browser.get(f"{BASE}/security", headers=other).json()["activity"]) == 1


def test_replace_codes_requires_authenticator_and_revokes_old_access(browser, inbox):
    identity = verified_account(browser, inbox)
    email = identity["email"]
    assert browser.post(f"{BASE}/session", json=identity).status_code == 200
    path = f"{BASE}/mfa/recovery-codes"

    def replace(factor=None, password=PASSWORD):
        return browser.post(path, json={"password": password, "mfa_code": factor})

    assert replace().status_code == 409
    setup = browser.post(f"{BASE}/mfa/setup", json={"password": PASSWORD}).json()
    totp = pyotp.TOTP(setup["secret"])
    initial = totp.now()
    proof = {"setup": setup["setup"], "code": initial}
    old = browser.post(f"{BASE}/mfa/enable", json=proof).json()["recovery_codes"]
    before = bearer(browser, {**identity, "mfa_code": old[0]})
    subject = (email, "Tenor security alert - Recovery codes replaced")
    assert replace(password="wrong").status_code == 400
    for rejected in (None, initial, old[1]):
        assert replace(rejected).status_code == 403
    assert subject not in inbox
    status = browser.get(f"{BASE}/security").json()
    assert status["recovery_codes_left"] == 7
    assert status["activity"][0]["used_recovery"] is True
    fresh = totp.at(datetime.now(UTC), counter_offset=1)
    result = replace(fresh)
    assert result.status_code == 200 and result.headers["Cache-Control"] == "no-store"
    new = result.json()["recovery_codes"]
    assert len(set(new)) == 8 and set(old).isdisjoint(new)
    assert replace(fresh).status_code == 403
    assert len(inbox[subject]) == 1
    assert len(inbox[email, "Tenor security alert - Two-step verification enabled"]) == 1
    assert browser.get(f"{BASE}/session", headers=before).status_code == 401
    status = browser.get(f"{BASE}/security").json()
    assert status["mfa_enabled"] and status["recovery_codes_left"] == 8
    assert status["activity"][0]["title"] == "Recovery codes replaced"
    assert len(status["sessions"]) == 1
    assert status["sessions"][0]["current"]
    for private in (*old, *new, setup["secret"], PASSWORD):
        assert private not in str(status)
        assert private not in str(inbox)
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        assert set(user.recovery_hashes) == {account_security.digest(code) for code in new}
    for data in (identity, {**identity, "mfa_code": old[2]}):
        assert browser.post(f"{BASE}/login", json=data).status_code == 403
    bearer(browser, {**identity, "mfa_code": new[0]})
    assert browser.post(f"{BASE}/login", json={**identity, "mfa_code": new[0]}).status_code == 403
    alerts = inbox[email, "Tenor security alert - Signed in"]
    assert sum("A recovery code was used" in message for message in alerts) == 2
    disabled = browser.post(f"{BASE}/mfa/disable", json={"password": PASSWORD, "mfa_code": new[1]})
    assert disabled.status_code == 204
    alert = inbox[email, "Tenor security alert - Two-step verification disabled"]
    assert "A recovery code was used" in alert[0] and new[1] not in alert[0]


def test_alert_errors_do_not_undo_password_change(browser, inbox, monkeypatch, caplog):
    identity = verified_account(browser, inbox)
    assert browser.post(f"{BASE}/session", json=identity).status_code == 200

    def fail(*_args):
        raise OSError("private mail detail")

    monkeypatch.setattr(account_activity, "send_email", fail)
    result = browser.post(
        f"{BASE}/password/change", json={"password": PASSWORD, "new_password": NEW}
    )
    assert result.status_code == 204
    assert "alert delivery failed" in caplog.text
    assert "private mail detail" not in caplog.text
    assert browser.post(f"{BASE}/session", json={**identity, "password": NEW}).status_code == 200
    info = browser.get(f"{BASE}/security").json()
    assert info["activity"][1]["title"] == "Password changed"
