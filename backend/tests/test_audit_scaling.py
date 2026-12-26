"""Exercise bounded audit evidence and persistence for large project scopes."""

from uuid import UUID

from sqlalchemy import event
from test_audit import _project, _requirement
from test_baselines import client, register

from app.db import engine
from app.models.requirements import Requirement, RequirementVersion
from app.services import audit
from app.services.audit_rules import evaluate_rules
from app.services.requirements import CurrentRequirement


def requirements(count):
    return [
        CurrentRequirement(
            requirement=Requirement(key=f"REQ-{index:03}"),
            version=RequirementVersion(
                id=UUID(int=index),
                text="Record attendance at the door.",
                acceptance_criterion="The time is saved.",
                provenance="human",
                created_by_id=UUID(int=1),
            ),
        )
        for index in range(1, count + 1)
    ]


def test_duplicate_audit_evidence_is_bounded_and_reports_the_remaining_count():
    findings = evaluate_rules(requirements(75)).findings
    assert len(findings) == 75
    assert all(finding.type == "duplication" for finding in findings)
    assert findings[0].evidence.count("REQ-") == 5
    assert "69 more" in findings[0].evidence
    assert "REQ-001" not in findings[0].evidence
    assert evaluate_rules(requirements(2)).findings[0].evidence == (
        "Identical normalized wording in REQ-002."
    )


def test_scoring_a_page_uses_duplicate_context_from_other_pages():
    items = requirements(13)
    version_id = items[-1].version.id
    whole = evaluate_rules(items)
    page = evaluate_rules(items, version_ids={version_id})
    assert page.version_scores == {version_id: whole.version_scores[version_id]}
    assert page.findings == [
        finding for finding in whole.findings if finding.version_id == version_id
    ]
    assert evaluate_rules(items, include_findings=False).quality == whole.quality


def test_audit_batches_inserts_and_a_second_run_does_not_duplicate_findings(monkeypatch):
    _, owner = register()
    path = f"/api/v1/projects/{_project(owner)}"
    for _ in range(5):
        _requirement(path, owner, "Store the selected booking time.")
    monkeypatch.setattr(audit, "FINDING_BATCH_SIZE", 2, raising=False)
    counts = []

    def capture(_conn, _cursor, statement, parameters, _context, _executemany):
        if "INSERT INTO audit_findings" in statement:
            counts.append(sum(key.startswith("requirement_version_id_m") for key in parameters))

    event.listen(engine, "before_cursor_execute", capture)
    try:
        response = client.post(f"{path}/audit/rules", headers=owner)
        assert response.status_code == 200, response.text
        assert response.json()["new_findings"] == 5
        assert counts == [2, 2, 1]
        response = client.post(f"{path}/audit/rules", headers=owner)
        assert response.status_code == 200, response.text
        assert response.json()["new_findings"] == 0
    finally:
        event.remove(engine, "before_cursor_execute", capture)
    page = client.get(f"{path}/requirements/page?limit=1", headers=owner).json()
    assert page["items"][0]["checks"] == ["duplication"]
    assert page["next_cursor"]
