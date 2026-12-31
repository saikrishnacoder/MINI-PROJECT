"""Exercise salon intake, human review and immutable B1 on PostgreSQL."""

import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert
from sqlalchemy.exc import IntegrityError

from app.db import SessionLocal
from app.main import app
from app.models.baselines import BaselineRequirement
from app.models.users import ProjectMember

client = TestClient(app)
SALON_BRIEF = (
    "Customers must be able to book a salon appointment online. "
    "Customers must pay a deposit to confirm a booking. "
    "Salon owners must be able to manage staff availability. "
    "Should the deposit be a fixed amount or a percentage?"
)
CRITERIA = (
    "Choosing an available slot returns a booking reference.",
    "A booking is confirmed only after the deposit succeeds.",
    "A blocked staff slot disappears from customer availability.",
)


def register() -> tuple[str, dict[str, str]]:
    email = f"salon-b1-{uuid.uuid4().hex}@example.com"
    credentials = {"email": email, "password": "test salon password"}
    user = client.post("/api/v1/auth/register", json=credentials)
    assert user.status_code == 201, user.text
    login = client.post("/api/v1/auth/login", json=credentials)
    assert login.status_code == 200, login.text
    return user.json()["id"], {"Authorization": f"Bearer {login.json()['access_token']}"}


def seal_salon_intake():
    owner_id, owner = register()
    editor_id, editor = register()
    project = client.post(
        "/api/v1/projects",
        headers=owner,
        json={"title": "Salon Booking", "budget_limit": "200000", "deadline": "2027-02-15"},
    )
    assert project.status_code == 201, project.text
    project_id = project.json()["id"]
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id), user_id=uuid.UUID(editor_id), role="editor"
            )
        )
    path = f"/api/v1/projects/{project_id}"
    requirements = f"{path}/requirements"
    baselines = f"{path}/baselines"
    extraction = client.post(f"{path}/intake", headers=owner, json={"text": SALON_BRIEF})
    assert extraction.status_code == 201, extraction.text
    suggestions = extraction.json()["suggestions"]
    assert len(suggestions) == 4
    assert client.get(requirements, headers=owner).json() == []
    question = next(
        item for item in suggestions if item["payload"]["provenance"] == "open_question"
    )
    question_path = f"{path}/suggestions/{question['id']}"
    assert client.post(f"{question_path}/accept", headers=owner, json={}).status_code == 422

    accepted = [item for item in suggestions if item["payload"]["provenance"] == "explicit"]
    accepted.sort(key=lambda item: SALON_BRIEF.index(item["payload"]["source_quote"]))
    requirement_paths = []
    for suggestion, criterion in zip(accepted, CRITERIA, strict=True):
        created = client.post(
            f"{path}/suggestions/{suggestion['id']}/accept", headers=editor, json={}
        )
        assert created.status_code == 201, created.text
        requirement_path = f"{requirements}/{created.json()['requirement']['id']}"
        requirement_paths.append(requirement_path)
        saved = client.patch(
            requirement_path,
            headers=editor,
            json={"expected_version": 1, "acceptance_criterion": criterion},
        )
        assert saved.status_code == 200, saved.text
        stale = client.patch(
            requirement_path, headers=editor, json={"expected_version": 1, "text": "Stale edit"}
        )
        assert stale.status_code == 409
        review_path = f"{requirement_path}/versions/2/review"
        assert (
            client.post(review_path, headers=editor, json={"decision": "confirmed"}).status_code
            == 403
        )
        reviewed = client.post(
            review_path, headers=owner, json={"decision": "confirmed", "note": "Scope agreed"}
        )
        assert reviewed.status_code == 200, reviewed.text
        assert reviewed.json()["reviewed_version_id"] == saved.json()["current_version"]["id"]

    blocked = client.get(f"{baselines}/candidate", headers=owner).json()
    assert blocked["hash"] is None
    assert any("Resolve the intake question" in message for message in blocked["blockers"])
    denied = client.post(baselines, headers=owner, json={"expected_hash": "0" * 64})
    assert denied.status_code == 409, denied.text
    assert client.get(baselines, headers=owner).json() == []
    answer = client.post(
        f"{question_path}/resolve", headers=editor, json={"answer": "Use a 20% deposit."}
    )
    assert answer.status_code == 200, answer.text
    assert answer.json()["target_id"] is None
    assert len(client.get(requirements, headers=owner).json()) == 3

    candidate = client.get(f"{baselines}/candidate", headers=owner).json()
    assert candidate["blockers"] == []
    assert (
        client.post(
            baselines, headers=editor, json={"expected_hash": candidate["hash"]}
        ).status_code
        == 403
    )
    assert client.patch(path, headers=owner, json={"budget_limit": "180000"}).status_code == 200
    assert (
        client.post(baselines, headers=owner, json={"expected_hash": candidate["hash"]}).status_code
        == 409
    )
    current = client.get(f"{baselines}/candidate", headers=owner).json()
    assert current["hash"] != candidate["hash"]

    def approve():
        return client.post(baselines, headers=owner, json={"expected_hash": current["hash"]})

    with ThreadPoolExecutor(max_workers=2) as threads:
        first, retry = list(threads.map(lambda _: approve(), range(2)))
    assert first.status_code == retry.status_code == 200, first.text
    sealed = first.json()
    assert retry.json() == sealed
    assert sealed["version"] == 1
    assert sealed["sealed_by_id"] == owner_id
    assert sealed["manifest"] == current["manifest"]
    assert sealed["manifest"]["budget_limit"] == "180000.00"
    assert sealed["manifest"]["clarifications"][0]["answer"] == "Use a 20% deposit."
    return path, owner, editor, requirement_paths, sealed


def test_salon_intake_review_and_seal_b1() -> None:
    path, owner, editor, requirement_paths, sealed = seal_salon_intake()
    saved = client.patch(
        requirement_paths[0], headers=editor, json={"expected_version": 3, "text": "Future scope."}
    )
    assert saved.status_code == 200, saved.text
    assert client.get(f"{path}/baselines", headers=editor).json() == [sealed]

    with (
        pytest.raises(IntegrityError, match="outside the sealed baseline manifest"),
        SessionLocal.begin() as session,
    ):
        session.execute(
            insert(BaselineRequirement).values(
                baseline_id=uuid.UUID(sealed["id"]),
                requirement_version_id=uuid.UUID(saved.json()["current_version"]["id"]),
            )
        )
