"""Real Postgres tests for private exports, retention and account closure."""

from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pyotp
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from test_architecture import create_scope
from test_changes import create_model

from app.db import SessionLocal
from app.main import create_app
from app.models import (
    AccountMap,
    Baseline,
    Clarification,
    Project,
    ProjectInvitation,
    ProjectMember,
    PrototypeShare,
    User,
)
from app.models.users import AuthActivity, AuthSession
from app.services import account_export, account_security

BASE = "/api/v1/auth"
HEADER = {"X-Tenor-Request": "1"}
PASSWORD = "disposable password"


def register(client):
    identity = {"email": f"privacy-{uuid4()}@example.com", "password": PASSWORD}
    assert client.post(f"{BASE}/register", json=identity).status_code == 201
    result = client.post(f"{BASE}/session", json=identity, headers=HEADER)
    assert result.status_code == 200
    return result.json()


def project(client, title):
    result = client.post("/api/v1/projects", json={"title": title}, headers=HEADER)
    assert result.status_code == 201
    return result.json()["id"]


def closure(user, **successors):
    return dict(
        account_id=user["id"], password=PASSWORD, confirmation="DELETE", successors=successors
    )


def test_export_scopes_each_page_and_excludes_credentials(monkeypatch):
    monkeypatch.setattr(account_export, "PAGE_SIZE", 1)
    with TestClient(create_app(), headers=HEADER) as client, TestClient(create_app()) as other:
        path = f"{BASE}/account/export"
        assert client.get(path).status_code == 401
        owner = register(client)
        teammate = register(other)
        shared = project(client, "Shared project")
        project(other, "Not visible")
        uid = UUID(owner["id"])
        with SessionLocal.begin() as session:
            session.add(AccountMap(user_id=uid, version=4, snapshot={"draft": "private draft"}))
            session.add(
                ProjectMember(project_id=UUID(shared), user_id=UUID(teammate["id"]), role="editor")
            )
            session.add_all(
                Clarification(
                    project_id=UUID(shared), question=question, created_by_id=UUID(author["id"])
                )
                for author, question in [(owner, "My question"), (teammate, "Their question")]
            )
        info = client.get(path)
        assert info.headers["cache-control"] == "no-store"
        assert info.json()["saved_map"] == {"draft": "private draft"}
        assert set(info.json()["sessions"][0]) == {"device", "created_at", "expires_at"}
        assert info.json()["activity"][0]["title"] == "Signed in"
        assert other.get(path).json()["saved_map"] is None
        assert (
            client.post(path + "/records", json={"account_id": teammate["id"]}).status_code == 403
        )
        first = client.post(path + "/records", json={"account_id": owner["id"]}).json()
        assert first["records"][0]["title"] == "Shared project"
        assert first["records"][0]["role"] == "owner"
        assert first["next_cursor"]
        last = client.post(
            path + "/records", json={"account_id": owner["id"], "after": first["next_cursor"]}
        ).json()
        assert last["records"][0]["question"] == "My question"
        assert last["next_cursor"] is None
        for secret in [
            PASSWORD,
            "hashed_password",
            "mfa_secret",
            "recovery_hashes",
            teammate["email"],
            "Not visible",
            "Their question",
        ]:
            assert secret not in str([info.json(), first, last])


def enable_factor(client):
    setup = client.post(f"{BASE}/mfa/setup", json={"password": PASSWORD}).json()
    proof = {"setup": setup["setup"], "code": pyotp.TOTP(setup["secret"]).now()}
    return client.post(f"{BASE}/mfa/enable", json=proof).json()["recovery_codes"]


def test_clear_history_requires_fresh_proof_and_leaves_one_security_event():
    with TestClient(create_app(), headers=HEADER) as client, TestClient(create_app()) as other:
        owner = register(client)
        register(other)
        codes = enable_factor(client)
        path = f"{BASE}/activity/clear"
        proof = {"account_id": owner["id"], "password": PASSWORD}
        assert client.post(path, json=proof).status_code == 403
        proof["mfa_code"] = codes[0]
        assert client.post(path, json={**proof, "password": "wrong"}).status_code == 400
        assert client.post(path, json=proof).status_code == 204
        data = client.get(f"{BASE}/security").json()
        assert len(data["sessions"]) == 1
        assert [event["title"] for event in data["activity"]] == ["Security history cleared"]
        assert data["activity"][0]["used_recovery"]
        assert client.post(path, json=proof).status_code == 403
        assert other.get(f"{BASE}/security").json()["activity"][0]["title"] == "Signed in"


