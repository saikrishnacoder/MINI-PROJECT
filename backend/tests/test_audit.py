"""Audit evidence, recommendation provenance, and append-only rewrite decisions."""

import json
import uuid

from sqlalchemy import select
from test_baselines import client, register

from app.ai import client as ai_client
from app.ai.fake_client import FakeClient
from app.db import SessionLocal
from app.models.ai import AIExecution, AISuggestion
from app.models.users import ProjectMember

ORIGINAL = "When customers choose Book, the system must quickly reserve the selected slot."
REWRITE = "When customers choose Book, the booking system shall reserve the selected slot."


def _project(headers, *, ai_enabled=True):
    project = client.post(
        "/api/v1/projects", headers=headers, json={"title": "Salon audit", "ai_enabled": ai_enabled}
    )
    assert project.status_code == 201, project.text
    return project.json()["id"]


def _requirement(path, owner, text=ORIGINAL):
    response = client.post(
        f"{path}/requirements",
        headers=owner,
        json={
            "text": text,
            "type": "functional",
            "acceptance_criterion": "The selected slot is reserved.",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _finding(evidence, *, rewrite=REWRITE):
    return {
        "type": "ambiguity",
        "severity": "medium",
        "evidence": evidence,
        "suggestion": "Describe the observable booking system response.",
        "confidence": 0.8,
        "ears_rewrite": rewrite,
    }


def test_verified_ai_quotes_and_rules_share_view_and_rewrite_appends_draft(monkeypatch):
    _, owner = register()
    editor_id, editor = register()
    viewer_id, viewer = register()
    _, outsider = register()
    project_id = _project(owner)
    path = f"/api/v1/projects/{project_id}"
    with SessionLocal.begin() as session:
        for role, user_id in (("editor", editor_id), ("viewer", viewer_id)):
            session.add(
                ProjectMember(
                    project_id=uuid.UUID(project_id),
                    user_id=uuid.UUID(user_id),
                    role=role,
                )
            )
    requirement = _requirement(path, owner)
    route = f"{path}/requirements/{requirement['id']}"
    peer = _requirement(path, owner, "The salon should send a deposit receipt.")
    reviewed = client.post(f"{route}/versions/1/confirm", headers=owner).json()
    peer_route = f"{path}/requirements/{peer['id']}"
    client.post(f"{peer_route}/versions/1/confirm", headers=owner).raise_for_status()
    baseline_candidate = client.get(f"{path}/baselines/candidate", headers=owner).json()
    sealed = client.post(
        f"{path}/baselines",
        headers=owner,
        json={"expected_hash": baseline_candidate["hash"]},
    )
    assert sealed.status_code == 200, sealed.text
    old_history = client.get(f"{route}/versions", headers=owner).json()
    provider = FakeClient(
        responses=[
            json.dumps(
                {
                    "findings": [
                        _finding("quickly"),
                        _finding("Quickly"),
                        _finding("send a deposit receipt"),
                        _finding("invented timing threshold"),
                    ]
                }
            )
        ]
    )
    monkeypatch.setattr(ai_client, "get_client", lambda task: provider)
    payload = {"requirement_version_id": reviewed["id"]}
    assert client.post(f"{path}/audit/ai", headers=viewer, json=payload).status_code == 403
    assert client.get(f"{path}/findings", headers=outsider).status_code == 404
    run = client.post(f"{path}/audit/ai", headers=editor, json=payload)
    assert run.status_code == 200, run.text
    result = run.json()
    assert result["new_findings"] == result["new_rule_findings"] == 1
    assert result["discarded_findings"] == 3
    assert len(provider.calls) == 1
    with SessionLocal.begin() as session:
        execution = session.get(AIExecution, uuid.UUID(result["execution_id"]))
        assert execution.input_refs["requirement_version_id"] == reviewed["id"]
        assert [finding["evidence"] for finding in execution.output["findings"]] == ["quickly"]
        assert not session.scalar(
            select(AISuggestion.id).where(AISuggestion.execution_id == execution.id)
        )

    listing = client.get(f"{path}/findings", headers=viewer).json()
    assert {finding["origin"] for finding in listing} == {"ai", "rule"}
    filtered = client.get(
        f"{path}/findings",
        headers=viewer,
        params={"severity": "medium", "origin": "ai", "status": "open"},
    ).json()
    assert len(filtered) == 1
    found = filtered[0]
    assert found["evidence"] == "quickly"
    decision_url = f"{path}/findings/{found['id']}/decision"
    assert (
        client.post(decision_url, headers=viewer, json={"decision": "apply_rewrite"}).status_code
        == 403
    )
    assert (
        client.post(decision_url, headers=outsider, json={"decision": "apply_rewrite"}).status_code
        == 404
    )
    rewrite = client.post(decision_url, headers=editor, json={"decision": "apply_rewrite"})
    assert rewrite.status_code == 200, rewrite.text
    append = rewrite.json()
    assert append["finding"]["status"] == "applied"
    assert append["new_version"]["version_number"] == reviewed["version_number"] + 1
    assert append["new_version"]["validation_status"] == "unvalidated"
    assert append["new_version"]["text"] == REWRITE
    assert append["new_version"]["acceptance_criterion"] == reviewed["acceptance_criterion"]
    assert append["finding"]["applied_version_id"] == append["new_version"]["id"]
    assert client.get(f"{route}/versions", headers=editor).json()[:-1] == old_history
    assert client.get(f"{path}/baselines", headers=editor).json() == [sealed.json()]
    assert (
        client.post(decision_url, headers=editor, json={"decision": "apply_rewrite"}).status_code
        == 409
    )

    rule = next(item for item in listing if item["origin"] == "rule")
    rule_url = f"{path}/findings/{rule['id']}/decision"
    assert client.post(rule_url, headers=editor, json={"decision": "dismiss"}).status_code == 422
    dismissed = client.post(
        rule_url,
        headers=editor,
        json={
            "decision": "dismiss",
            "reason": "Requirement wording was revised.",
        },
    )
    assert dismissed.status_code == 200, dismissed.text
    assert dismissed.json()["finding"]["decision_reason"] == "Requirement wording was revised."
    assert dismissed.json()["new_version"] is None

    provider.responses.append(json.dumps({"findings": [_finding("reserve", rewrite=ORIGINAL)]}))
    current_id = append["new_version"]["id"]
    client.post(
        f"{path}/audit/ai", headers=editor, json={"requirement_version_id": current_id}
    ).raise_for_status()
    new_finding = next(
        item
        for item in client.get(f"{path}/findings?origin=ai&status=open", headers=owner).json()
        if item["requirement_version_id"] == current_id
    )
    client.patch(
        route, headers=editor, json={"expected_version": 3, "text": "Reserve the chosen slot."}
    ).raise_for_status()
    stale_url = f"{path}/findings/{new_finding['id']}/decision"
    assert (
        client.post(stale_url, headers=editor, json={"decision": "apply_rewrite"}).status_code
        == 409
    )
    accepted = client.post(stale_url, headers=editor, json={"decision": "accept"})
    assert accepted.json()["finding"]["status"] == "accepted"
    assert accepted.json()["new_version"] is None


def test_duplicate_claims_need_a_supplied_peer_and_repeated_quotes_are_counted_once(monkeypatch):
    _, owner = register()
    path = f"/api/v1/projects/{_project(owner)}"
    target = _requirement(path, owner)
    peer = _requirement(path, owner, "Reserve the selected slot when Book is pressed.")

    def duplicate(key):
        return {
            **_finding("reserve the selected slot", rewrite=None),
            "type": "duplication",
            "suggestion": f"Consolidate with {key}.",
        }

    valid = duplicate(peer["key"])
    findings = [
        duplicate("another requirement"),
        duplicate(target["key"]),
        duplicate("REQ-999"),
        {**duplicate("REQ-999"), "type": "consistency"},
        valid,
        valid,
        _finding("quickly"),
    ]
    provider = FakeClient(responses=[json.dumps({"findings": findings})])
    monkeypatch.setattr(ai_client, "get_client", lambda task: provider)
    response = client.post(
        f"{path}/audit/ai",
        headers=owner,
        json={"requirement_version_id": target["current_version"]["id"]},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["discarded_findings"] == 5
    assert result["new_findings"] == 2
    with SessionLocal.begin() as session:
        execution = session.get(AIExecution, uuid.UUID(result["execution_id"]))
        assert execution.prompt_version == "v3"
        assert execution.output["findings"] == [valid, _finding("quickly")]


def test_placeholder_deduplication_preserves_unrelated_defects(monkeypatch):
    _, owner = register()
    path = f"/api/v1/projects/{_project(owner)}"
    target = _requirement(path, owner, "Retain data for TBD days and restore it quickly.")
    unclear = _finding("quickly", rewrite=None)
    missing = {**_finding("TBD days", rewrite=None), "type": "completeness"}
    findings = [
        {**_finding("TBD", rewrite=None), "type": "testability"},
        unclear,
        missing,
        {**unclear, "type": "testability"},
        _finding("TBD", rewrite=None),
    ]
    provider = FakeClient(responses=[json.dumps({"findings": findings})])
    monkeypatch.setattr(ai_client, "get_client", lambda task: provider)
    response = client.post(
        f"{path}/audit/ai",
        headers=owner,
        json={"requirement_version_id": target["current_version"]["id"]},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["discarded_findings"] == 2
    with SessionLocal.begin() as session:
        execution = session.get(AIExecution, uuid.UUID(result["execution_id"]))
        assert execution.output["findings"] == [unclear, missing, findings[3]]


def test_timing_rule_respects_explicit_limits_and_separate_acceptance_checks():
    from app.services.audit_rules import _ambiguous_term

    for phrase in ("promptly", "without delay", "as soon as possible"):
        wording = f"Send the alert {phrase}"
        assert _ambiguous_term(wording, None).group() == phrase
        assert _ambiguous_term(wording, "Alert delivered within 30 seconds.") is None
        assert _ambiguous_term(f"{wording}, within 250 ms.", None) is None
        assert _ambiguous_term(f"{wording}, in less than two minutes.", None) is None
    assert _ambiguous_term("The form must be easily accessible within 1 second.", None)


def test_single_capabilities_and_genuine_independent_duties():
    from app.services.audit import _single_capability

    assert _single_capability("Users must be able to file a return.", "Also show a receipt.")
    assert _single_capability(
        "A clerk must be able to select a date and time.",
        "A clerk must be able to select a date. A clerk must be able to select a time.",
    )
    for text in (
        "A clerk must be able to create and cancel a reservation.",
        "A clerk must be able to create reservations. Administrators must approve them.",
        "A clerk must record a date and must be able to export the report.",
        "A clerk must be able to select a date and select an account.",
        "Archive each invoice and email the customer.",
    ):
        assert not _single_capability(text, "Split the independent actions.")


def test_implementation_advice_requires_an_exact_action_and_observable_result_to_discard():
    from app.schemas.audit import SemanticAuditOutput
    from app.services.audit import _ground_findings

    text = "A member must be able to reserve a locker."
    criterion = "After members reserve a locker, the panel displays the assigned number."
    proposed = {
        **_finding("reserve a locker", rewrite=None),
        "type": "testability",
        "suggestion": "Specify the interface for choosing a locker.",
    }

    def retained(check, **changes):
        output = SemanticAuditOutput(findings=[{**proposed, **changes}])
        _ground_findings(output, text, check, "REQ-001", set())
        return bool(output.findings)

    assert not retained(criterion)
    assert retained(None)
    assert retained("When members reserve a locker, verify the request.")
    assert retained("When members cancel a locker, the panel displays the assigned number.")
    assert retained("After members reserve a locker, the panel displays a TBD number.")
    assert retained(criterion, severity="high")
    assert retained(criterion, suggestion="Specify the outcome for a duplicate request.")
    assert retained(criterion, suggestion="Clarify which of the two locker numbers applies.")


def test_missing_check_is_not_a_second_omission():
    from app.schemas.audit import SemanticAuditOutput
    from app.services.audit import _ground_findings

    text = "The dashboard shall refresh rapidly."
    measurement = {**_finding("rapidly", rewrite=None), "type": "testability"}
    missing_check = {
        **_finding(text, rewrite=None),
        "type": "completeness",
        "suggestion": "Provide an acceptance criterion for the refresh.",
    }
    output = SemanticAuditOutput(findings=[missing_check, measurement])
    _ground_findings(output, text, None, "REQ-001", set())
    assert [item.type for item in output.findings] == ["testability"]
    output = SemanticAuditOutput(findings=[missing_check])
    _ground_findings(output, text, None, "REQ-001", set())
    assert [item.type for item in output.findings] == ["completeness"]


def test_quoted_trigger_and_unverifiable_outcome_retain_both_diagnoses():
    from app.schemas.audit import SemanticAuditOutput
    from app.services.audit import _ground_findings

    text = "The operator shall rotate backups when necessary."
    trigger = {
        **_finding("when necessary", rewrite=None),
        "type": "completeness",
        "suggestion": "Define the triggering conditions for rotation.",
    }
    check = {
        **_finding(text, rewrite=None),
        "type": "completeness",
        "suggestion": "Provide an acceptance criterion for successful rotation.",
    }
    unclear = {**trigger, "type": "ambiguity"}
    measurement = {**check, "type": "testability"}
    for pair in ([trigger, measurement], [check, unclear], [unclear, check]):
        output = SemanticAuditOutput(findings=pair)
        _ground_findings(output, text, None, "REQ-001", set())
        assert {(f.type, f.evidence) for f in output.findings} == {
            ("ambiguity", "when necessary"),
            ("testability", text),
        }
    # A missing trigger without a quoted qualifier is still a missing decision.
    output = SemanticAuditOutput(findings=[{**trigger, "evidence": "rotate backups"}])
    _ground_findings(output, text, None, "REQ-001", set())
    assert [f.type for f in output.findings] == ["completeness"]
    output = SemanticAuditOutput(findings=[trigger])
    _ground_findings(output, text, "Rotate at 80% capacity.", "REQ-001", set())
    assert [f.type for f in output.findings] == ["completeness"]


def test_unbounded_timing_deduplication_needs_both_effects_and_preserves_clock_events():
    from app.schemas.audit import SemanticAuditOutput
    from app.services.audit import _ground_findings

    text = "Send the receipt without delay."
    unclear = _finding("without delay", rewrite=None)
    check = {**unclear, "type": "testability", "suggestion": "Specify a measurable deadline."}
    limit = {**unclear, "type": "completeness", "suggestion": "Define the time limit."}
    event = {**limit, "suggestion": "Define the start event for the time limit."}

    def retained(*findings):
        output = SemanticAuditOutput(findings=list(findings))
        _ground_findings(output, text, None, "REQ-001", set())
        return [finding.type for finding in output.findings]

    assert retained(limit, unclear, check) == ["ambiguity", "testability"]
    assert retained(unclear, check, event) == ["ambiguity", "testability", "completeness"]
    assert retained(limit, unclear) == ["completeness", "ambiguity"]
    assert retained(limit, check) == ["completeness", "testability"]


def test_format_advice_requires_a_real_constraint_or_competing_interpretations():
    from app.schemas.audit import SemanticAuditOutput
    from app.services.audit import _ground_findings

    text = "Operators must download invoices."
    check = "The saved invoice contains the order reference."
    proposal = {
        **_finding("download invoices", rewrite=None),
        "suggestion": "Define what constitutes 'download invoices' (e.g., save a PDF file).",
    }

    def retained(criterion=check, **changes):
        output = SemanticAuditOutput(findings=[{**proposal, **changes}])
        _ground_findings(output, text, criterion, "REQ-001", set())
        return bool(output.findings)

    assert not retained()
    assert not retained(type="testability")
    assert retained(None)
    assert retained(severity="high")
    assert retained("Verify the invoice format.")
    assert retained("Open the PDF file.")
    assert retained(suggestion="Define what constitutes 'download invoices' (e.g., CSV or PDF).")
    assert retained(suggestion="Clarify if the PDF should include unpaid invoices.")
    assert retained(
        suggestion="Define what constitutes 'download invoices' (e.g., all or selected)."
    )


def test_measurement_duplicates_do_not_hide_independent_checks():
    from app.services.audit import _same_missing_limit

    limit = "Complete the transfer within TBD seconds."
    assert _same_missing_limit(limit, "Specify the deadline.", {"tbd"})
    timing = "Define a pass/fail criterion for the elapsed time."
    assert _same_missing_limit(limit, timing, {"tbd"})
    assert not _same_missing_limit("Send the report to TBD.", timing, {"tbd"})
    assert not _same_missing_limit(limit, "Define a pass/fail check for data loss.", {"tbd"})
    assert not _same_missing_limit(limit, "Specify the deadline.", set())
    assert not _same_missing_limit(limit, "Specify the start event for the duration.", {"tbd"})
    assert not _same_missing_limit(
        "Transfer within TBD seconds and notify users.", "Specify the deadline.", {"tbd"}
    )
    assert not _same_missing_limit(limit, "Define the output format.", {"tbd"})


def test_trigger_duplicates_preserve_an_independent_missing_decision():
    from app.schemas.audit import SemanticAuditOutput
    from app.services.audit import _ground_findings

    text = "Rotate backups when appropriate."
    unclear = {
        **_finding("when appropriate", rewrite=None),
        "suggestion": "Clarify when to rotate.",
    }
    missing = {
        **_finding(text, rewrite=None),
        "type": "completeness",
        "suggestion": "Define the trigger for rotation.",
    }
    independent = {**missing, "evidence": "backups", "suggestion": "Specify the retention policy."}
    output = SemanticAuditOutput(findings=[missing, unclear, independent])
    _ground_findings(output, text, None, "REQ-001", set())
    assert [f.evidence for f in output.findings] == ["when appropriate", "backups"]


def test_consistency_must_involve_the_target():
    from app.services.audit import _supported_comparison

    def supported(suggestion):
        return _supported_comparison("consistency", suggestion, "REQ-003", {"REQ-001", "REQ-002"})

    assert not supported("Reconcile REQ-001 and REQ-002.")
    assert not supported("Reconcile with req-099.")
    assert supported("Align REQ-003 with REQ-001 and REQ-002.")
    assert supported("Reconcile with REQ-001.")
    assert supported("Resolve the contradictory limits in this sentence.")


def test_nfr_pass_stores_pending_recommendation_and_rule_score_works_without_ai(monkeypatch):
    _, owner = register()
    project_id = _project(owner)
    path = f"/api/v1/projects/{project_id}"
    _requirement(path, owner)
    recommendation = {
        "category": "backup",
        "gap": "Backup and restore behavior is unspecified.",
        "suggestion": "Define how booking records are recovered.",
    }
    provider = FakeClient(responses=[json.dumps({"items": [recommendation]})])

    def get_client(task):
        assert task == "audit_project_nfr"
        return provider

    monkeypatch.setattr(ai_client, "get_client", get_client)
    run = client.post(f"{path}/audit/ai", headers=owner, json={})
    assert run.status_code == 200, run.text
    result = run.json()
    assert result["recommendations"][0]["recommendation"] == {
        **recommendation,
        "provenance": "recommendation",
    }
    with SessionLocal.begin() as session:
        suggestion = session.get(AISuggestion, uuid.UUID(result["recommendations"][0]["id"]))
        assert suggestion.project_id == uuid.UUID(project_id)
        assert suggestion.status == "pending"
        assert suggestion.payload["provenance"] == "recommendation"
        assert suggestion.target_id is None
    summary = client.get(f"{path}/audit/summary", headers=owner).json()
    assert summary["nfr_execution_id"] == result["execution_id"]
    assert len(summary["quality"]["breakdown"]) == 9
    ambiguity = next(
        row for row in summary["quality"]["breakdown"] if row["criterion"] == "ambiguity"
    )
    assert (ambiguity["checked"], ambiguity["passed"]) == (1, 0)
    assert 0 < summary["quality"]["score"] < 100

    off_project = _project(owner, ai_enabled=False)
    off_path = f"/api/v1/projects/{off_project}"
    _requirement(off_path, owner)
    assert client.post(f"{off_path}/audit/ai", headers=owner, json={}).status_code == 409
    assert client.post(f"{off_path}/audit/rules", headers=owner).json()["new_findings"] == 1
    assert client.post(f"{off_path}/audit/rules", headers=owner).json()["new_findings"] == 0
    assert client.get(f"{off_path}/findings", headers=owner).json()[0]["origin"] == "rule"
    assert len(provider.calls) == 1
