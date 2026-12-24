"""Build project-scoped, assignable work against frozen source revisions."""

from test_architecture import client, create_scope
from test_baselines import register
from test_changes import create_model


def test_project_work_plan_pins_coverage_and_preserves_assignments_across_regeneration():
    owner_id, owner = register()
    teammate_id, teammate = register()
    outsider_id, outsider = register()
    project_id, baseline, _ = create_scope(owner, "Appointment work plan")
    path = f"/api/v1/projects/{project_id}"
    work = f"{path}/work-plan"
    assert client.get(work, headers=outsider).status_code == 404
    assert client.get(work, headers=owner).json()["blocker"] == "architecture"
    architecture = create_model(path, owner, baseline)

    workspace = client.get(work, headers=owner).json()
    assert workspace["current_user_id"] == owner_id
    assert workspace["selected"] is None
    source = workspace["latest_source"]
    generated = client.post(work, headers=owner, json=source)
    assert generated.status_code == 201, generated.text
    plan = generated.json()["selected"]
    screen_task = next(task for task in plan["tasks"] if "Checkout page" in task["title"])
    task_path = f"{work}/tasks/{screen_task['id']}"
    deposit = baseline["manifest"]["requirements"][1]
    assert screen_task["coverage"]["requirement_version_ids"] == [deposit["version_id"]]
    screen_id = screen_task["coverage"]["screen_ids"][0]
    assert any(
        screen["id"] == screen_id and screen["title"] == "Checkout page"
        for screen in plan["snapshot"]["screens"]
    )
    assert (
        plan["snapshot"]["requirements"][1]["acceptance_criterion"]
        == deposit["acceptance_criterion"]
    )
    assert any(task["title"] == "Implement Booking service" for task in plan["tasks"])
    forbidden_assignment = {"assignee_id": outsider_id, "expected_revision": 1}
    assert client.patch(task_path, headers=owner, json=forbidden_assignment).status_code == 422

    teammate_email = client.get("/api/v1/auth/session", headers=teammate).json()["email"]
    added = client.post(f"{work}/members", headers=owner, json={"email": teammate_email})
    assert added.status_code == 201, added.text
    assert added.json()["user_id"] == teammate_id
    assert added.json()["role"] == "viewer"
    assert client.post(work, headers=teammate, json=source).status_code == 403
    assert (
        client.post(f"{work}/members", headers=teammate, json={"email": teammate_email}).status_code
        == 403
    )
    assigned = client.patch(
        task_path, headers=owner, json={"expected_revision": 1, "assignee_id": teammate_id}
    )
    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["revision"] == 2
    assert (
        client.patch(
            task_path, headers=teammate, json={"expected_revision": 2, "assignee_id": None}
        ).status_code
        == 403
    )
    assert (
        client.patch(
            task_path, headers=owner, json={"expected_revision": 1, "status": "in_progress"}
        ).status_code
        == 409
    )
    submitted = client.post(
        f"{task_path}/submit",
        headers=teammate,
        json={"expected_revision": 2, "evidence": "The checkout displays a deposit amount."},
    )
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["status"] == "submitted"
    review = {
        "expected_revision": 3,
        "decision": "approved",
        "checked_version_ids": [deposit["version_id"]],
    }
    assert client.post(f"{task_path}/review", headers=teammate, json=review).status_code == 403
    unchecked = {**review, "checked_version_ids": []}
    assert client.post(f"{task_path}/review", headers=owner, json=unchecked).status_code == 422
    blocked = client.get(work, headers=owner).json()["release_readiness"]
    assert any(
        reason["target_id"] == screen_task["id"] and reason["task_status"] == "submitted"
        for reason in blocked["blockers"]
    )
    returned = client.post(
        f"{task_path}/review",
        headers=owner,
        json={
            "expected_revision": 3,
            "decision": "changes_requested",
            "note": "Show the amount before asking for payment.",
        },
    )
    assert returned.status_code == 200, returned.text
    assert returned.json()["status"] == "changes_requested"
    assert returned.json()["latest_review"]["reviewer_id"] == owner_id
    sent_again = client.post(
        f"{task_path}/submit",
        headers=teammate,
        json={"expected_revision": 4, "evidence": "Amount now appears above the payment button."},
    )
    assert sent_again.status_code == 200, sent_again.text
    assert client.post(f"{task_path}/review", headers=owner, json=review).status_code == 409
    review["expected_revision"] = 5
    completed = client.post(f"{task_path}/review", headers=owner, json=review)
    assert completed.status_code == 200, completed.text
    assert completed.json()["status"] == "approved"
    assert completed.json()["latest_review"]["checked_version_ids"] == [deposit["version_id"]]

    for task in plan["tasks"]:
        if task["id"] == screen_task["id"]:
            continue
        endpoint = f"{work}/tasks/{task['id']}"
        response = client.post(
            f"{endpoint}/submit",
            headers=owner,
            json={"expected_revision": 1, "evidence": "Implementation checked locally."},
        )
        assert response.status_code == 200, response.text
        response = client.post(
            f"{endpoint}/review",
            headers=owner,
            json={
                "expected_revision": 2,
                "decision": "approved",
                "checked_version_ids": task["coverage"]["requirement_version_ids"],
            },
        )
        assert response.status_code == 200, response.text
    ready = client.get(work, headers=owner).json()["release_readiness"]
    assert ready["approved_tasks"] == len(plan["tasks"])
    assert ready["blockers"] == []

    clarification = client.post(
        f"{path}/clarifications",
        headers=owner,
        json={"question": "Which environments should display a booking reference?"},
    )
    assert clarification.status_code == 201, clarification.text
    blockers = client.get(work, headers=owner).json()["release_readiness"]["blockers"]
    assert [item["kind"] for item in blockers] == ["clarification"]
    clarified = client.post(
        f"{path}/clarifications/{clarification.json()['id']}/resolve",
        headers=owner,
        json={"answer": "Both staging and production."},
    )
    assert clarified.status_code == 200, clarified.text
    assert client.get(work, headers=owner).json()["release_readiness"]["blockers"] == []

    retried = client.post(work, headers=owner, json=source).json()["selected"]
    assert retried["id"] == plan["id"]
    assert completed.json() in retried["tasks"]

    prototype_path = f"{path}/prototypes/{architecture['id']}"
    prototype = client.get(prototype_path, headers=owner).json()
    issue = client.post(
        f"{prototype_path}/issues",
        headers=owner,
        json={
            "screen_id": screen_id,
            "prototype_revision": prototype["revision"],
            "title": "Checkout issue",
            "description": "The confirmation view does not preserve the review outcome.",
        },
    )
    assert issue.status_code == 201, issue.text
    blockers = client.get(work, headers=owner).json()["release_readiness"]["blockers"]
    assert [(item["kind"], item["target_id"]) for item in blockers] == [
        ("issue", issue.json()["id"])
    ]
    for screen in prototype["model"]["screens"]:
        if screen["id"] == screen_id:
            screen["title"] = "Deposit checkout"
            screen["requirement_version_ids"] = []
            screen["component_ids"] = []
    saved = client.put(
        prototype_path,
        headers=owner,
        json={"expected_revision": prototype["revision"], "model": prototype["model"]},
    )
    assert saved.status_code == 200, saved.text
    assert client.post(work, headers=owner, json=source).status_code == 409
    updated = client.get(work, headers=owner).json()
    assert updated["release_readiness"]["plan_id"] is None
    assert {item["kind"] for item in updated["release_readiness"]["blockers"]} == {"plan", "issue"}
    latest = updated["latest_source"]
    new_plan = client.post(work, headers=owner, json=latest).json()["selected"]
    assert new_plan["id"] != plan["id"]
    assert any(screen["title"] == "Deposit checkout" for screen in new_plan["snapshot"]["screens"])
    assert all(task["assignee_id"] is None for task in new_plan["tasks"])
    original = client.get(work, headers=teammate, params={"plan_id": plan["id"]}).json()["selected"]
    assert original == retried

    other_project_id, _, _ = create_scope(outsider, "Another work plan")
    wrong_work = f"/api/v1/projects/{other_project_id}/work-plan"
    assert (
        client.get(wrong_work, headers=outsider, params={"plan_id": plan["id"]}).status_code == 404
    )
    assert (
        client.patch(
            f"{wrong_work}/tasks/{screen_task['id']}",
            headers=outsider,
            json={"expected_revision": 3, "status": "todo"},
        ).status_code
        == 404
    )


