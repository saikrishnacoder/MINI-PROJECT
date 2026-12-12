"""Approval is bound to a frozen, verifiable scope in PostgreSQL."""

import hashlib
import uuid

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from test_baselines import client, register
from test_clarifications import new_project

from app.db import SessionLocal
from app.domain.hashing import canonical_manifest_json, manifest_hash
from app.models.audit import AuditEvent, AuditFinding
from app.models.baselines import Approval
from app.models.requirements import Requirement


def create_requirement(path, headers, wording, *, confirm=True):
    response = client.post(
        f"{path}/requirements",
        headers=headers,
        json={
            "text": wording,
            "type": "functional",
            "acceptance_criterion": "The system returns an observable result.",
        },
    )
    assert response.status_code == 201, response.text
    requirement = response.json()
    if confirm:
        confirm_requirement(path, headers, requirement["id"], 1)
    return requirement


def confirm_requirement(path, headers, requirement_id, version):
    response = client.post(
        f"{path}/requirements/{requirement_id}/versions/{version}/review",
        headers=headers,
        json={"decision": "confirmed"},
    )
    assert response.status_code == 200, response.text
    return response.json()


def seal(path, headers, previous=0, note=None):
    baseline = f"{path}/baselines"
    candidate = client.get(f"{baseline}/candidate", headers=headers).json()
    assert candidate["next_version"] == previous + 1
    assert candidate["blocking_reasons"] == []
    result = client.post(
        baseline,
        headers=headers,
        json={
            "expected_baseline_version": previous,
            "expected_hash": candidate["hash"],
            "note": note,
        },
    )
    assert result.status_code == 200, result.text
    return result.json()


def test_hash_is_stable_across_key_order_and_explicitly_versioned():
    source = {
        "schema_version": 1,
        "requirements": [{"text": "Café", "key": "REQ-002"}, {"key": "REQ-001", "text": "Book"}],
    }
    reordered = {
        "requirements": [{"text": "Book", "key": "REQ-001"}, {"key": "REQ-002", "text": "Café"}],
        "schema_version": 1,
    }
    canonical = (
        '{"requirements":[{"key":"REQ-001","text":"Book"},{"key":"REQ-002","text":"Café"}],'
        '"schema_version":1}'
    )
    assert canonical_manifest_json(source) == canonical
    assert manifest_hash(source) == manifest_hash(reordered)
    assert manifest_hash(source) == hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    assert manifest_hash(source | {"schema_version": 2}) != manifest_hash(source)
    assert source["requirements"][0]["key"] == "REQ-002"
    with pytest.raises(ValueError, match="schema version"):
        manifest_hash({"requirements": []})


def test_seal_reports_all_blockers_then_records_approval_and_immutable_event():
    actor, owner = register()
    _, path = new_project(owner)
    req = create_requirement(path, owner, "The system shall reserve the slot.", confirm=False)
    draft = req["current_version"]["id"]
    with SessionLocal.begin() as session:
        finding = AuditFinding(
            requirement_version_id=uuid.UUID(draft),
            type="testability",
            severity="high",
        )
        session.add_all(
            [
                finding,
                AuditFinding(
                    requirement_version_id=uuid.UUID(draft), type="ambiguity", severity="low"
                ),
            ]
        )
        session.flush()
        finding_id = str(finding.id)
    response = client.post(
        f"{path}/clarifications", headers=owner, json={"question": "Which timezone is used?"}
    )
    assert response.status_code == 201, response.text
    question_id = response.json()["id"]
    rejected = client.post(f"{path}/baselines", headers=owner, json={"expected_hash": "a" * 64})
    assert rejected.status_code == 409, rejected.text
    reasons = {reason["code"]: reason for reason in rejected.json()["detail"]["reasons"]}
    assert reasons.keys() == {
        "requirement_unconfirmed",
        "scope_empty",
        "open_audit_finding",
        "unresolved_clarification",
    }
    assert reasons["requirement_unconfirmed"]["requirement_key"] == "REQ-001"
    assert reasons["open_audit_finding"]["finding_id"] == finding_id
    assert reasons["unresolved_clarification"]["clarification_id"] == question_id
    with SessionLocal() as session:
        assert session.scalar(select(func.count(Approval.id))) == 0
        assert session.scalar(select(func.count(AuditEvent.id))) == 0
    assert client.get(f"{path}/baselines", headers=owner).json() == []
    confirm_requirement(path, owner, req["id"], 1)
    assert (
        client.post(
            f"{path}/findings/{finding_id}/decision",
            headers=owner,
            json={"decision": "dismiss", "reason": "The booking test covers this concern."},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"{path}/clarifications/{question_id}/resolve",
            headers=owner,
            json={"answer": "Use the salon timezone."},
        ).status_code
        == 200
    )

    baseline = seal(path, owner, note="Scope agreed.")
    retry = client.post(
        f"{path}/baselines",
        headers=owner,
        json={
            "expected_baseline_version": 0,
            "expected_hash": baseline["hash"],
            "note": "Scope agreed.",
        },
    )
    assert retry.status_code == 200 and retry.json() == baseline
    with SessionLocal() as session:
        approval = session.scalars(select(Approval)).one()
        event = session.scalars(select(AuditEvent)).one()
        assert str(approval.approver_id) == str(event.actor_id) == actor
        assert str(event.baseline_id) == str(approval.baseline_id) == baseline["id"]
        assert approval.decision == "approved" and approval.comment == "Scope agreed."
        assert event.event_type == "baseline.sealed" and event.manifest_hash == baseline["hash"]
    for statement in ("UPDATE audit_events SET event_type='changed'", "DELETE FROM audit_events"):
        with (
            pytest.raises(IntegrityError, match="audit_events is append-only"),
            SessionLocal.begin() as session,
        ):
            session.execute(text(statement))


