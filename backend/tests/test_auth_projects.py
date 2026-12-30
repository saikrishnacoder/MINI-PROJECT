"""Auth and per-project access control tests."""

from collections.abc import Iterator
from datetime import UTC, datetime
from decimal import Decimal

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from test_architecture import add_developer
from test_baselines import register

from app.config import get_settings
from app.main import app, create_app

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


def test_project_creation_saves_initial_requirement_drafts() -> None:
    _, owner = register()
    response = client.post(
        "/api/v1/projects",
        json={
            "title": "Recording rooms",
            "initial_requirements": [
                {
                    "text": "Members can reserve an available room.",
                    "type": "functional",
                    "source": "Manual requirement tree · Core workflow",
                },
                {
                    "text": "Only staff can change room availability.",
                    "type": "constraint",
                    "source": "Manual requirement tree · Permissions",
                    "acceptance_criterion": "A member cannot edit the room schedule.",
                },
            ],
        },
        headers=owner,
    )
    assert response.status_code == 201, response.text

    requirements = client.get(
        f"/api/v1/projects/{response.json()['id']}/requirements/page",
        params={"limit": 30},
        headers=owner,
    )
    assert requirements.status_code == 200, requirements.text
    items = requirements.json()["items"]
    assert [item["key"] for item in items] == ["REQ-001", "REQ-002"]
    assert [item["current_version"]["source"] for item in items] == [
        "Manual requirement tree · Core workflow",
        "Manual requirement tree · Permissions",
    ]
    assert items[1]["current_version"]["acceptance_criterion"] == (
        "A member cannot edit the room schedule."
    )


def test_register_rejects_duplicate_email(users: dict[str, dict[str, str]]) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": users["alice"]["email"], "password": "another password"},
    )
    assert response.status_code == 409


def test_register_rejects_nul_in_name_and_weak_password() -> None:
    for suffix, body in (
        ("name-nul", {"password": "correct horse battery", "full_name": "Ada\0Lovelace"}),
        ("weak-password", {"password": "aaaaaaaa"}),
    ):
        response = client.post(
            "/api/v1/auth/register",
            json={"email": f"{suffix}-{datetime.now(UTC).timestamp()}@example.com", **body},
        )
        assert response.status_code == 422


def test_project_title_is_trimmed_and_blank_titles_are_not_created() -> None:
    _, headers = register()
    before = client.get("/api/v1/projects", headers=headers).json()

    blank = client.post("/api/v1/projects", json={"title": " \t\n "}, headers=headers)
    assert blank.status_code == 422
    assert client.get("/api/v1/projects", headers=headers).json() == before

    created = client.post("/api/v1/projects", json={"title": "  Trimmed title  "}, headers=headers)
    assert created.status_code == 201, created.text
    assert created.json()["title"] == "Trimmed title"


@pytest.mark.parametrize(
    "body",
    [
        {"title": "Project\0 title"},
        {"description": "Project brief\0 text", "title": "NUL brief"},
        {
            "title": "Nested requirement",
            "initial_requirements": [{"text": "Cannot persist\0 this", "type": "functional"}],
        },
    ],
)
def test_create_project_rejects_nul_text(users, body) -> None:
    response = client.post("/api/v1/projects", json=body, headers=_auth(users["alice"]["token"]))
    assert response.status_code == 422


def test_patch_project_rejects_nul_text_without_saving(users, alice_project) -> None:
    headers = _auth(users["alice"]["token"])
    path = f"/api/v1/projects/{alice_project['id']}"
    before = client.get(path, headers=headers).json()

    response = client.patch(path, json={"description": "Invalid\0 text"}, headers=headers)
    assert response.status_code == 422
    assert client.get(path, headers=headers).json() == before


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
        {"sub": "00000000-0000-0000-0000-000000000000", "iat": 0, "exp": 1},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    response = client.get("/api/v1/projects", headers=_auth(expired))
    assert response.status_code == 401


def test_browser_session_requires_csrf_header_and_clears_on_logout(users, monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "environment", "production")
    with TestClient(app, base_url="https://testserver") as browser:
        payload = {"email": users["alice"]["email"], "password": "correct horse battery"}
        path = "/api/v1/auth/session"
        browser_header = {"X-Tenor-Request": "1"}
        assert browser.post(path, json=payload).status_code == 403
        login = browser.post(path, json=payload, headers=browser_header)
        assert login.status_code == 200
        assert login.json()["email"] == payload["email"]
        assert "access_token" not in login.json()
        cookie = login.headers["set-cookie"].lower()
        assert all(flag in cookie for flag in ("httponly", "samesite=strict", "secure"))
        assert login.headers["cache-control"] == "no-store"
        assert browser.get(path).json()["email"] == payload["email"]
        assert browser.post("/api/v1/projects", json={"title": "Example"}).status_code == 403
        assert browser.get("/api/v1/projects").status_code == 200
        assert browser.delete(path).status_code == 403
        assert browser.delete(path, headers=browser_header).status_code == 204
        assert browser.get(path).status_code == 401


