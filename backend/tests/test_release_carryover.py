"""Open prototype reports survive baseline changes until individually retested."""

from test_architecture import client, create_scope
from test_baselines import register
from test_changes import _analyze, _propose, create_model
from test_releases import approve_tasks


def report(path, owner, architecture, screen, title):
    response = client.post(
        f"{path}/prototypes/{architecture['id']}/issues",
        headers=owner,
        json={
            "prototype_revision": 0,
            "screen_id": screen["id"],
            "title": title,
            "description": f"Missing information on {screen['title']}.",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def propose(path, owner, source, issue_id, title):
    response = client.post(
        f"{path}/changes",
        headers=owner,
        json={
            "baseline_id": source["baseline_id"],
            "architecture_revision_id": source["architecture_revision_id"],
            "prototype_issue_id": issue_id,
            "proposal": {
                "title": title,
                "rationale": "Show the missing details before confirmation.",
                "operations": [{"operation": "add", "text": title, "acceptance_criterion": title}],
            },
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def approve(url, owner, revision=1):
    run = _analyze(url, owner, revision)
    review = client.post(
        f"{url}/review",
        headers=owner,
        json={"expected_hash": run["hash"], "decision": "approved"},
    )
    assert review.status_code == 200, review.text
    return {"expected_hash": run["hash"]}


def test_unrelated_open_issue_still_blocks_release_after_change():
    _, owner = register()
    project_id, baseline, _ = create_scope(owner, "Prototype issue scope")
    path = f"/api/v1/projects/{project_id}"
    work = f"{path}/work-plan"
    architecture = create_model(path, owner, baseline)
    model = client.get(f"{path}/prototypes/{architecture['id']}", headers=owner).json()["model"]
    first, checkout = model["screens"]
    booking = report(path, owner, architecture, first, "Time is missing")
    deposit = report(path, owner, architecture, checkout, "Deposit is unclear")

    def workspace():
        return client.get(work, headers=owner).json()

    def open_issues():
        blockers = workspace()["release_readiness"]["blockers"]
        issues = [item for item in blockers if item["kind"] == "issue"]
        for item in issues:
            assert item["baseline_id"] == baseline["id"]
            assert item["architecture_revision_id"] == architecture["id"]
        return [item["target_id"] for item in issues]

    def apply_fix(issue_id, title):
        change = propose(path, owner, workspace()["latest_source"], issue_id, title)
        url = f"{path}/changes/{change['id']}"
        applied = client.post(f"{url}/apply", headers=owner, json=approve(url, owner))
        assert applied.status_code == 200, applied.text
        return workspace()["latest_source"]

    def retest(issue_id, source, screens, outcome):
        result = client.post(
            f"{path}/prototypes/issues/{issue_id}/retests",
            headers=owner,
            json={
                "architecture_revision_id": source["architecture_revision_id"],
                "prototype_revision": source["prototype_revision"],
                "screen_path": [s["id"] for s in screens],
                "outcome": outcome,
                "note": "Checked the displayed booking details.",
            },
        )
        assert result.status_code == 201, result.text

    assert open_issues() == [booking, deposit]
    other_project, _, _ = create_scope(owner, "Independent release")
    other_work = client.get(f"/api/v1/projects/{other_project}/work-plan", headers=owner).json()
    assert all(item["kind"] != "issue" for item in other_work["release_readiness"]["blockers"])

    b2 = apply_fix(deposit, "Show the deposit amount.")
    assert b2["baseline_version"] == 2
    assert open_issues() == [booking, deposit]
    retest(deposit, b2, [first, checkout], "failed")
    b3 = apply_fix(booking, "Show the appointment time.")
    assert b3["baseline_version"] == 3
    assert open_issues() == [booking, deposit]
    retest(booking, b3, [first], "passed")
    assert open_issues() == [deposit]

    # The only remaining blocker is a failed retest from an older baseline.
    plan = client.post(work, headers=owner, json=b3).json()["selected"]
    approve_tasks(work, owner, plan)
    blockers = workspace()["release_readiness"]["blockers"]
    assert [item["target_id"] for item in blockers] == [deposit]
    payload = {"expected_plan_id": plan["id"], "summary": "Booking details verified."}
    assert client.post(f"{path}/releases", headers=owner, json=payload).status_code == 409

    retest(deposit, b2, [first, checkout], "passed")
    assert workspace()["release_readiness"]["blockers"] == []
    assert client.post(f"{path}/releases", headers=owner, json=payload).status_code == 201


def test_stale_issue_proposal_needs_new_analysis_and_approval_on_current_scope():
    _, owner = register()
    project_id, baseline, _ = create_scope(owner, "Parallel proposals")
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    prototype = client.get(f"{path}/prototypes/{architecture['id']}", headers=owner).json()
    issue = report(path, owner, architecture, prototype["model"]["screens"][0], "Missing time")
    work = f"{path}/work-plan"
    source = client.get(work, headers=owner).json()["latest_source"]
    change = propose(path, owner, source, issue, "Show the appointment time.")
    url = f"{path}/changes/{change['id']}"
    old = approve(url, owner)
    other = _propose(path, owner, baseline, architecture, include_edit=True)
    other_url = f"{path}/changes/{other['id']}"
    applied = client.post(f"{other_url}/apply", headers=owner, json=approve(other_url, owner))
    assert applied.status_code == 200, applied.text
    current = client.get(work, headers=owner).json()["latest_source"]
    update = {
        "expected_revision": 1,
        "redraft_baseline_id": current["baseline_id"],
        "architecture_revision_id": current["architecture_revision_id"],
        "proposal": change["proposal"],
    }
    assert client.patch(other_url, headers=owner, json=update).status_code == 409
    response = client.patch(url, headers=owner, json=update)
    assert response.status_code == 200, response.text
    draft = response.json()
    assert draft["status"] == "draft" and draft["current_run"] is None
    assert draft["source_baseline_id"] == current["baseline_id"]
    assert draft["prototype_issue"]["baseline_id"] == baseline["id"]
    assert client.post(f"{url}/apply", headers=owner, json=old).status_code == 409
    fresh = approve(url, owner, revision=2)
    history = client.get(f"{url}/impact-runs", headers=owner).json()
    assert history[1]["hash"] == old["expected_hash"]
    assert history[1]["decision"]["decision"] == "approved"
    assert client.post(f"{url}/apply", headers=owner, json=fresh).status_code == 200