def test_second_seal_and_comparison_use_frozen_versions_and_are_project_scoped():
    _, owner = register()
    _, outsider = register()
    _, path = new_project(owner)
    _, other = new_project(outsider)
    first = create_requirement(path, owner, "The system shall reserve a slot.")
    removed = create_requirement(path, owner, "The system shall print a ticket.")
    create_requirement(path, owner, "The system shall list staff.")
    b1 = seal(path, owner)
    first_url = f"{path}/baselines/{b1['id']}"
    unchanged = client.get(f"{path}/baselines/candidate", headers=owner).json()
    assert unchanged["blocking_reasons"][0]["code"] == "scope_unchanged"

    revised = "The system shall hold the selected slot for five minutes."
    edited = client.patch(
        f"{path}/requirements/{first['id']}",
        headers=owner,
        json={
            "expected_version": 2,
            "text": revised,
            "priority": "critical",
            "rationale": "Avoid a race.",
        },
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["current_version"]["version_number"] == 3
    confirm_requirement(path, owner, first["id"], 3)
    with SessionLocal.begin() as session:
        session.get(Requirement, uuid.UUID(removed["id"])).current_status = "superseded"
    create_requirement(path, owner, "The system shall email a booking reference.")
    b2 = seal(path, owner, previous=1)
    second_url = f"{path}/baselines/{b2['id']}"
    assert client.get(first_url, headers=owner).json() == b1
    for url, sealed in ((first_url, b1), (second_url, b2)):
        verify = client.get(f"{url}/verify", headers=owner)
        assert verify.json()["status"] == "verified", verify.text
        assert verify.json()["computed_hash"] == sealed["hash"]
    result = client.get(f"{second_url}/diff", headers=owner, params={"against": b1["id"]})
    assert result.status_code == 200, result.text
    assert (result.json()["from_version"], result.json()["to_version"]) == (1, 2)
    rows = result.json()["differences"]
    assert [(row["key"], row["status"]) for row in rows] == [
        ("REQ-001", "changed"),
        ("REQ-002", "removed"),
        ("REQ-003", "unchanged"),
        ("REQ-004", "added"),
    ]
    assert rows[0] == {
        "key": "REQ-001",
        "status": "changed",
        "old_text": first["current_version"]["text"],
        "new_text": revised,
        "old_version": 2,
        "new_version": 4,
    }
    assert rows[1]["new_text"] is None and rows[3]["old_text"] is None
    assert client.get(f"{second_url}/verify", headers=outsider).status_code == 404
    assert client.get(f"{other}/baselines/{b2['id']}", headers=outsider).status_code == 404
    foreign_id = uuid.uuid4()
    assert (
        client.get(
            f"{second_url}/diff", headers=owner, params={"against": str(foreign_id)}
        ).status_code
        == 404
    )


@pytest.mark.parametrize(
    ("table", "statement", "reason"),
    [
        ("baselines", "UPDATE baselines SET hash = repeat('f', 64)", "SHA-256 digest"),
        (
            "baselines",
            'UPDATE baselines SET manifest = manifest || \'{"title":"tampered"}\'',
            "SHA-256 digest",
        ),
        ("baseline_requirements", "DELETE FROM baseline_requirements", "memberships"),
        (
            "requirement_versions",
            "UPDATE requirement_versions SET text = 'tampered'",
            "stored requirement versions",
        ),
    ],
)
def test_verification_detects_tampering(table, statement, reason):
    _, owner = register()
    _, path = new_project(owner)
    create_requirement(path, owner, "The system shall reserve a slot.")
    baseline = seal(path, owner)
    url = f"{path}/baselines/{baseline['id']}"
    assert client.get(f"{url}/verify", headers=owner).json()["valid"]
    # The isolated test database owner simulates changes made around the runtime guard.
    with SessionLocal.begin() as session:
        session.execute(text(f"ALTER TABLE {table} DISABLE TRIGGER trg_{table}_append_only"))
        session.execute(text(statement))
        session.execute(text(f"ALTER TABLE {table} ENABLE TRIGGER trg_{table}_append_only"))
    verified = client.get(f"{url}/verify", headers=owner).json()
    assert verified["status"] == "mismatch"
    assert not verified["valid"]
    assert any(reason in message for message in verified["reasons"])
    assert (
        client.get(f"{url}/diff", headers=owner, params={"against": baseline["id"]}).status_code
        == 409
    )
