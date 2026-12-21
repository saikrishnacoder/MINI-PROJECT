"""Project sign-off is scoped, conditional, and append-only."""

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from test_architecture import client, create_scope
from test_baselines import register
from test_changes import create_model

from app.db import SessionLocal


def approve_tasks(work, owner, plan):
    for task in plan["tasks"]:
        task_url = f"{work}/tasks/{task['id']}"
        submitted = client.post(
            f"{task_url}/submit",
            headers=owner,
            json={"expected_revision": 1, "evidence": f"Verified {task['title']}."},
        )
        assert submitted.status_code == 200, submitted.text
        versions = task["coverage"]["requirement_version_ids"]
        approved = client.post(
            f"{task_url}/review",
            headers=owner,
            json={
                "expected_revision": 2,
                "decision": "approved",
                "checked_version_ids": versions,
                "verified_result": not versions,
            },
        )
        assert approved.status_code == 200, approved.text


def test_sign_off_saves_only_the_current_verified_release():
    owner_id, owner = register()
    _, teammate = register()
    _, outsider = register()
    project_id, baseline, _ = create_scope(owner, "Ready to release")
    path = f"/api/v1/projects/{project_id}"
    work = f"{path}/work-plan"
    releases = f"{path}/releases"
    architecture = create_model(path, owner, baseline)
    teammate_email = client.get("/api/v1/auth/session", headers=teammate).json()["email"]
    assert (
        client.post(f"{work}/members", headers=owner, json={"email": teammate_email}).status_code
        == 201
    )
    latest = client.get(work, headers=owner).json()["latest_source"]
    plan = client.post(work, headers=owner, json=latest).json()["selected"]
    sign_off = {
        "expected_plan_id": plan["id"],
        "summary": "Released appointment booking and deposit collection.",
    }
    assert client.post(releases, headers=outsider, json=sign_off).status_code == 404
    assert client.post(releases, headers=teammate, json=sign_off).status_code == 403
    assert client.post(releases, headers=owner, json=sign_off).status_code == 409
    assert client.get(releases, headers=owner).json() == []
    assert client.get(path, headers=owner).json()["status"] == "active"
    approve_tasks(work, owner, plan)

    assert client.get(work, headers=owner).json()["release_readiness"]["blockers"] == []
    question = client.post(
        f"{path}/clarifications",
        headers=owner,
        json={"question": "Is the release window confirmed?"},
    ).json()
    assert client.post(releases, headers=owner, json=sign_off).status_code == 409
    assert (
        client.post(
            f"{path}/clarifications/{question['id']}/resolve",
            headers=owner,
            json={"answer": "The release window is confirmed."},
        ).status_code
        == 200
    )
    response = client.post(releases, headers=owner, json=sign_off)
    assert response.status_code == 201, response.text
    record = response.json()
    assert record["number"] == 1
    assert record["summary"] == sign_off["summary"]
    assert record["approver"]["id"] == owner_id
    assert record["snapshot"]["approver_role"] == "owner"
    assert record["source"] == latest
    assert record["snapshot"]["baseline_hash"] == baseline["hash"]
    assert record["snapshot"]["architecture_hash"] == architecture["hash"]
    assert {requirement["version_id"] for requirement in record["snapshot"]["requirements"]} == {
        requirement["version_id"] for requirement in plan["snapshot"]["requirements"]
    }
    assert all(
        requirement["verified_task_ids"] for requirement in record["snapshot"]["requirements"]
    )
    assert {
        task["id"]
        for task in record["snapshot"]["tasks"]
        if task["latest_review"]["reviewer_id"] == owner_id
        and task["latest_review"]["decision"] == "approved"
    } == {task["id"] for task in plan["tasks"]}
    project = client.get(path, headers=teammate).json()
    assert project["status"] == "released"
    assert project["released_at"] == record["created_at"]
    listing = client.get("/api/v1/projects/page", headers=teammate).json()["items"]
    assert listing[0]["status"] == "released"
    assert client.post(releases, headers=owner, json=sign_off).json() == record
    assert (
        client.post(
            releases, headers=owner, json={**sign_off, "summary": "Different evidence."}
        ).status_code
        == 409
    )
    assert len(client.get(releases, headers=teammate).json()) == 1

    release_path = f"{releases}/{record['id']}"
    assert client.get(release_path, headers=outsider).status_code == 404
    with pytest.raises(DBAPIError), SessionLocal.begin() as session:
        session.execute(
            text("UPDATE project_releases SET summary = 'Changed' WHERE id = :id"),
            {"id": record["id"]},
        )
    prototype_url = f"{path}/prototypes/{architecture['id']}"
    prototype = client.get(prototype_url, headers=owner).json()
    prototype["model"]["screens"][0]["title"] = "A future booking screen"
    updated = client.put(
        prototype_url,
        headers=owner,
        json={"expected_revision": prototype["revision"], "model": prototype["model"]},
    )
    assert updated.status_code == 200, updated.text
    assert client.get(release_path, headers=teammate).json() == record
