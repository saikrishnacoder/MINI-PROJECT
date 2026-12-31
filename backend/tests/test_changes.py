"""Approved change proposals advance sealed scope without rewriting their sources."""

import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from test_architecture import add_developer, create_scope
from test_baselines import client, register

from app.db import SessionLocal
from app.models.users import ProjectMember


def create_model(path, _headers, baseline, *, previous=None):
    if previous:
        model_data = previous["model"]
        model_data["nodes"][0]["responsibility"] = "An updated reviewed responsibility."
    else:
        booking, deposit, *remaining = baseline["manifest"]["requirements"]
        service, ui, test = (str(uuid.uuid4()) for _ in range(3))
        model_data = {
            "nodes": [
                {
                    "id": service,
                    "name": "Booking service",
                    "kind": "service",
                    "responsibility": "Record bookings.",
                    "requirement_version_ids": [booking["version_id"]],
                },
                {
                    "id": ui,
                    "name": "Checkout page",
                    "kind": "ui",
                    "responsibility": "Collect the deposit.",
                    "requirement_version_ids": [
                        deposit["version_id"],
                        *(r["version_id"] for r in remaining),
                    ],
                },
            ],
            "connections": [{"source_id": ui, "target_id": service, "label": "Reads bookings"}],
            "tests": [
                {
                    "id": test,
                    "name": "Verify booking",
                    "procedure": "Select a slot.",
                    "expected_result": "A booking reference is shown.",
                    "requirement_version_ids": [booking["version_id"]],
                }
            ],
        }
    result = client.post(
        f"{path}/architecture/revisions",
        headers=add_developer(path.rsplit("/", 1)[-1]),
        json={
            "baseline_id": baseline["id"],
            "expected_revision": previous["number"] if previous else 0,
            "model": model_data,
        },
    )
    assert result.status_code == 200, result.text
    return result.json()


def _propose(path, headers, baseline, architecture, *, include_edit=False):
    booking = baseline["manifest"]["requirements"][0]
    proposal = {
        "title": "WhatsApp appointment reminders",
        "rationale": "The salon owner approved an opt-in reminder.",
        "operations": [
            {
                "operation": "add",
                "text": "Send an opt-in WhatsApp reminder 24 hours before an appointment.",
                "acceptance_criterion": "Only opted-in customers get one reminder.",
                "related_version_ids": [booking["version_id"]],
            }
        ],
        "estimate": {
            "low_hours": "2",
            "expected_hours": "4",
            "high_hours": "8",
            "hourly_rate": "100",
            "currency": "INR",
            "one_time_cost": "100",
            "recurring_monthly_cost": "50",
            "weekly_capacity_hours": "20",
        },
    }
    if include_edit:
        proposal["operations"].append(
            {
                "operation": "edit",
                "version_id": booking["version_id"],
                "text": "Book an appointment and record the customer's reminder preference.",
                "acceptance_criterion": "The booking records an explicit opt-in or opt-out choice.",
            }
        )
    response = client.post(
        f"{path}/changes",
        headers=headers,
        json={
            "baseline_id": baseline["id"],
            "architecture_revision_id": architecture["id"],
            "proposal": proposal,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _analyze(url, headers, revision=1):
    response = client.post(f"{url}/analyze", headers=headers, json={"expected_revision": revision})
    assert response.status_code == 200, response.text
    return response.json()["current_run"]


def test_change_request_pages_are_newest_first():
    _, owner = register()
    project_id, baseline, _ = create_scope(owner, "Paginated changes")
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    first = _propose(path, owner, baseline, architecture)
    second = _propose(path, owner, baseline, architecture)
    url = f"{path}/changes/page"

    response = client.get(url, params={"limit": 1}, headers=owner)
    assert response.status_code == 200, response.text
    page = response.json()
    assert [item["id"] for item in page["items"]] == [second["id"]]
    assert page["next_cursor"] == second["id"]
    response = client.get(url, params={"limit": 1, "after": page["next_cursor"]}, headers=owner)
    assert response.status_code == 200, response.text
    assert [item["id"] for item in response.json()["items"]] == [first["id"]]
    assert response.json()["next_cursor"] is None


def test_rejected_change_does_not_hide_an_earlier_pending_review():
    _, owner = register()
    project_id, baseline, _ = create_scope(owner, "Concurrent changes")
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    first = _propose(path, owner, baseline, architecture)
    _analyze(f"{path}/changes/{first['id']}", owner)
    second = _propose(path, owner, baseline, architecture)
    url = f"{path}/changes/{second['id']}"
    run = _analyze(url, owner)
    review = client.post(
        f"{url}/review",
        headers=owner,
        json={"expected_hash": run["hash"], "decision": "rejected"},
    )
    assert review.status_code == 200, review.text
    assert client.get(path, headers=owner).json()["next_action"] == {
        "kind": "review_change",
        "change_id": first["id"],
    }


def test_client_lands_on_pending_approval_ahead_of_a_newer_draft():
    _, owner = register()
    approver_id, approver = register()
    project_id, baseline, _ = create_scope(owner, "Client review")
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id),
                user_id=uuid.UUID(approver_id),
                role="approver",
            )
        )
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    pending = _propose(path, owner, baseline, architecture)
    _analyze(f"{path}/changes/{pending['id']}", owner)
    newer = _propose(path, owner, baseline, architecture)

    assert client.get(path, headers=approver).json()["next_action"] == {
        "kind": "review_change",
        "change_id": pending["id"],
    }
    assert client.get(path, headers=owner).json()["next_action"] == {
        "kind": "analyze_change",
        "change_id": newer["id"],
    }


