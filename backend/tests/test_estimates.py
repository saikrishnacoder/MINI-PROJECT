"""The Estimates workspace uses sealed scope and keeps planning edits separate."""

from decimal import Decimal

from test_architecture import client, create_scope
from test_baselines import register


def test_save_baseline_estimate_with_evidence_and_revision_check():
    _, owner = register()
    _, outsider = register()
    project_id, baseline, _ = create_scope(owner, "Baseline estimate")
    _, other_baseline, _ = create_scope(outsider, "Other project")
    project = f"/api/v1/projects/{project_id}"
    constraints = client.patch(
        project, headers=owner, json={"budget_limit": "3300", "deadline": "2027-01-08"}
    )
    assert constraints.status_code == 200, constraints.text
    path = f"{project}/estimates/{baseline['id']}"
    assert client.get(path, headers=outsider).status_code == 404
    assert (
        client.get(f"{project}/estimates/{other_baseline['id']}", headers=owner).status_code == 404
    )

    initial = client.get(path, headers=owner).json()
    assert initial["estimate"] is None
    keys = [item["key"] for item in baseline["manifest"]["requirements"]]
    assert initial["feasibility"]["missing_component_keys"] == keys
    assert initial["feasibility"]["missing_test_keys"] == keys

    draft = {
        "expected_revision": 0,
        "inputs": {
            "low_hours": "10",
            "expected_hours": "20",
            "high_hours": "40",
            "hourly_rate": "100",
            "currency": "INR",
            "one_time_cost": "100",
            "contingency_percent": "10",
            "weekly_capacity_hours": "20",
            "planned_start": "2027-01-01",
            "budget_in_estimate_currency": True,
            "assumptions": "One engineer and a confirmed payment provider.",
            "confidence": "medium",
        },
    }
    saved = client.put(path, headers=owner, json=draft)
    assert saved.status_code == 200, saved.text
    report = saved.json()
    assert report["baseline_hash"] == baseline["hash"]
    assert report["estimate"]["revision"] == 1
    assert Decimal(report["estimate"]["totals"]["one_time_cost"]["expected"]) == Decimal("2310")
    assert Decimal(report["estimate"]["totals"]["elapsed_weeks"]["high"]) == Decimal(2)
    assert report["feasibility"]["budget_status"] == "high_over_budget"
    assert report["feasibility"]["schedule_status"] == "high_over_deadline"
    assert client.put(path, headers=owner, json=draft).json() == report

    draft["inputs"]["confidence"] = "low"
    assert client.put(path, headers=owner, json=draft).status_code == 409
    draft["expected_revision"] = 1
    assert client.put(path, headers=owner, json=draft).json()["estimate"]["revision"] == 2
    assert client.get(path, headers=owner).json()["estimate"]["inputs"]["confidence"] == "low"
    assert (
        client.get(f"{project}/baselines/{baseline['id']}/verify", headers=owner).status_code == 200
    )
