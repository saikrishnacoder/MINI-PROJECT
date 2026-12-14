"""Reviewed architecture revisions and planned coverage stay pinned to B1."""

import copy
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from test_baselines import register

from app.db import SessionLocal
from app.main import app
from app.models.architecture import ArchitectureRevision
from app.models.users import ProjectMember

client = TestClient(app)


def create_scope(headers, title):
    project = client.post("/api/v1/projects", headers=headers, json={"title": title})
    assert project.status_code == 201, project.text
    project_id = project.json()["id"]
    path = f"/api/v1/projects/{project_id}"
    drafts = []
    for wording in ("Book an available appointment.", "Pay a deposit."):
        response = client.post(
            f"{path}/requirements",
            headers=headers,
            json={
                "text": wording,
                "type": "functional",
                "acceptance_criterion": "Check the result.",
            },
        )
        assert response.status_code == 201, response.text
        draft = response.json()
        drafts.append(draft["current_version"]["id"])
        response = client.post(
            f"{path}/requirements/{draft['id']}/versions/1/confirm", headers=headers
        )
        assert response.status_code == 200, response.text
    candidate = client.get(f"{path}/baselines/candidate", headers=headers).json()
    response = client.post(
        f"{path}/baselines", headers=headers, json={"expected_hash": candidate["hash"]}
    )
    assert response.status_code == 200, response.text
    return project_id, response.json(), drafts


def add_developer(project_id):
    developer_id, headers = register()
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id), user_id=uuid.UUID(developer_id), role="developer"
            )
        )
    return headers


def test_architecture_history_and_test_coverage_are_scoped_to_sealed_versions():
    _, owner = register()
    editor_id, editor = register()
    viewer_id, viewer = register()
    _, outsider = register()
    project_id, baseline, drafts = create_scope(owner, "Salon architecture")
    developer = add_developer(project_id)
    _, other_baseline, _ = create_scope(outsider, "Other tenant")
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id), user_id=uuid.UUID(editor_id), role="editor"
            )
        )
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id), user_id=uuid.UUID(viewer_id), role="viewer"
            )
        )

    path = f"/api/v1/projects/{project_id}/architecture/revisions"
    booking, deposit = baseline["manifest"]["requirements"]
    booking_id = str(uuid.uuid4())
    payment_id = str(uuid.uuid4())
    test_id = str(uuid.uuid4())
    payload = {
        "baseline_id": baseline["id"],
        "expected_revision": 0,
        "model": {
            "nodes": [
                {
                    "id": booking_id,
                    "name": 'Booking page "Web"',
                    "kind": "ui",
                    "responsibility": "Offer appointment booking.",
                    "requirement_version_ids": [booking["version_id"]],
                },
                {
                    "id": payment_id,
                    "name": "Payment service",
                    "kind": "service",
                    "responsibility": "Collect the deposit.",
                    "requirement_version_ids": [deposit["version_id"]],
                },
            ],
            "connections": [
                {"source_id": booking_id, "target_id": payment_id, "label": "Pay deposit"}
            ],
            "tests": [
                {
                    "id": test_id,
                    "name": "Book appointment",
                    "procedure": "Choose an open slot.",
                    "expected_result": "The booking has a reference.",
                    "requirement_version_ids": [booking["version_id"]],
                },
            ],
        },
    }
    for headers, expected in ((viewer, 403), (editor, 403), (owner, 403), (outsider, 404)):
        assert client.post(path, headers=headers, json=payload).status_code == expected
    foreign_baseline = {**payload, "baseline_id": other_baseline["id"]}
    assert client.post(path, headers=developer, json=foreign_baseline).status_code == 404
    bad_link = copy.deepcopy(payload)
    for target in (drafts[0], other_baseline["manifest"]["requirements"][0]["version_id"]):
        bad_link["model"]["tests"][0]["requirement_version_ids"] = [target]
        result = client.post(path, headers=developer, json=bad_link)
        assert result.status_code == 422, result.text
    invalid_connection = copy.deepcopy(payload)
    invalid_connection["model"]["connections"][0]["target_id"] = test_id
    assert client.post(path, headers=developer, json=invalid_connection).status_code == 422

    first = client.post(path, headers=developer, json=payload)
    assert first.status_code == 200, first.text
    revision = first.json()
    revision_path = f"{path}/{revision['id']}"
    outcome_path = f"{revision_path}/test-results/{test_id}"
    assert client.put(outcome_path, headers=owner, json={"outcome": "passed"}).status_code == 403
    assert (
        client.put(outcome_path, headers=developer, json={"outcome": "passed"}).status_code == 204
    )
    assert client.get(f"{revision_path}/test-results", headers=editor).json() == {test_id: "passed"}
    assert revision["number"] == 1
    assert client.get(revision_path, headers=outsider).status_code == 404
    assert client.get(f"{revision_path}/coverage", headers=outsider).status_code == 404
    assert client.get(f"{revision_path}/mermaid", headers=outsider).status_code == 404
    coverage = client.get(f"{revision_path}/coverage", headers=editor).json()
    assert coverage["test_covered_count"] == 1
    assert coverage["requirement_count"] == 2
    assert coverage["requirements"][0]["planned_tests"] == [
        {"id": test_id, "name": "Book appointment"}
    ]
    assert coverage["requirements"][1]["planned_tests"] == []
    technical = client.get(f"{revision_path}/mermaid", headers=editor).json()["source"]
    business = client.get(
        f"{revision_path}/mermaid", headers=editor, params={"view": "business"}
    ).json()["source"]
    assert "Booking page #34;Web#34;" in business
    assert "REQ-001 v2" in business
    assert "Pay deposit" in technical
    assert "Payment service" not in business

    assert client.post(path, headers=developer, json=payload).status_code == 409
    next_payload = copy.deepcopy(payload)
    next_payload["expected_revision"] = 1
    next_payload["model"]["nodes"].reverse()
    assert client.post(path, headers=developer, json=next_payload).json() == revision
    next_payload["model"]["tests"][0]["requirement_version_ids"].append(deposit["version_id"])
    updated = client.post(path, headers=developer, json=next_payload)
    assert updated.status_code == 200, updated.text
    new = updated.json()
    assert new["number"] == 2
    assert new["hash"] != revision["hash"]
    assert (
        client.get(f"{path}/{new['id']}/coverage", headers=owner).json()["test_covered_count"] == 2
    )
    assert client.get(revision_path, headers=owner).json() == revision
    assert client.get(f"{revision_path}/coverage", headers=owner).json() == coverage
    summaries = client.get(path, headers=owner, params={"baseline_id": baseline["id"]}).json()
    assert [item["number"] for item in summaries] == [2, 1]

    with pytest.raises(IntegrityError, match="append-only"), SessionLocal.begin() as session:
        session.execute(
            text("UPDATE architecture_revisions SET number = 3 WHERE id = :id"),
            {"id": uuid.UUID(revision["id"])},
        )

    forged = copy.deepcopy(revision["model"])
    forged["tests"][0]["requirement_version_ids"] = [drafts[0]]
    with (
        pytest.raises(IntegrityError, match="must reference sealed baseline scope"),
        SessionLocal.begin() as session,
    ):
        session.add(
            ArchitectureRevision(
                project_id=uuid.UUID(project_id),
                baseline_id=uuid.UUID(baseline["id"]),
                number=3,
                model=forged,
                hash="0" * 64,
                reviewed_by_id=uuid.UUID(revision["reviewed_by_id"]),
            )
        )
        session.flush()
