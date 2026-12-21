"""The AI harness over HTTP: run a task, read the execution log, enforce roles."""

import uuid
from datetime import UTC, datetime

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.main import app
from app.models.users import ProjectMember, User

client = TestClient(app)
PASSWORD = "correct horse battery"


def _register(name: str) -> dict[str, str]:
    email = f"{name}-{uuid.uuid4().hex}@example.com"
    created = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": name},
    )
    assert created.status_code == 201, created.text
    token = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD}).json()[
        "access_token"
    ]
    return {"email": email, "token": token}


def _auth(actor: dict[str, str]) -> dict[str, str]:
    return {"Authorization": f"Bearer {actor['token']}"}


def _project(actor: dict[str, str], *, ai_enabled: bool = True) -> dict:
    created = client.post(
        "/api/v1/projects",
        json={"title": "Checkout rewrite", "ai_enabled": ai_enabled},
        headers=_auth(actor),
    )
    assert created.status_code == 201, created.text
    return created.json()


def _add_member(project_id: str, email: str, role: str) -> None:
    engine = create_engine(get_settings().database_url)
    with Session(engine) as session:
        user_id = session.execute(select(User.id).where(User.email == email)).scalar_one()
        session.add(ProjectMember(project_id=uuid.UUID(project_id), user_id=user_id, role=role))
        session.commit()
    engine.dispose()


def test_run_requires_a_token() -> None:
    response = client.post(
        f"/api/v1/projects/{uuid.uuid4()}/ai/run",
        json={"task": "smoke_test", "context": {}},
    )
    assert response.status_code == 401


def test_editor_runs_smoke_task_and_the_rows_come_back_from_the_api() -> None:
    owner = _register(f"ai-owner-{datetime.now(UTC).timestamp()}")
    project = _project(owner)

    response = client.post(
        f"/api/v1/projects/{project['id']}/ai/run",
        json={"task": "smoke_test", "context": {"notes": "mail ada@example.com"}},
        headers=_auth(owner),
    )
    assert response.status_code == 200, response.text
    body = response.json()

    execution = body["execution"]
    assert execution["project_id"] == project["id"]
    assert execution["task"] == "smoke_test"
    assert execution["prompt_version"] == "v1"
    assert execution["model"] == "fake"
    assert len(execution["input_hash"]) == 64
    assert body["output"]["items"][0]["title"] == "Harness self-check"
    assert len(body["suggestions"]) == 1
    assert body["suggestions"][0]["status"] == "pending"
    assert body["suggestions"][0]["execution_id"] == execution["id"]

    listed = client.get(f"/api/v1/projects/{project['id']}/ai/executions", headers=_auth(owner))
    assert listed.status_code == 200
    assert [row["id"] for row in listed.json()] == [execution["id"]]


def test_viewer_may_read_the_log_but_not_run_a_task() -> None:
    owner = _register(f"ai-owner-{uuid.uuid4().hex}")
    viewer = _register(f"ai-viewer-{uuid.uuid4().hex}")
    project = _project(owner)
    _add_member(project["id"], viewer["email"], "viewer")

    read = client.get(f"/api/v1/projects/{project['id']}/ai/executions", headers=_auth(viewer))
    assert read.status_code == 200
    assert read.json() == []

    run = client.post(
        f"/api/v1/projects/{project['id']}/ai/run",
        json={"task": "smoke_test", "context": {}},
        headers=_auth(viewer),
    )
    assert run.status_code == 403
    assert run.json()["detail"] == "Insufficient role"


def test_outsider_gets_404_not_403() -> None:
    owner = _register(f"ai-owner-{uuid.uuid4().hex}")
    outsider = _register(f"ai-outsider-{uuid.uuid4().hex}")
    project = _project(owner)

    response = client.post(
        f"/api/v1/projects/{project['id']}/ai/run",
        json={"task": "smoke_test", "context": {}},
        headers=_auth(outsider),
    )
    assert response.status_code == 404


def test_ai_off_project_refuses_the_run_with_a_clear_message() -> None:
    owner = _register(f"ai-owner-{uuid.uuid4().hex}")
    project = _project(owner, ai_enabled=False)

    response = client.post(
        f"/api/v1/projects/{project['id']}/ai/run",
        json={"task": "smoke_test", "context": {}},
        headers=_auth(owner),
    )
    assert response.status_code == 409
    assert "disabled" in response.json()["detail"]

    listed = client.get(f"/api/v1/projects/{project['id']}/ai/executions", headers=_auth(owner))
    assert listed.json() == []


def test_unknown_task_is_rejected_before_any_call() -> None:
    owner = _register(f"ai-owner-{uuid.uuid4().hex}")
    project = _project(owner)

    response = client.post(
        f"/api/v1/projects/{project['id']}/ai/run",
        json={"task": "not_a_task", "context": {}},
        headers=_auth(owner),
    )
    assert response.status_code == 400
    assert "Unknown AI task" in response.json()["detail"]


def test_project_ideas_use_saved_review_material_and_can_be_reopened() -> None:
    owner = _register("ideas-owner")
    project = _project(owner)
    path = f"/api/v1/projects/{project['id']}"
    headers = _auth(owner)
    request = {"task": "project_ideas", "context": {"requirements": [{"ref": "FORGED"}]}}
    assert client.get(f"{path}/ai/ideas", headers=headers).json() is None
    assert client.post(f"{path}/ai/run", headers=headers, json=request).status_code == 409

    created = client.post(
        f"{path}/requirements",
        headers=headers,
        json={"type": "functional", "text": "Staff need to confirm a room reservation."},
    )
    assert created.status_code == 201, created.text
    response = client.post(f"{path}/ai/run", headers=headers, json=request)
    assert response.status_code == 200, response.text
    run = response.json()
    idea = run["output"]["items"][0]
    assert idea["basis"] == f"{created.json()['key']} v1"
    assert "confirm a room reservation" in idea["problem"]
    assert run["suggestions"] == []
    assert client.get(f"{path}/ai/ideas", headers=headers).json() == {
        "execution": run["execution"],
        "output": run["output"],
    }


@pytest.mark.parametrize(
    "route,payload",
    [
        ("/ai/run", {"task": "smoke_test", "context": {}}),
        ("/audit/ai", {}),
        ("/intake", {"text": "Staff need to confirm a room reservation."}),
    ],
)
def test_project_ai_endpoints_forward_rate_limit_and_retry_after(monkeypatch, route, payload):
    owner = _register("ai-rate-limit")
    path = f"/api/v1/projects/{_project(owner)['id']}"
    headers = _auth(owner)
    requirement = client.post(
        path + "/requirements",
        json={"type": "functional", "text": "Staff need to confirm a room reservation."},
        headers=headers,
    )
    assert requirement.status_code == 201
    settings = get_settings()
    monkeypatch.setattr(settings, "llm_provider", "anthropic")
    monkeypatch.setattr(settings, "llm_api_key", "synthetic-key")
    monkeypatch.setattr(settings, "llm_model", "test-model")
    retry_at = "Fri, 01 Jan 2100 00:00:00 GMT"

    def limited(url, **_):
        return httpx.Response(
            429, request=httpx.Request("POST", url), headers={"Retry-After": retry_at}
        )

    monkeypatch.setattr(httpx, "post", limited)
    response = client.post(path + route, json=payload, headers=headers)
    assert response.status_code == 429
    assert response.headers["retry-after"] == retry_at
    assert client.get(path + "/ai/executions", headers=headers).json() == []
