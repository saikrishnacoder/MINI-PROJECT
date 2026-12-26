"""Requirements: stable keys, append-only versions and confirmation rules."""

import uuid
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db import SessionLocal
from app.main import app
from app.models.requirements import Requirement
from app.models.users import Project, ProjectMember, User

client = TestClient(app)

PASSWORD = "correct horse battery"


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def owner() -> Iterator[dict[str, str]]:
    """A registered user who will own the test projects."""
    email = f"req-owner-{uuid.uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": "Owner"},
    )
    assert response.status_code == 201, response.text
    token = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD}).json()[
        "access_token"
    ]
    yield {"email": email, "token": token}


def _register(prefix: str) -> dict[str, str]:
    email = f"{prefix}-{uuid.uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": prefix},
    )
    assert response.status_code == 201, response.text
    token = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD}).json()[
        "access_token"
    ]
    return {"email": email, "token": token}


def _create_project(token: str, title: str = "Requirements project") -> str:
    response = client.post("/api/v1/projects", json={"title": title}, headers=_auth(token))
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _add_member(email: str, project_id: str, role: str) -> None:
    """Attach a user to a project with the given role, in the app's database."""
    with SessionLocal() as session:
        user_id = session.execute(select(User.id).where(User.email == email)).scalar_one()
        session.add(ProjectMember(project_id=uuid.UUID(project_id), user_id=user_id, role=role))
        session.commit()


