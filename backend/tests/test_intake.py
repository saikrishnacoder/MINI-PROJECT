"""Intake: model output stays advisory until a person accepts it."""

import uuid

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.ai import client as ai_client
from app.ai.fake_client import FakeClient
from app.ai.intake import UnsupportedCandidate, verify_candidates
from app.config import get_settings
from app.main import app
from app.models.users import ProjectMember, User
from app.schemas.ai import ExtractRequirementsOutput, RequirementCandidate

client = TestClient(app)
PASSWORD = "correct horse battery"

SALON = (
    "We run a salon with three chairs. Customers should be able to book an "
    "appointment online and pay a deposit. Should the deposit be a fixed fee "
    "or a percentage of the service price? Reminders go out the day before."
)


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
        json={"title": "Salon bookings", "ai_enabled": ai_enabled},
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


def _intake(actor: dict[str, str], project: dict, text: str = SALON):
    return client.post(
        f"/api/v1/projects/{project['id']}/intake",
        json={"text": text},
        headers=_auth(actor),
    )


def _requirements(actor: dict[str, str], project: dict) -> list[dict]:
    response = client.get(f"/api/v1/projects/{project['id']}/requirements", headers=_auth(actor))
    assert response.status_code == 200, response.text
    return response.json()


def _script(monkeypatch: pytest.MonkeyPatch, *replies: str) -> None:
    """Make the next provider calls return these raw strings in order."""
    queue = list(replies)

    def make_client(task: str) -> FakeClient:
        return FakeClient(task=task, responses=list(queue))

    monkeypatch.setattr(ai_client, "get_client", make_client)


def test_intake_stores_pending_suggestions_and_creates_no_requirement() -> None:
    owner = _register("intake-owner")
    project = _project(owner)

    response = _intake(owner, project)
    assert response.status_code == 201, response.text
    body = response.json()

    assert body["execution"]["task"] == "extract_requirements"
    assert body["execution"]["prompt_version"] == "v1"
    assert [item["provenance"] for item in body["output"]["items"]] == [
        "explicit",
        "open_question",
    ]
    assert body["output"]["items"][1]["blocks"]
    assert len(body["suggestions"]) == 2
    assert {row["status"] for row in body["suggestions"]} == {"pending"}
    assert {row["target_table"] for row in body["suggestions"]} == {"extract_requirements"}

    # The explicit quote is copied from the input, not invented.
    assert (
        body["output"]["items"][0]["source_quote"]
        == "Customers should be able to book an appointment online and pay a deposit."
    )
    assert body["output"]["items"][1]["source_quote"].endswith("?")

    assert _requirements(owner, project) == []

    listed = client.get(f"/api/v1/projects/{project['id']}/suggestions", headers=_auth(owner))
    assert listed.status_code == 200
    assert len(listed.json()) == 2


def test_accepting_a_candidate_creates_req_001_with_its_provenance() -> None:
    owner = _register("intake-owner")
    project = _project(owner)
    intake = _intake(owner, project).json()
    candidate = intake["output"]["items"][0]
    suggestion = intake["suggestions"][0]

    response = client.post(
        f"/api/v1/projects/{project['id']}/suggestions/{suggestion['id']}/accept",
        json={},
        headers=_auth(owner),
    )
    assert response.status_code == 201, response.text
    body = response.json()

    requirement = body["requirement"]
    assert requirement["key"] == "REQ-001"
    version = requirement["current_version"]
    assert version["version_number"] == 1
    assert version["text"] == candidate["text"]
    assert version["provenance"] == "explicit"
    assert version["source"] == f"ai_suggestion:{suggestion['id']}"
    assert version["created_by_id"]

    assert body["suggestion"]["status"] == "accepted"
    assert body["suggestion"]["target_id"] == requirement["id"]
    assert body["suggestion"]["reviewed_at"]

    stored = _requirements(owner, project)
    assert [row["key"] for row in stored] == ["REQ-001"]
    assert stored[0]["current_version"]["provenance"] == "explicit"

    # A second accept of the same suggestion must not create REQ-002.
    again = client.post(
        f"/api/v1/projects/{project['id']}/suggestions/{suggestion['id']}/accept",
        json={},
        headers=_auth(owner),
    )
    assert again.status_code == 409
    assert len(_requirements(owner, project)) == 1


def test_accept_with_edited_text_stores_the_human_wording() -> None:
    owner = _register("intake-owner")
    project = _project(owner)
    intake = _intake(owner, project).json()
    suggestion = next(
        item for item in intake["suggestions"] if item["payload"]["provenance"] == "explicit"
    )
    edited = "Customers can book a named stylist online."

    response = client.post(
        f"/api/v1/projects/{project['id']}/suggestions/{suggestion['id']}/accept",
        json={"text": edited},
        headers=_auth(owner),
    )
    assert response.status_code == 201, response.text
    version = response.json()["requirement"]["current_version"]
    assert version["text"] == edited
    assert version["provenance"] == "human"
    assert suggestion["payload"]["source_quote"] in version["rationale"]


