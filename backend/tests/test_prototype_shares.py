"""Shared screens expose only the tested flow and feed governed change review."""

from copy import deepcopy
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import update
from test_architecture import client, create_scope
from test_baselines import register
from test_changes import create_model

from app.db import SessionLocal
from app.models.prototypes import PrototypeShare

GUEST = {"X-Tenor-Request": "1"}
OPEN = "/api/v1/prototype-preview/open"
FEEDBACK = "/api/v1/prototype-preview/feedback"


def test_guest_feedback_uses_frozen_screen_and_can_be_analyzed_after_scope_advances():
    _, owner = register()
    _, outsider = register()
    project_id, baseline, _ = create_scope(owner, "Guest prototype testing")
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    prototype = f"{path}/prototypes/{architecture['id']}"
    share_path = f"{prototype}/share"
    model = client.get(prototype, headers=owner).json()["model"]
    assert client.get(share_path, headers=owner).json() is None
    assert client.post(share_path, headers=owner, json={"prototype_revision": 1}).status_code == 409
    assert client.put(
        prototype, headers=owner, json={"expected_revision": 0, "model": model}
    ).is_success
    assert client.get(share_path, headers=outsider).status_code == 404
    denied = client.post(share_path, headers=outsider, json={"prototype_revision": 1})
    assert denied.status_code == 404
    share = client.post(share_path, headers=owner, json={"prototype_revision": 1})
    assert share.status_code == 201, share.text
    token = share.json()["id"]
    assert client.post(OPEN, json={"token": token}).status_code == 403
    assert client.post(OPEN, json={"token": str(uuid4())}, headers=GUEST).status_code == 404
    first, screen = model["screens"]
    snapshot = client.post(OPEN, json={"token": token}, headers=GUEST).json()
    assert snapshot["start_screen_id"] == first["id"]
    assert set(snapshot["screens"][1]) == {"id", "title", "body", "inputs", "actions"}

    edited_model = deepcopy(model)
    edited_model["screens"][1]["title"] = "Updated private screen"
    assert client.put(
        prototype, headers=owner, json={"expected_revision": 1, "model": edited_model}
    ).is_success
    assert client.post(OPEN, json={"token": token}, headers=GUEST).json() == snapshot
    assert client.post(share_path, headers=owner, json={"prototype_revision": 2}).status_code == 409

    report = {
        "token": token,
        "title": "Confirm the total before checkout",
        "description": "I could not see a summary before advancing.",
        "screen_id": screen["id"],
    }
    assert (
        client.post(FEEDBACK, headers=GUEST, json={**report, "screen_id": str(uuid4())}).status_code
        == 422
    )
    for title in (report["title"], "Another guest expected a summary"):
        submitted = client.post(FEEDBACK, headers=GUEST, json={**report, "title": title})
        assert submitted.status_code == 204
    issues = client.get(f"{prototype}/issues", headers=owner).json()
    assert len(issues) == 2
    assert all(issue["guest_feedback"] for issue in issues)
    still_open, issue = issues
    assert issue["screen_title"] == screen["title"]
    assert issue["requirement_version_ids"] == screen["requirement_version_ids"]

    proposal = {
        "title": report["title"],
        "rationale": report["description"],
        "operations": [
            {
                "operation": "edit",
                "version_id": screen["requirement_version_ids"][0],
                "text": "Show the total before accepting the order.",
                "acceptance_criterion": "The customer sees the total before confirming.",
            }
        ],
    }
    response = client.post(
        f"{path}/changes",
        headers=owner,
        json={
            "baseline_id": baseline["id"],
            "architecture_revision_id": architecture["id"],
            "prototype_issue_id": issue["id"],
            "proposal": proposal,
        },
    )
    assert response.status_code == 201, response.text
    change_path = f"{path}/changes/{response.json()['id']}"
    analyze = client.post(f"{change_path}/analyze", headers=owner, json={"expected_revision": 1})
    assert analyze.status_code == 200, analyze.text
    run = analyze.json()["current_run"]
    assert run["snapshot"]["prototype"]["issue"]["screen_id"] == screen["id"]
    assert any(row["artifact_type"] == "component" for row in run["snapshot"]["impacts"])
    assert any("no planned test links" in gap for gap in run["snapshot"]["coverage_gaps"])
    assert client.post(
        f"{change_path}/review",
        headers=owner,
        json={"expected_hash": run["hash"], "decision": "approved"},
    ).is_success
    applied = client.post(
        f"{change_path}/apply", headers=owner, json={"expected_hash": run["hash"]}
    )
    assert applied.is_success, applied.text
    baseline_id = applied.json()["result_baseline_id"]
    revisions = client.get(
        f"{path}/architecture/revisions", headers=owner, params={"baseline_id": baseline_id}
    ).json()
    response = client.post(
        f"{path}/changes",
        headers=owner,
        json={
            "baseline_id": baseline_id,
            "architecture_revision_id": revisions[0]["id"],
            "prototype_issue_id": still_open["id"],
            "proposal": {
                "title": "Keep summary visible",
                "rationale": "A second guest could not find the summary.",
                "operations": [
                    {
                        "operation": "add",
                        "type": "functional",
                        "priority": "medium",
                        "text": "Keep the order summary visible on narrow screens.",
                        "acceptance_criterion": "The total is visible on a mobile viewport.",
                    }
                ],
            },
        },
    )
    assert response.status_code == 201, response.text
    analysis = client.post(
        f"{path}/changes/{response.json()['id']}/analyze",
        headers=owner,
        json={"expected_revision": 1},
    )
    assert analysis.is_success, analysis.text
    later = analysis.json()["current_run"]["snapshot"]
    tested = later["prototype"]["issue"]
    assert tested["requirement_version_ids"] == screen["requirement_version_ids"]
    assert any(row["path"][0].startswith("Flagged screen") for row in later["impacts"])

    updated_id = revisions[0]["id"]
    updated_path = f"{path}/prototypes/{updated_id}"
    updated_flow = client.get(updated_path, headers=owner).json()
    retest_path = f"{path}/prototypes/issues/{issue['id']}/retests"
    retest = {
        "architecture_revision_id": updated_id,
        "prototype_revision": updated_flow["revision"],
        "screen_path": [first["id"]],
        "outcome": "failed",
    }
    failure = client.post(retest_path, headers=owner, json=retest)
    assert failure.status_code == 201, failure.text
    assert failure.json()["latest_retest"]["outcome"] == "failed"
    assert (
        client.get(change_path, headers=owner).json()["prototype_issue"]["latest_retest"]["outcome"]
        == "failed"
    )

    # A removed screen needs explicit evidence about its replacement, even after a valid path.
    replacement_id = str(uuid4())
    updated_model = updated_flow["model"]
    updated_model["screens"][1].update(id=replacement_id, title="Checkout summary")
    updated_model["screens"][0]["actions"][0]["target_screen_id"] = replacement_id
    saved = client.put(
        updated_path,
        headers=owner,
        json={"expected_revision": updated_flow["revision"], "model": updated_model},
    )
    assert saved.is_success, saved.text
    retest.update(
        outcome="passed",
        screen_path=[first["id"], replacement_id],
        prototype_revision=saved.json()["revision"],
    )
    assert client.post(retest_path, headers=owner, json=retest).status_code == 422
    retest["note"] = "Checkout summary now shows the total before the order is confirmed."
    resolved = client.post(retest_path, headers=owner, json=retest)
    assert resolved.status_code == 201, resolved.text
    result = client.get(change_path, headers=owner).json()["prototype_issue"]
    assert result["guest_feedback"]
    assert result["screen_id"] == screen["id"]
    assert result["latest_retest"]["outcome"] == "passed"
    assert result["latest_retest"]["screen_path"] == retest["screen_path"]
    assert client.post(OPEN, json={"token": token}, headers=GUEST).json() == snapshot

    assert client.delete(f"{share_path}/{token}", headers=owner).status_code == 204
    assert client.post(OPEN, headers=GUEST, json={"token": token}).status_code == 404
    assert client.post(FEEDBACK, headers=GUEST, json=report).status_code == 404
    assert len(client.get(f"{prototype}/issues", headers=owner).json()) == 2

    new_share = client.post(share_path, headers=owner, json={"prototype_revision": 2}).json()
    with SessionLocal.begin() as session:
        session.execute(
            update(PrototypeShare)
            .where(PrototypeShare.id == UUID(new_share["id"]))
            .values(expires_at=datetime.now(UTC) - timedelta(seconds=1))
        )
    assert client.post(OPEN, headers=GUEST, json={"token": new_share["id"]}).status_code == 404
    assert client.get(share_path, headers=owner).json() is None
    replacement = client.post(share_path, headers=owner, json={"prototype_revision": 2})
    assert replacement.status_code == 201, replacement.text
    assert replacement.json()["id"] != new_share["id"]