def _create_requirement(token: str, project_id: str, text: str, **overrides) -> dict:
    body = {"text": text, "type": "functional", **overrides}
    response = client.post(
        f"/api/v1/projects/{project_id}/requirements", json=body, headers=_auth(token)
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_key_sequence_is_per_project(owner: dict[str, str]) -> None:
    first = _create_project(owner["token"], "First")
    second = _create_project(owner["token"], "Second")

    keys = [
        _create_requirement(owner["token"], first, f"Requirement {index}")["key"]
        for index in range(3)
    ]
    assert keys == ["REQ-001", "REQ-002", "REQ-003"]

    assert _create_requirement(owner["token"], second, "Other project")["key"] == "REQ-001"


def test_requirement_pages_keep_filters_and_project_scope(owner: dict[str, str]) -> None:
    token = owner["token"]
    headers = _auth(token)
    project = _create_project(token)
    other_project = _create_project(token)
    first = _create_requirement(token, project, "Send receipts", priority="high")
    _create_requirement(token, project, "Display prices", priority="low")
    last = _create_requirement(token, project, "Send audit reports", priority="high")
    foreign = _create_requirement(token, other_project, "Other project's requirement")
    url = f"/api/v1/projects/{project}/requirements/page"
    query = {"limit": 1, "priority": "high", "current_status": "draft"}

    response = client.get(url, params=query, headers=headers)
    assert response.status_code == 200, response.text
    page = response.json()
    assert [item["id"] for item in page["items"]] == [first["id"]]
    assert page["next_cursor"] == first["id"]
    assert page["active_count"] == page["pending_count"] == 3
    next_page = client.get(url, params={**query, "after": page["next_cursor"]}, headers=headers)
    assert [item["id"] for item in next_page.json()["items"]] == [last["id"]]
    assert next_page.json()["next_cursor"] is None
    assert client.get(url, params={"after": foreign["id"]}, headers=headers).status_code == 404


def test_requirement_pages_order_equal_timestamps_by_key(owner: dict[str, str]) -> None:
    project_id = _create_project(owner["token"])
    first = _create_requirement(owner["token"], project_id, "First requirement")
    second = _create_requirement(owner["token"], project_id, "Second requirement")
    tied_time = datetime(2026, 12, 25, tzinfo=UTC)

    with SessionLocal.begin() as session:
        rows = session.scalars(
            select(Requirement).where(
                Requirement.id.in_([uuid.UUID(first["id"]), uuid.UUID(second["id"])])
            )
        ).all()
        lower_id, higher_id = sorted(rows, key=lambda requirement: requirement.id.int)
        lower_id.key, higher_id.key = "TEMP-001", "TEMP-002"
        session.flush()
        lower_id.key, higher_id.key = "REQ-1000", "REQ-999"
        lower_id.created_at = higher_id.created_at = tied_time

    url = f"/api/v1/projects/{project_id}/requirements/page"
    headers = _auth(owner["token"])
    first_page = client.get(url, params={"limit": 1}, headers=headers).json()
    assert [item["key"] for item in first_page["items"]] == ["REQ-999"]
    second_page = client.get(
        url, params={"limit": 1, "after": first_page["next_cursor"]}, headers=headers
    ).json()
    assert [item["key"] for item in second_page["items"]] == ["REQ-1000"]
    assert second_page["next_cursor"] is None


def test_requirement_create_and_update_reject_nul_text(owner: dict[str, str]) -> None:
    project_id = _create_project(owner["token"])
    headers = _auth(owner["token"])
    path = f"/api/v1/projects/{project_id}/requirements"

    rejected = client.post(
        path, json={"text": "NUL\0 in requirement", "type": "functional"}, headers=headers
    )
    assert rejected.status_code == 422

    requirement = _create_requirement(owner["token"], project_id, "Valid requirement text")
    updated = client.patch(
        f"{path}/{requirement['id']}",
        json={"expected_version": 1, "text": "Invalid\0 update"},
        headers=headers,
    )
    assert updated.status_code == 422
    current = client.get(f"{path}/{requirement['id']}", headers=headers)
    assert current.status_code == 200
    assert current.json()["current_version"]["text"] == "Valid requirement text"


def test_concurrent_creation_gets_unique_sequential_keys(owner: dict[str, str]) -> None:
    project_id = _create_project(owner["token"])
    count = 8
    barrier = Barrier(count)

    def create(index: int) -> tuple[int, str]:
        worker = TestClient(app)
        barrier.wait()
        response = worker.post(
            f"/api/v1/projects/{project_id}/requirements",
            json={"text": f"Concurrent requirement {index}", "type": "functional"},
            headers=_auth(owner["token"]),
        )
        return response.status_code, response.json().get("key", "")

    with ThreadPoolExecutor(max_workers=count) as pool:
        results = list(pool.map(create, range(count)))

    assert [status_code for status_code, _ in results] == [201] * count
    keys = sorted(key for _, key in results)
    assert keys == [f"REQ-{number:03d}" for number in range(1, count + 1)]


def test_key_uses_the_persisted_counter(owner: dict[str, str]) -> None:
    project_id = _create_project(owner["token"])
    with SessionLocal.begin() as session:
        project = session.get(Project, uuid.UUID(project_id))
        project.next_requirement_number = 42

    assert (
        _create_requirement(owner["token"], project_id, "First after allocation")["key"]
        == "REQ-042"
    )
    assert _create_requirement(owner["token"], project_id, "Next allocation")["key"] == "REQ-043"


def test_concurrent_version_edits_conflict(owner: dict[str, str]) -> None:
    project_id = _create_project(owner["token"])
    requirement = _create_requirement(owner["token"], project_id, "Initial wording")
    path = f"/api/v1/projects/{project_id}/requirements/{requirement['id']}"

    def edit(text: str):
        return client.patch(
            path, headers=_auth(owner["token"]), json={"text": text, "expected_version": 1}
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(edit, ("First proposed edit", "Second proposed edit")))
    assert sorted(response.status_code for response in responses) == [200, 409]
    history = client.get(f"{path}/versions", headers=_auth(owner["token"]))
    assert [row["version_number"] for row in history.json()] == [1, 2]


def test_edit_appends_versions_and_leaves_older_rows_untouched(
    owner: dict[str, str],
) -> None:
    project_id = _create_project(owner["token"])
    created = _create_requirement(owner["token"], project_id, "First wording")
    requirement_id = created["id"]
    first_version = created["current_version"]

    second = client.patch(
        f"/api/v1/projects/{project_id}/requirements/{requirement_id}",
        json={"text": "Second wording", "expected_version": 1},
        headers=_auth(owner["token"]),
    )
    assert second.status_code == 200, second.text
    assert second.json()["current_version"]["version_number"] == 2
    assert second.json()["current_version"]["text"] == "Second wording"

    third = client.patch(
        f"/api/v1/projects/{project_id}/requirements/{requirement_id}",
        json={"text": "Third wording", "rationale": "Client clarified", "expected_version": 2},
        headers=_auth(owner["token"]),
    )
    assert third.status_code == 200, third.text
    assert third.json()["current_version"]["version_number"] == 3

    history = client.get(
        f"/api/v1/projects/{project_id}/requirements/{requirement_id}/versions",
        headers=_auth(owner["token"]),
    )
    assert history.status_code == 200, history.text
    versions = history.json()
    assert [version["version_number"] for version in versions] == [1, 2, 3]
    assert [version["text"] for version in versions] == [
        "First wording",
        "Second wording",
        "Third wording",
    ]
    # Version 1 is the row that was created; nothing about it changed.
    assert versions[0]["id"] == first_version["id"]
    assert versions[0]["created_at"] == first_version["created_at"]
    assert versions[2]["rationale"] == "Client clarified"
    assert len({version["id"] for version in versions}) == 3

    current = client.get(
        f"/api/v1/projects/{project_id}/requirements", headers=_auth(owner["token"])
    )
    assert current.status_code == 200
    assert current.json()[0]["current_version"]["text"] == "Third wording"


def test_viewer_cannot_create_or_edit(owner: dict[str, str]) -> None:
    viewer = _register("req-viewer")
    project_id = _create_project(owner["token"])
    _add_member(viewer["email"], project_id, "viewer")
    requirement = _create_requirement(owner["token"], project_id, "Original")

    read = client.get(f"/api/v1/projects/{project_id}/requirements", headers=_auth(viewer["token"]))
    assert read.status_code == 200

    create = client.post(
        f"/api/v1/projects/{project_id}/requirements",
        json={"text": "Viewer text", "type": "functional"},
        headers=_auth(viewer["token"]),
    )
    assert create.status_code == 403

    edit = client.patch(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}",
        json={"text": "Viewer edit"},
        headers=_auth(viewer["token"]),
    )
    assert edit.status_code == 403

    history = client.get(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions",
        headers=_auth(owner["token"]),
    )
    assert [version["text"] for version in history.json()] == ["Original"]


