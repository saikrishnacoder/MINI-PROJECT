"""Auth and per-project access control tests."""

from collections.abc import Iterator
from datetime import UTC, datetime

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select

from app.config import get_settings
from app.main import app

client = TestClient(app)


@pytest.fixture(scope="module")
def users() -> Iterator[dict[str, dict[str, str]]]:
    """Two registered users with their bearer tokens."""
    created = {}
    for name in ("alice", "bob"):
        email = f"{name}-{datetime.now(UTC).timestamp()}@example.com"
        response = client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": "correct horse battery", "full_name": name},
        )
        assert response.status_code == 201, response.text
        token = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "correct horse battery"},
        ).json()["access_token"]
        created[name] = {"email": email, "token": token}
    yield created


@pytest.fixture(scope="module")
def alice_project(users: dict[str, dict[str, str]]) -> dict:
    """A project owned by alice."""
    response = client.post(
        "/api/v1/projects",
        json={"title": "Alice's project"},
        headers={"Authorization": f"Bearer {users['alice']['token']}"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_and_login_round_trip(users: dict[str, dict[str, str]]) -> None:
    login = client.post(
        "/api/v1/auth/login",
        json={"email": users["alice"]["email"], "password": "correct horse battery"},
    )
    assert login.status_code == 200
    assert login.json()["token_type"] == "bearer"

    me = client.get("/api/v1/projects", headers=_auth(users["alice"]["token"]))
    assert me.status_code == 200


def test_register_rejects_duplicate_email(users: dict[str, dict[str, str]]) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": users["alice"]["email"], "password": "another password"},
    )
    assert response.status_code == 409


def test_wrong_password_and_unknown_email_same_message() -> None:
    wrong_password = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody-known@example.com", "password": "whatever123"},
    )
    unknown_email = client.post(
        "/api/v1/auth/login",
        json={"email": "definitely-not@example.com", "password": "whatever123"},
    )
    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()


def test_expired_token_is_rejected() -> None:
    settings = get_settings()
    expired = jwt.encode(
        {"sub": "00000000-0000-0000-0000-000000000000", "exp": 1},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    response = client.get("/api/v1/projects", headers=_auth(expired))
    assert response.status_code == 401


def test_missing_or_garbage_token_is_rejected() -> None:
    assert client.get("/api/v1/projects").status_code == 401
    assert client.get("/api/v1/projects", headers=_auth("not-a-jwt")).status_code == 401


def test_user_b_cannot_read_user_a_project(
    users: dict[str, dict[str, str]], alice_project: dict
) -> None:
    response = client.get(
        f"/api/v1/projects/{alice_project['id']}", headers=_auth(users["bob"]["token"])
    )
    assert response.status_code == 404
    assert response.json() == {"detail": "Project not found"}


def test_user_b_cannot_list_user_a_project(
    users: dict[str, dict[str, str]], alice_project: dict
) -> None:
    response = client.get("/api/v1/projects", headers=_auth(users["bob"]["token"]))
    assert response.status_code == 200
    assert [project["id"] for project in response.json()] == []
    assert alice_project["id"] not in [project["id"] for project in response.json()]


def test_user_b_cannot_patch_user_a_project(
    users: dict[str, dict[str, str]], alice_project: dict
) -> None:
    response = client.patch(
        f"/api/v1/projects/{alice_project['id']}",
        json={"title": "hijacked"},
        headers=_auth(users["bob"]["token"]),
    )
    assert response.status_code == 404

    still = client.get(
        f"/api/v1/projects/{alice_project['id']}", headers=_auth(users["alice"]["token"])
    )
    assert still.json()["title"] == "Alice's project"


def test_viewer_cannot_edit(users: dict[str, dict[str, str]], alice_project: dict) -> None:
    # Promote bob to viewer on alice's project directly in the database.
    import uuid as uuid_module

    from sqlalchemy.orm import Session

    from app.models.users import ProjectMember, User

    settings = get_settings()
    engine = create_engine(settings.database_url)
    with Session(engine) as session:
        bob_id = session.execute(
            select(User.id).where(User.email == users["bob"]["email"])
        ).scalar_one()
        session.add(
            ProjectMember(
                project_id=uuid_module.UUID(alice_project["id"]),
                user_id=bob_id,
                role="viewer",
            )
        )
        session.commit()
    engine.dispose()

    read = client.get(
        f"/api/v1/projects/{alice_project['id']}", headers=_auth(users["bob"]["token"])
    )
    assert read.status_code == 200

    edit = client.patch(
        f"/api/v1/projects/{alice_project['id']}",
        json={"title": "viewer overreach"},
        headers=_auth(users["bob"]["token"]),
    )
    assert edit.status_code == 403


def test_owner_can_patch_own_project(users: dict[str, dict[str, str]], alice_project: dict) -> None:
    response = client.patch(
        f"/api/v1/projects/{alice_project['id']}",
        json={"title": "Renamed", "ai_enabled": False, "deadline": "2027-01-31"},
        headers=_auth(users["alice"]["token"]),
    )
    assert response.status_code == 200
    assert response.json()["title"] == "Renamed"
    assert response.json()["ai_enabled"] is False
