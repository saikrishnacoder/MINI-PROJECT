"""A prototype issue can be promoted once and retains its tested screen evidence."""

from test_architecture import add_developer, client, create_scope
from test_baselines import register
from test_changes import create_model


def test_flagged_screen_survives_prototype_edits_and_informs_change_impact():
    _, owner = register()
    _, outsider = register()
    project_id, baseline, _ = create_scope(owner, "Prototype issue scope")
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    prototype = f"{path}/prototypes/{architecture['id']}"
    model = client.get(prototype, headers=owner).json()["model"]
    first, flagged = model["screens"]
    reported = client.post(
        f"{prototype}/issues",
        headers=owner,
        json={
            "prototype_revision": 0,
            "screen_id": flagged["id"],
            "title": "Deposit is unclear",
            "description": "Checkout does not display the deposit amount.",
        },
    )
    assert reported.status_code == 201, reported.text
    issue = reported.json()
    assert issue["screen_title"] == flagged["title"]
    assert issue["requirement_version_ids"] == flagged["requirement_version_ids"]
    issue_path = f"{path}/prototypes/issues/{issue['id']}"
    assert client.get(issue_path, headers=outsider).status_code == 404

    model["screens"][1]["title"] = "Updated checkout"
    assert (
        client.put(
            prototype, headers=owner, json={"expected_revision": 0, "model": model}
        ).status_code
        == 200
    )
    assert (
        client.get(issue_path, headers=owner).json()["model"]["screens"][1]["title"]
        == issue["screen_title"]
    )

    new_change = {
        "baseline_id": baseline["id"],
        "architecture_revision_id": architecture["id"],
        "prototype_issue_id": issue["id"],
        "proposal": {
            "title": "Show the deposit amount",
            "rationale": "Make the amount visible before checkout.",
            "operations": [
                {
                    "operation": "edit",
                    "version_id": flagged["requirement_version_ids"][0],
                    "text": "Show the deposit amount before payment.",
                    "acceptance_criterion": "Checkout and confirmation display the same amount.",
                }
            ],
        },
    }
    response = client.post(f"{path}/changes", headers=owner, json=new_change)
    assert response.status_code == 201, response.text
    change = response.json()
    assert change["prototype_issue"]["screen_id"] == flagged["id"]
    assert client.post(f"{path}/changes", headers=owner, json=new_change).status_code == 409
    assert client.get(f"{prototype}/issues", headers=owner).json()[0]["change_id"] == change["id"]

    change_path = f"{path}/changes/{change['id']}"
    review = client.post(
        f"{change_path}/review",
        headers=owner,
        json={"expected_hash": "0" * 64, "decision": "approved"},
    )
    assert review.status_code == 409
    response = client.post(f"{change_path}/analyze", headers=owner, json={"expected_revision": 1})
    assert response.status_code == 200, response.text
    run = response.json()["current_run"]
    captured = run["snapshot"]["prototype"]
    assert captured["issue"]["screen_title"] == issue["screen_title"]
    affected = {screen["screen_id"]: screen for screen in captured["screens"]}
    assert "Flagged during prototype testing" in affected[flagged["id"]]["reasons"]
    assert any(
        "Links to a screen under review" in reason for reason in affected[first["id"]]["reasons"]
    )
    review = client.post(
        f"{change_path}/review",
        headers=owner,
        json={"expected_hash": run["hash"], "decision": "approved"},
    )
    assert review.status_code == 200, review.text

    retest_path = f"{issue_path}/retests"
    result_payload = {
        "architecture_revision_id": architecture["id"],
        "prototype_revision": 0,
        "screen_path": [first["id"], flagged["id"]],
        "outcome": "passed",
    }
    assert client.post(retest_path, headers=owner, json=result_payload).status_code == 409
    applied = client.post(
        f"{change_path}/apply", headers=owner, json={"expected_hash": run["hash"]}
    )
    assert applied.status_code == 200, applied.text
    result_baseline_id = applied.json()["result_baseline_id"]
    b2 = client.get(f"{path}/baselines", headers=owner).json()[-1]
    assert b2["id"] == result_baseline_id
    edited_id = next(
        entry["version_id"]
        for entry in b2["manifest"]["requirements"]
        if entry["text"] == "Show the deposit amount before payment."
    )
    revisions_path = f"{path}/architecture/revisions"
    carried = client.get(
        revisions_path, headers=owner, params={"baseline_id": result_baseline_id}
    ).json()
    assert len(carried) == 1
    updated_architecture = client.get(f"{revisions_path}/{carried[0]['id']}", headers=owner).json()
    assert any(
        edited_id in node["requirement_version_ids"]
        for node in updated_architecture["model"]["nodes"]
    )
    assert updated_architecture["model"]["tests"] == architecture["model"]["tests"]
    prototype_path = f"{path}/prototypes/{updated_architecture['id']}"
    updated_flow = client.get(prototype_path, headers=owner).json()
    assert updated_flow["model"]["screens"][0]["actions"] == first["actions"]
    assert updated_flow["model"]["screens"][1]["title"] == "Updated checkout"
    assert edited_id in updated_flow["model"]["screens"][1]["requirement_version_ids"]
    assert client.post(retest_path, headers=owner, json=result_payload).status_code == 409

    result_payload.update(
        architecture_revision_id=updated_architecture["id"],
        prototype_revision=updated_flow["revision"],
    )
    incomplete = {**result_payload, "screen_path": [first["id"]]}
    assert client.post(retest_path, headers=owner, json=incomplete).status_code == 422
    failed = client.post(
        retest_path,
        headers=owner,
        json={
            **incomplete,
            "outcome": "failed",
            "note": "The confirmation is still missing.",
        },
    )
    assert failed.status_code == 201, failed.text
    assert failed.json()["latest_retest"]["outcome"] == "failed"

    updated_architecture["model"]["nodes"][0]["responsibility"] = "Display the deposit amount."
    revised = client.post(
        revisions_path,
        headers=add_developer(project_id),
        json={
            "baseline_id": result_baseline_id,
            "expected_revision": 1,
            "model": updated_architecture["model"],
        },
    )
    assert revised.status_code == 200, revised.text
    result_payload["architecture_revision_id"] = revised.json()["id"]
    prototype_path = f"{path}/prototypes/{revised.json()['id']}"
    revised_flow = client.get(prototype_path, headers=owner).json()
    assert revised_flow["model"] == updated_flow["model"]
    revised_flow["model"]["screens"][1]["body"] = "Deposit due before checkout."
    saved = client.put(
        prototype_path,
        headers=owner,
        json={
            "expected_revision": revised_flow["revision"],
            "model": revised_flow["model"],
        },
    )
    assert saved.status_code == 200, saved.text
    assert client.post(retest_path, headers=owner, json=result_payload).status_code == 409
    result_payload["prototype_revision"] = saved.json()["revision"]
    assert client.post(retest_path, headers=outsider, json=result_payload).status_code == 404
    passed = client.post(retest_path, headers=owner, json=result_payload)
    assert passed.status_code == 201, passed.text
    original = client.get(issue_path, headers=owner).json()
    assert original["model"] != revised_flow["model"]
    assert original["latest_retest"]["outcome"] == "passed"
    assert original["latest_retest"]["screen_path"] == result_payload["screen_path"]
    assert original["latest_retest"]["prototype_revision"] == saved.json()["revision"]
    assert client.get(f"{prototype}/issues", headers=owner).json()[0] == {
        key: val for key, val in original.items() if key != "model"
    }