def test_validation_error_omits_password_and_personal_input() -> None:
    password = "sensitive-password-" * 12
    email = "sensitive email input"
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 422
    assert password not in response.text
    assert email not in response.text


def test_auth_attempts_share_a_limit_across_credential_endpoints(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "auth_attempts_per_minute", 2)
    monkeypatch.setattr("app.rate_limit.monotonic", lambda: 120.0)
    with TestClient(create_app()) as limited:
        assert limited.post("/api/v1/auth/login", json={}).status_code == 422
        assert limited.post("/api/v1/auth/register", json={}).status_code == 422
        response = limited.post("/api/v1/auth/session", json={})
        assert response.status_code == 429
        assert response.headers["retry-after"] == "60"
        assert limited.get("/api/v1/health").status_code == 200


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


def test_trial_design_is_saved_with_the_private_project(users, alice_project) -> None:
    alice = _auth(users["alice"]["token"])
    bob = _auth(users["bob"]["token"])
    _, owner = register()
    legacy = client.get(f"/api/v1/projects/{alice_project['id']}", headers=alice).json()
    assert legacy["trial_design"] is None

    design = {
        "version": 1,
        "goal": "Members can reserve rooms.",
        "users": ["Members"],
        "success_check": "A member can confirm a slot.",
        "workflow": [
            {
                "actor": "Members",
                "action": "reserve rooms",
                "source": "Members can reserve rooms.",
                "kind": "booking",
                "component": "Availability and scheduling",
                "record": "Reservation",
                "rule": "Recheck availability before confirming a slot.",
                "acceptance_check": "A member can confirm a slot.",
            }
        ],
    }
    response = client.post(
        "/api/v1/projects",
        headers=owner,
        json={"title": "Rooms", "description": design["goal"], "trial_design": design},
    )
    assert response.status_code == 201, response.text
    path = f"/api/v1/projects/{response.json()['id']}"
    assert client.get(path, headers=owner).json()["trial_design"] == design
    assert client.get(path, headers=bob).status_code == 404

    draft_path = f"{path}/requirements/from-trial"
    assert client.post(draft_path, headers=bob).status_code == 404
    assert client.post(draft_path, headers=owner).json() == {"created_count": 1}
    assert client.post(draft_path, headers=owner).json() == {"created_count": 0}
    [requirement] = client.get(f"{path}/requirements", headers=owner).json()
    assert requirement["current_version"]["text"] == "Members must be able to reserve rooms."
    assert requirement["current_version"]["validation_status"] == "unvalidated"
    assert requirement["current_version"]["source"] == "Trial design · step 1"
    review = client.post(
        f"{path}/requirements/{requirement['id']}/versions/1/confirm", headers=owner
    )
    assert review.status_code == 200, review.text
    candidate = client.get(f"{path}/baselines/candidate", headers=owner).json()
    baseline = client.post(
        f"{path}/baselines", headers=owner, json={"expected_hash": candidate["hash"]}
    ).json()
    sealed_version = baseline["manifest"]["requirements"][0]["version_id"]

    revisions = f"{path}/architecture/revisions"
    params = {"baseline_id": baseline["id"]}
    response = client.get(f"{revisions}/trial-draft", headers=owner, params=params)
    assert response.status_code == 200, response.text
    model = response.json()
    assert model["nodes"][0]["name"] == "Availability and scheduling"
    assert model["nodes"][0]["requirement_version_ids"] == [sealed_version]
    assert model["tests"][0]["expected_result"] == "A member can confirm a slot."
    assert client.get(revisions, headers=owner, params=params).json() == []
    saved = client.post(
        revisions,
        headers=add_developer(path.rsplit("/", 1)[-1]),
        json={**params, "expected_revision": 0, "model": model},
    )
    assert saved.status_code == 200, saved.text


def test_user_b_cannot_list_user_a_project(
    users: dict[str, dict[str, str]], alice_project: dict
) -> None:
    response = client.get("/api/v1/projects", headers=_auth(users["bob"]["token"]))
    assert response.status_code == 200
    assert [project["id"] for project in response.json()] == []
    assert alice_project["id"] not in [project["id"] for project in response.json()]