def test_removal_releases_open_tasks_and_preserves_submissions_until_review():
    _, owner = register()
    user_id, teammate = register()
    email = client.get("/api/v1/auth/session", headers=teammate).json()["email"]
    project_id, baseline, _ = create_scope(owner, "Work handover")
    path = f"/api/v1/projects/{project_id}"
    work = f"{path}/work-plan"
    create_model(path, owner, baseline)
    source = client.get(work, headers=owner).json()["latest_source"]
    tasks = client.post(work, headers=owner, json=source).json()["selected"]["tasks"]
    client.post(f"{work}/members", headers=owner, json={"email": email}).raise_for_status()
    for task in tasks[:2]:
        client.patch(
            f"{work}/tasks/{task['id']}",
            headers=owner,
            json={"expected_revision": 1, "assignee_id": user_id},
        ).raise_for_status()
    submitted = f"{work}/tasks/{tasks[0]['id']}"
    client.post(
        f"{submitted}/submit",
        headers=teammate,
        json={"expected_revision": 2, "evidence": "Verified checkout on mobile."},
    ).raise_for_status()
    assert client.delete(f"{path}/team/{user_id}", headers=owner).status_code == 204
    assert client.get(work, headers=teammate).status_code == 404
    first, second = client.get(work, headers=owner).json()["selected"]["tasks"][:2]
    assert first["assignee_id"] == user_id and first["revision"] == 3
    assert second["assignee_id"] is None and second["revision"] == 3
    returned = client.post(
        f"{submitted}/review",
        headers=owner,
        json={"expected_revision": 3, "decision": "changes_requested", "note": "Recheck checkout."},
    )
    assert returned.json()["assignee_id"] is None
    assert returned.json()["latest_review"]["submitted_by_id"] == user_id