def test_generic_ai_extraction_checks_source_evidence(monkeypatch: pytest.MonkeyPatch) -> None:
    owner = _register("ai-evidence-owner")
    project = _project(owner)
    unsupported = (
        '{"items": [{"text":"Collect a credit card hold","type":"functional",'
        '"provenance":"derived","source_quote":"Collect a credit card hold.","blocks":null}]}'
    )
    _script(monkeypatch, unsupported, unsupported)
    result = client.post(
        f"/api/v1/projects/{project['id']}/ai/run",
        json={"task": "extract_requirements", "context": {"text": SALON}},
        headers=_auth(owner),
    )
    assert result.status_code == 422, result.text
    suggestions = client.get(f"/api/v1/projects/{project['id']}/suggestions", headers=_auth(owner))
    assert suggestions.json() == []


def test_reject_creates_nothing() -> None:
    owner = _register("intake-owner")
    project = _project(owner)
    intake = _intake(owner, project).json()
    suggestion = intake["suggestions"][0]

    response = client.post(
        f"/api/v1/projects/{project['id']}/suggestions/{suggestion['id']}/reject",
        headers=_auth(owner),
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "rejected"
    assert _requirements(owner, project) == []


def test_explicit_item_without_a_quote_in_the_input_is_rejected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner = _register("intake-owner")
    project = _project(owner)
    invented = (
        '{"items": [{"text": "Bookings need a credit card hold.", '
        '"type": "functional", "priority": "high", "provenance": "explicit", '
        '"source_quote": "Bookings need a credit card hold.", "blocks": null}]}'
    )
    _script(monkeypatch, invented, invented)

    response = _intake(owner, project)
    assert response.status_code == 422, response.text
    assert "source_quote" in response.json()["detail"]
    assert "no rows were written" in response.json()["detail"]

    log = client.get(f"/api/v1/projects/{project['id']}/ai/executions", headers=_auth(owner))
    assert log.json() == []
    listed = client.get(f"/api/v1/projects/{project['id']}/suggestions", headers=_auth(owner))
    assert listed.json() == []


def test_a_rejected_quote_is_retried_once_with_the_correction(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner = _register("intake-owner")
    project = _project(owner)
    invented = (
        '{"items": [{"text": "Bookings need a credit card hold.", '
        '"type": "functional", "priority": "high", "provenance": "explicit", '
        '"source_quote": "Bookings need a credit card hold.", "blocks": null}]}'
    )
    corrected = (
        '{"items": [{"text": "Customers can book appointments online.", '
        '"type": "functional", "priority": "medium", "provenance": "explicit", '
        '"source_quote": "Customers should be able to book an appointment online", '
        '"blocks": null}]}'
    )
    _script(monkeypatch, invented, corrected)

    response = _intake(owner, project)
    assert response.status_code == 201, response.text
    assert [item["provenance"] for item in response.json()["output"]["items"]] == ["explicit"]


def test_viewer_cannot_run_or_accept_and_outsider_gets_404() -> None:
    owner = _register("intake-owner")
    viewer = _register("intake-viewer")
    outsider = _register("intake-outsider")
    project = _project(owner)
    _add_member(project["id"], viewer["email"], "viewer")
    intake = _intake(owner, project).json()
    suggestion = intake["suggestions"][0]

    assert _intake(viewer, project).status_code == 403
    assert _intake(outsider, project).status_code == 404

    accept = client.post(
        f"/api/v1/projects/{project['id']}/suggestions/{suggestion['id']}/accept",
        json={},
        headers=_auth(viewer),
    )
    assert accept.status_code == 403
    assert _requirements(owner, project) == []


def test_ai_off_project_refuses_intake() -> None:
    owner = _register("intake-owner")
    project = _project(owner, ai_enabled=False)

    response = _intake(owner, project)
    assert response.status_code == 409
    assert "disabled" in response.json()["detail"]


def test_candidate_schema_enforces_blocks_rules() -> None:
    with pytest.raises(ValidationError):
        RequirementCandidate(
            text="Something",
            type="functional",
            provenance="open_question",
            source_quote="Something",
            blocks=None,
        )
    with pytest.raises(ValidationError):
        RequirementCandidate(
            text="Something",
            type="functional",
            provenance="derived",
            source_quote="Something",
            blocks="not allowed here",
        )

    recommendation = RequirementCandidate(
        text="Add a waitlist", type="functional", provenance="recommendation"
    )
    assert recommendation.source_quote is None


def test_post_check_rejects_an_explicit_item_without_any_quote() -> None:
    candidate = RequirementCandidate(
        text="Bookings need a credit card hold.", type="functional", provenance="explicit"
    )
    assert candidate.source_quote is None
    output = ExtractRequirementsOutput.model_validate({"items": [candidate]})

    with pytest.raises(UnsupportedCandidate) as raised:
        verify_candidates(output, SALON)
    assert "no source_quote" in str(raised.value)

    # A recommendation needs no quote, and a real quote passes.
    recommendation = RequirementCandidate(
        text="Add a waitlist", type="functional", provenance="recommendation"
    )
    verify_candidates(ExtractRequirementsOutput(items=[recommendation]), SALON)

    quoted = RequirementCandidate(
        text="Customers should be able to book an appointment online.",
        type="functional",
        provenance="explicit",
        source_quote="Customers should be able to book an appointment online",
    )
    verify_candidates(ExtractRequirementsOutput(items=[quoted]), SALON)


def test_suggestion_status_filter_rejects_unknown_values() -> None:
    owner = _register("intake-owner")
    project = _project(owner)

    response = client.get(
        f"/api/v1/projects/{project['id']}/suggestions?status=maybe",
        headers=_auth(owner),
    )
    assert response.status_code == 400
    assert "Unknown suggestion status" in response.json()["detail"]