def test_trial_review_is_saved_and_constraints_import_as_separate_drafts():
    _, owner = register()
    source = "A slot may be confirmed only once."
    scenario = "Attempt a second confirmation and verify that the original booking stays unchanged."
    design = {
        "version": 1,
        "goal": "Manage offers.",
        "users": ["Staff"],
        "success_check": None,
        "workflow": [
            {
                "actor": "Staff",
                "action": "confirm an offer",
                "source": source,
                "kind": "booking",
                "component": "Offers",
                "record": "Offer",
                "rule": "Confirm the offer.",
                "acceptance_check": "Confirm an active offer and see that it is booked.",
            }
        ],
        "review": {
            "assumptions": [
                {"statement": "Use a shared queue.", "source": source, "decision": "deferred"}
            ],
            "open_questions": [
                {"question": "Who confirms?", "source": source, "answer": "Clinic staff."}
            ],
            "constraints": [{"source": source, "acceptance_check": scenario}],
        },
    }
    created = client.post(
        "/api/v1/projects", headers=owner, json={"title": "Slots", "trial_design": design}
    )
    assert created.status_code == 201, created.text
    path = f"/api/v1/projects/{created.json()['id']}"
    saved = client.get(path, headers=owner).json()["trial_design"]["review"]
    assert saved["assumptions"][0]["decision"] == "deferred"
    assert saved["open_questions"][0]["answer"] == "Clinic staff."
    assert client.post(f"{path}/requirements/from-trial", headers=owner).json() == {
        "created_count": 2
    }
    assert client.post(f"{path}/requirements/from-trial", headers=owner).json() == {
        "created_count": 0
    }
    requirements = client.get(f"{path}/requirements", headers=owner).json()
    constraint = next(item for item in requirements if item["type"] == "constraint")
    assert constraint["current_version"]["text"] == source
    assert constraint["current_version"]["acceptance_criterion"] == scenario
    assert constraint["current_version"]["validation_status"] == "unvalidated"
    for item in requirements:
        assert (
            client.post(
                f"{path}/requirements/{item['id']}/versions/1/confirm", headers=owner
            ).status_code
            == 200
        )
    candidate = client.get(f"{path}/baselines/candidate", headers=owner).json()
    baseline = client.post(
        f"{path}/baselines", headers=owner, json={"expected_hash": candidate["hash"]}
    ).json()
    model = client.get(
        f"{path}/architecture/revisions/trial-draft",
        headers=owner,
        params={"baseline_id": baseline["id"]},
    ).json()
    constraint_version = next(
        item["version_id"]
        for item in baseline["manifest"]["requirements"]
        if item["requirement_id"] == constraint["id"]
    )
    assert (
        next(
            test
            for test in model["tests"]
            if test["requirement_version_ids"] == [constraint_version]
        )["expected_result"]
        == scenario
    )


def test_project_pages_are_bounded_and_membership_scoped(users, alice_project) -> None:
    alice = _auth(users["alice"]["token"])
    bob = _auth(users["bob"]["token"])
    created = client.post("/api/v1/projects", json={"title": "Newest project"}, headers=alice)
    assert created.status_code == 201
    first = client.get("/api/v1/projects/page", params={"limit": 1}, headers=alice)
    assert first.status_code == 200
    assert first.headers["server-timing"].startswith("api;dur=")
    page = first.json()
    assert [item["id"] for item in page["items"]] == [created.json()["id"]]
    params = {"limit": 1, "after": page["next_cursor"]}
    last = client.get("/api/v1/projects/page", params=params, headers=alice).json()
    assert [item["id"] for item in last["items"]] == [alice_project["id"]]
    assert last["next_cursor"] is None
    assert client.get("/api/v1/projects/page", params=params, headers=bob).status_code == 404
    assert (
        client.get("/api/v1/projects/page", params={"limit": 101}, headers=alice).status_code == 422
    )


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


@pytest.mark.parametrize(
    "field,value", [("title", None), ("ai_enabled", None), ("budget_limit", -1)]
)
def test_create_project_rejects_invalid_settings(users, field, value) -> None:
    response = client.post(
        "/api/v1/projects",
        json={"title": "Invalid settings", field: value},
        headers=_auth(users["alice"]["token"]),
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]


@pytest.mark.parametrize(
    "field,value", [("title", None), ("ai_enabled", None), ("budget_limit", -1)]
)
def test_patch_project_rejects_invalid_settings_without_saving_other_changes(
    users, alice_project, field, value
) -> None:
    path = f"/api/v1/projects/{alice_project['id']}"
    headers = _auth(users["alice"]["token"])
    before = client.get(path, headers=headers).json()

    with TestClient(app, raise_server_exceptions=False) as browser:
        response = browser.patch(
            path, json={"description": "Should not be saved", field: value}, headers=headers
        )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]
    assert client.get(path, headers=headers).json() == before


def test_owner_can_clear_optional_settings_and_preserve_omitted_fields(users) -> None:
    headers = _auth(users["alice"]["token"])
    options = {"description": "Initial brief", "budget_limit": "25.00", "deadline": "2027-01-31"}
    created = client.post(
        "/api/v1/projects",
        json={"title": "Clearable settings", "ai_enabled": False, **options},
        headers=headers,
    )
    assert created.status_code == 201
    path = f"/api/v1/projects/{created.json()['id']}"

    zero_budget = client.patch(path, json={"budget_limit": 0}, headers=headers)
    assert zero_budget.status_code == 200
    assert Decimal(zero_budget.json()["budget_limit"]) == 0
    assert zero_budget.json()["description"] == options["description"]
    assert zero_budget.json()["deadline"] == options["deadline"]

    cleared = client.patch(path, json=dict.fromkeys(options), headers=headers)
    assert cleared.status_code == 200
    saved = client.get(path, headers=headers).json()
    assert all(saved[field] is None for field in options)
    assert saved["title"] == "Clearable settings"
    assert saved["ai_enabled"] is False