def test_editor_cannot_confirm(owner: dict[str, str]) -> None:
    editor = _register("req-editor")
    project_id = _create_project(owner["token"])
    _add_member(editor["email"], project_id, "editor")
    requirement = _create_requirement(owner["token"], project_id, "Needs review")

    confirm = client.post(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions/1/confirm",
        headers=_auth(editor["token"]),
    )
    assert confirm.status_code == 403

    # Sending `confirmed` while editing is refused the same way.
    edit = client.patch(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}",
        json={"text": "Needs review", "validation_status": "confirmed", "expected_version": 1},
        headers=_auth(editor["token"]),
    )
    assert edit.status_code == 403

    history = client.get(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions",
        headers=_auth(owner["token"]),
    )
    assert len(history.json()) == 1
    assert history.json()[0]["validation_status"] == "unvalidated"

    forged_status = client.patch(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}",
        json={"current_status": "approved", "expected_version": 1},
        headers=_auth(editor["token"]),
    )
    assert forged_status.status_code == 403


def test_approver_confirms_latest_version(owner: dict[str, str]) -> None:
    approver = _register("req-approver")
    project_id = _create_project(owner["token"])
    _add_member(approver["email"], project_id, "approver")
    requirement = _create_requirement(owner["token"], project_id, "Ready to freeze")

    confirm = client.post(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions/1/confirm",
        headers=_auth(approver["token"]),
    )
    assert confirm.status_code == 200, confirm.text
    confirmed = confirm.json()
    assert confirmed["validation_status"] == "confirmed"
    assert confirmed["version_number"] == 2
    assert confirmed["text"] == "Ready to freeze"

    history = client.get(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions",
        headers=_auth(owner["token"]),
    )
    versions = history.json()
    assert [version["validation_status"] for version in versions] == [
        "unvalidated",
        "confirmed",
    ]
    assert versions[0]["text"] == versions[1]["text"]

    # Confirming a stale version is a conflict, not a silent rewrite.
    stale = client.post(
        f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions/1/confirm",
        headers=_auth(approver["token"]),
    )
    assert stale.status_code == 409


def test_outsider_gets_404_for_requirements(owner: dict[str, str]) -> None:
    outsider = _register("req-outsider")
    project_id = _create_project(owner["token"])
    requirement = _create_requirement(owner["token"], project_id, "Hidden")

    for response in (
        client.get(
            f"/api/v1/projects/{project_id}/requirements",
            headers=_auth(outsider["token"]),
        ),
        client.get(
            f"/api/v1/projects/{project_id}/requirements/{requirement['id']}",
            headers=_auth(outsider["token"]),
        ),
        client.get(
            f"/api/v1/projects/{project_id}/requirements/{requirement['id']}/versions",
            headers=_auth(outsider["token"]),
        ),
    ):
        assert response.status_code == 404


def test_validation_status_is_checked(owner: dict[str, str]) -> None:
    project_id = _create_project(owner["token"])
    response = client.post(
        f"/api/v1/projects/{project_id}/requirements",
        json={"text": "Bad score", "type": "functional", "quality_score": 101},
        headers=_auth(owner["token"]),
    )
    assert response.status_code == 422

    bad_status = client.post(
        f"/api/v1/projects/{project_id}/requirements",
        json={"text": "Bad status", "type": "functional", "validation_status": "maybe"},
        headers=_auth(owner["token"]),
    )
    assert bad_status.status_code == 422