def test_salon_change_approved_and_applied_once_preserves_b1_and_pins_the_report():
    _, owner = register()
    editor_id, editor = register()
    _, outsider = register()
    project_id, b1, _ = create_scope(owner, "Salon changes")
    path = f"/api/v1/projects/{project_id}"
    assert client.get(path, headers=owner).json()["next_action"]["kind"] == "review_architecture"
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id),
                user_id=uuid.UUID(editor_id),
                role="editor",
            )
        )
    architecture = create_model(path, owner, b1)
    assert client.get(path, headers=owner).json()["next_action"]["kind"] == "draft_change"
    change = _propose(path, editor, b1, architecture, include_edit=True)
    assert change["status"] == "draft"
    assert change["number"] == 1
    assert client.get(path, headers=owner).json()["next_action"] == {
        "kind": "analyze_change",
        "change_id": change["id"],
    }
    url = f"{path}/changes/{change['id']}"
    assert client.get(url, headers=outsider).status_code == 404
    comments = f"{url}/comments"
    message = {"body": "Check opt-in behaviour before release."}
    assert client.post(comments, headers=outsider, json=message).status_code == 404
    posted = client.post(comments, headers=editor, json=message)
    assert posted.status_code == 201
    assert client.get(comments, headers=owner).json() == [posted.json()]
    run = _analyze(url, editor)
    assert client.get(path, headers=owner).json()["next_action"]["kind"] == "review_change"
    assert run == _analyze(url, editor)
    snapshot = run["snapshot"]
    assert snapshot["baseline_hash"] == b1["hash"]
    assert snapshot["graph_hash"] == architecture["hash"]
    assert [item["operation"] for item in snapshot["differences"]] == ["add", "edit"]
    assert any("New requirement has no links" in gap for gap in snapshot["coverage_gaps"])
    components = {
        item["name"]: item for item in snapshot["impacts"] if item["artifact_type"] == "component"
    }
    assert components["Booking service"]["reach"] == "direct"
    assert components["Checkout page"]["reach"] == "transitive"
    assert components["Checkout page"]["path"] == ["REQ-001", "Booking service", "Checkout page"]
    assert snapshot["estimate"]["one_time_cost"] == {
        "low": "300.00",
        "expected": "500.00",
        "high": "900.00",
    }
    assert snapshot["estimate"]["elapsed_weeks"]["expected"] == "0.20"
    payload = {"expected_hash": run["hash"]}
    assert client.post(f"{url}/apply", headers=owner, json=payload).status_code == 409
    assert (
        client.post(
            f"{url}/review", headers=editor, json={**payload, "decision": "approved"}
        ).status_code
        == 403
    )
    review = client.post(f"{url}/review", headers=owner, json={**payload, "decision": "approved"})
    assert review.status_code == 200, review.text
    assert review.json()["current_run"]["decision"]["decision"] == "approved"
    assert client.get(path, headers=owner).json()["next_action"] == {
        "kind": "share_change",
        "change_id": change["id"],
    }
    assert client.get(f"{path}/baselines", headers=owner).json() == [b1]

    def apply(_):
        return client.post(f"{url}/apply", headers=owner, json=payload)

    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = list(pool.map(apply, range(2)))
    assert a.status_code == b.status_code == 200, (a.text, b.text)
    assert a.json() == b.json()
    unchanged, b2 = client.get(f"{path}/baselines", headers=owner).json()
    assert unchanged == b1
    assert b2["id"] == a.json()["result_baseline_id"]
    assert b2["version"] == 2
    assert b2["manifest"]["change"]["approved_impact_hash"] == run["hash"]
    assert (
        b2["manifest"]["requirements"][0]["version_id"]
        != b1["manifest"]["requirements"][0]["version_id"]
    )
    assert b2["manifest"]["requirements"][1] == b1["manifest"]["requirements"][1]
    assert b2["manifest"]["requirements"][2]["key"] == "REQ-003"
    assert "WhatsApp" in b2["manifest"]["requirements"][2]["text"]
    assert client.get(f"{url}/impact-runs", headers=owner).json()[0]["snapshot"] == snapshot

    with pytest.raises(IntegrityError, match="append-only"), SessionLocal.begin() as session:
        session.execute(
            text("UPDATE change_impact_runs SET revision = revision + 1 WHERE id = :id"),
            {"id": uuid.UUID(run["id"])},
        )