def test_delete_requires_confirmation_and_revokes_every_session():
    with TestClient(create_app()) as client, TestClient(create_app()) as other:
        owner = register(client)
        uid = UUID(owner["id"])
        identity = {"email": owner["email"], "password": PASSWORD}
        token = other.post(f"{BASE}/login", json=identity).json()["access_token"]
        data = closure(owner)
        path = f"{BASE}/account/delete"
        assert client.post(path, json=data).status_code == 403
        client.headers.update(HEADER)
        assert client.post(path, json={**data, "confirmation": "cancel"}).status_code == 422
        assert client.post(path, json={**data, "account_id": str(uuid4())}).status_code == 403
        assert client.post(path, json={**data, "password": "incorrect"}).status_code == 400
        assert client.post(path, json=data).status_code == 204
        assert "tenor_session" not in client.cookies
        assert (
            other.get(f"{BASE}/security", headers={"Authorization": f"Bearer {token}"}).status_code
            == 401
        )
        with SessionLocal() as session:
            actor = session.get(User, uid)
            assert actor.hashed_password == User.DISABLED_PASSWORD
            assert actor.email != owner["email"] and not actor.email_verified
            assert session.scalar(select(AuthSession).where(AuthSession.user_id == uid)) is None


def test_deletion_rechecks_ownership_and_preserves_sealed_project_evidence():
    with TestClient(create_app(), headers=HEADER) as client, TestClient(create_app()) as other:
        owner = register(client)
        teammate = register(other)
        uid = UUID(owner["id"])
        tid = UUID(teammate["id"])
        shared = project(client, "Shared")
        token = client.post(
            f"{BASE}/login", json={"email": owner["email"], "password": PASSWORD}
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        solo, scope, _ = create_scope(headers, "Solo")
        baseline = UUID(scope["id"])
        rev = UUID(create_model(f"/api/v1/projects/{solo}", headers, scope)["id"])
        joined = project(other, "Teammate project")
        codes = enable_factor(client)
        private = UUID(solo)
        with SessionLocal.begin() as session:
            # The architecture helper adds a reviewer. Simulate that member leaving.
            session.execute(
                delete(ProjectMember).where(
                    ProjectMember.project_id == private, ProjectMember.user_id != uid
                )
            )
            session.add(ProjectMember(project_id=UUID(joined), user_id=uid, role="viewer"))
            session.add(AccountMap(user_id=uid, version=1, snapshot={"draft": "private"}))
            expires = datetime.now(UTC) + timedelta(days=1)
            session.add(
                PrototypeShare(
                    id=(share := uuid4()),
                    architecture_revision_id=rev,
                    prototype_revision=1,
                    model={},
                    expires_at=expires,
                )
            )
            session.add(
                ProjectInvitation(
                    code_hash="c" * 64,
                    project_id=private,
                    email=teammate["email"],
                    role="viewer",
                    expires_at=expires,
                )
            )
            session.add(
                ProjectInvitation(
                    code_hash="d" * 64,
                    project_id=UUID(joined),
                    email=owner["email"],
                    role="viewer",
                    expires_at=expires,
                )
            )
        review = client.get(f"{BASE}/account/deletion-review").json()
        assert review["joined_count"] == 1
        assert len(review["owned"]) == 2
        assert all(not p["teammates"] for p in review["owned"])
        path = f"{BASE}/account/delete"
        payload = closure(owner, **{solo: None, shared: None})
        assert client.post(path, json=payload).status_code == 403
        payload["mfa_code"] = codes[0]
        with SessionLocal.begin() as session:
            session.add(ProjectMember(project_id=UUID(shared), user_id=tid, role="editor"))
        # An invitation accepted after preview must prevent archiving. The entire
        # transaction rolls back, including consumption of the recovery code.
        assert client.post(path, json=payload).status_code == 409
        payload["successors"][shared] = str(uuid4())
        assert client.post(path, json=payload).status_code == 409
        assert client.get("/api/v1/projects").status_code == 200
        payload["successors"][shared] = str(tid)
        assert client.post(path, json=payload).status_code == 204
        assert other.get(f"/api/v1/projects/{shared}/team").json()[0]["role"] == "owner"
        with SessionLocal() as session:
            actor = session.get(User, uid)
            assert "@" not in actor.email and actor.hashed_password == User.DISABLED_PASSWORD
            assert not any(
                [
                    actor.full_name,
                    actor.email_verified_at,
                    actor.mfa_secret,
                    actor.recovery_hashes,
                    actor.mfa_last_step,
                ]
            )
            assert account_security.locked_user(session, actor.email) is None
            for model in [AccountMap, AuthSession, AuthActivity, ProjectMember]:
                assert session.scalar(select(model).where(model.user_id == uid)) is None
            assert session.get(Project, private).status == "archived"
            assert session.get(Baseline, baseline).sealed_by_id == uid
            assert session.get(PrototypeShare, share).revoked_at
            assert session.get(ProjectInvitation, "c" * 64) is None
            assert session.get(ProjectInvitation, "d" * 64) is None
            assert session.get(Project, UUID(shared)).owner_id == tid
            assert session.get(Project, UUID(joined)).owner_id == tid
        identity = {"email": owner["email"], "password": PASSWORD}
        assert client.post(f"{BASE}/session", json=identity).status_code == 401
        assert client.post(f"{BASE}/register", json=identity).status_code == 201
        assert client.post(f"{BASE}/session", json=identity).status_code == 200
        assert client.get("/api/v1/projects").json() == []