def test_new_graph_invalidates_an_approval_and_repinning_requires_a_new_decision():
    _, owner = register()
    project_id, b1, _ = create_scope(owner, "Model freshness")
    path = f"/api/v1/projects/{project_id}"
    initial = create_model(path, owner, b1)
    change = _propose(path, owner, b1, initial)
    url = f"{path}/changes/{change['id']}"
    run = _analyze(url, owner)
    approval = {"expected_hash": run["hash"], "decision": "approved"}
    assert client.post(f"{url}/review", headers=owner, json=approval).status_code == 200
    latest = create_model(path, owner, b1, previous=initial)
    assert client.get(url, headers=owner).json()["stale_reason"]
    assert (
        client.post(f"{url}/apply", headers=owner, json={"expected_hash": run["hash"]}).status_code
        == 409
    )
    update = client.patch(
        url,
        headers=owner,
        json={
            "expected_revision": 1,
            "architecture_revision_id": latest["id"],
            "proposal": change["proposal"],
        },
    )
    assert update.status_code == 200, update.text
    assert update.json()["status"] == "draft"
    current = _analyze(url, owner, revision=2)
    assert current["hash"] != run["hash"]
    assert client.post(f"{url}/review", headers=owner, json=approval).status_code == 409
    assert (
        client.post(
            f"{url}/apply", headers=owner, json={"expected_hash": current["hash"]}
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"{url}/review",
            headers=owner,
            json={
                "expected_hash": current["hash"],
                "decision": "rejected",
                "note": "Revisit this next month.",
            },
        ).json()["status"]
        == "rejected"
    )
    assert client.get(f"{path}/baselines", headers=owner).json() == [b1]
    history = client.get(f"{url}/impact-runs", headers=owner).json()
    assert [item["decision"]["decision"] for item in history] == ["rejected", "approved"]


def test_removal_records_existing_working_draft_and_blocks_newer_draft_until_reanalysis():
    _, owner = register()
    project_id, b1, _ = create_scope(owner, "Retire deposit requirement")
    path = f"/api/v1/projects/{project_id}"
    model = create_model(path, owner, b1)
    deposit = b1["manifest"]["requirements"][1]
    requirement_url = f"{path}/requirements/{deposit['requirement_id']}"
    changed = client.patch(
        requirement_url,
        headers=owner,
        json={"expected_version": 2, "text": "A working draft for the deposit."},
    )
    assert changed.status_code == 200, changed.text
    proposal = {
        "title": "Retire the deposit",
        "rationale": "The salon will handle payment after the appointment.",
        "operations": [{"operation": "remove", "version_id": deposit["version_id"]}],
    }
    created = client.post(
        f"{path}/changes",
        headers=owner,
        json={
            "baseline_id": b1["id"],
            "architecture_revision_id": model["id"],
            "proposal": proposal,
        },
    )
    assert created.status_code == 201, created.text
    url = f"{path}/changes/{created.json()['id']}"
    run = _analyze(url, owner)
    assert run["snapshot"]["working_versions"][0]["number"] == 3
    later = client.patch(
        requirement_url,
        headers=owner,
        json={"expected_version": 3, "text": "A newer draft for the deposit."},
    )
    assert later.status_code == 200, later.text
    assert (
        client.post(
            f"{url}/review",
            headers=owner,
            json={
                "expected_hash": run["hash"],
                "decision": "approved",
            },
        ).status_code
        == 409
    )
    updated = client.patch(
        url,
        headers=owner,
        json={
            "expected_revision": 1,
            "architecture_revision_id": model["id"],
            "proposal": proposal,
        },
    )
    assert updated.status_code == 200, updated.text
    new_run = _analyze(url, owner, revision=2)
    assert new_run["snapshot"]["working_versions"][0]["number"] == 4
    assert (
        client.post(
            f"{url}/review",
            headers=owner,
            json={
                "expected_hash": new_run["hash"],
                "decision": "approved",
            },
        ).status_code
        == 200
    )
    applied = client.post(f"{url}/apply", headers=owner, json={"expected_hash": new_run["hash"]})
    assert applied.status_code == 200, applied.text
    historical, latest = client.get(f"{path}/baselines", headers=owner).json()
    assert historical == b1
    assert [item["key"] for item in latest["manifest"]["requirements"]] == ["REQ-001"]
    assert client.get(requirement_url, headers=owner).json()["current_status"] == "superseded"
    history = client.get(f"{requirement_url}/versions", headers=owner).json()
    assert history[-1]["text"] == "A newer draft for the deposit."
