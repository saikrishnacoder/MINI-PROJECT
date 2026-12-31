"""A real PostgreSQL contract from intake through release."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import UUID

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from test_baselines import client, register, seal_salon_intake
from test_changes import _analyze, _propose, create_model
from test_releases import approve_tasks

from app.db import SessionLocal
from app.models.baselines import BaselineRequirement
from app.models.changes import ChangeDecision
from app.models.users import ProjectMember
from app.services import changes


def checked(response, expected=200):
    assert response.status_code == expected, response.text
    return response.json()


def race(path, requests):
    barrier = Barrier(len(requests))

    def submit(request):
        headers, body = request
        barrier.wait(timeout=5)
        return client.post(path, headers=headers, json=body)

    with ThreadPoolExecutor(max_workers=len(requests)) as executor:
        return list(executor.map(submit, requests))


def test_intake_to_release_preserves_history_under_retries_and_rollback(monkeypatch):
    path, owner, editor, _, b1 = seal_salon_intake()
    approver_id, approver = register()
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=UUID(path.rsplit("/", 1)[-1]),
                user_id=UUID(approver_id),
                role="approver",
            )
        )
    model = create_model(path, owner, b1)
    change = _propose(path, editor, b1, model, include_edit=True)
    change_url = f"{path}/changes/{change['id']}"
    impact = _analyze(change_url, editor)
    payload = {"expected_hash": impact["hash"]}
    review = {**payload, "decision": "approved", "note": "Approved for the next release."}
    apply_url = f"{change_url}/apply"
    review_url = f"{change_url}/review"
    requirements = f"{path}/requirements"

    checked(client.post(apply_url, headers=owner, json=payload), 409)
    checked(client.post(review_url, headers=editor, json=review), 403)
    checked(client.post(review_url, headers=owner, json={**review, "expected_hash": "0" * 64}), 409)
    assert checked(client.get(f"{path}/baselines", headers=owner)) == [b1]

    results = race(review_url, [(owner, review), (approver, review)])
    assert sorted(r.status_code for r in results) == [200, 409]
    winner = owner if results[0].status_code == 200 else approver
    authorized = next(r.json() for r in results if r.status_code == 200)
    assert checked(client.post(review_url, headers=winner, json=review)) == authorized
    checked(
        client.post(review_url, headers=winner, json={**review, "note": "Replace the note."}), 409
    )
    with SessionLocal() as session:
        assert (
            session.scalar(
                select(func.count()).where(ChangeDecision.impact_run_id == UUID(impact["id"]))
            )
            == 1
        )

    # Exercise the request transaction after the service has already flushed B2.
    original_apply = changes.apply_change
    before_apply = checked(client.get(requirements, headers=owner))

    def fail_after_flush(*args, **kwargs):
        applied = original_apply(*args, **kwargs)
        assert applied.result_baseline_id is not None
        raise HTTPException(409, "Synthetic failure after flush")

    with monkeypatch.context() as scoped:
        scoped.setattr(changes, "apply_change", fail_after_flush)
        error = checked(client.post(apply_url, headers=owner, json=payload), 409)
        assert error == {"detail": "Synthetic failure after flush"}

    assert checked(client.get(requirements, headers=owner)) == before_apply
    assert checked(client.get(f"{path}/baselines", headers=owner)) == [b1]
    assert checked(client.get(change_url, headers=owner)) == authorized

    left, right = race(apply_url, [(owner, payload), (approver, payload)])
    applied = checked(left)
    assert checked(right) == applied
    original, b2 = checked(client.get(f"{path}/baselines", headers=owner))
    assert original == b1
    assert b2["id"] == applied["result_baseline_id"]
    assert b2["version"] == 2
    assert len(b2["manifest"]["requirements"]) == len(b1["manifest"]["requirements"]) + 1

    work = f"{path}/work-plan"
    current = checked(client.get(work, headers=owner))["latest_source"]
    plan = checked(client.post(work, headers=owner, json=current), 201)["selected"]
    sign_off = {"expected_plan_id": plan["id"], "summary": "Verified the revised booking scope."}
    release_url = f"{path}/releases"
    invalid = client.post(
        release_url, headers=owner, json={**sign_off, "summary": "Evidence\0private text"}
    )
    details = checked(invalid, 422)["detail"]
    assert details[0]["loc"] == ["body", "summary"]
    assert set(details[0]) == {"loc", "msg", "type"}
    assert "private text" not in invalid.text
    checked(client.post(release_url, headers=owner, json=sign_off), 409)
    assert checked(client.get(release_url, headers=owner)) == []
    approve_tasks(work, owner, plan)
    signed = race(release_url, [(owner, sign_off), (approver, sign_off)])
    assert sorted(r.status_code for r in signed) == [201, 409]
    signer = owner if signed[0].status_code == 201 else approver
    record = next(r.json() for r in signed if r.status_code == 201)
    assert checked(client.post(release_url, headers=signer, json=sign_off), 201) == record
    assert len(checked(client.get(release_url, headers=owner))) == 1
    assert record["snapshot"]["baseline_hash"] == b2["hash"]
    assert all(row["verified_task_ids"] for row in record["snapshot"]["requirements"])

    for sealed in (b1, b2):
        endpoint = f"{path}/baselines/{sealed['id']}"
        assert checked(client.get(endpoint, headers=owner)) == sealed
        assert checked(client.get(f"{endpoint}/verify", headers=owner))["valid"]
        with SessionLocal() as session:
            stored = set(
                session.scalars(
                    select(BaselineRequirement.requirement_version_id).where(
                        BaselineRequirement.baseline_id == UUID(sealed["id"])
                    )
                )
            )
        assert stored == {UUID(row["version_id"]) for row in sealed["manifest"]["requirements"]}
    history = checked(client.get(f"{change_url}/impact-runs", headers=owner))
    assert len(history) == 1 and history[0]["snapshot"] == impact["snapshot"]
    assert checked(client.get(f"{release_url}/{record['id']}", headers=editor)) == record

    # The database rejects an orphan decision even outside the HTTP service.
    with pytest.raises(IntegrityError) as invalid, SessionLocal.begin() as session:
        session.add(
            ChangeDecision(
                impact_run_id=UUID(int=0),
                reviewer_id=UUID(approver_id),
                role="approver",
                decision="approved",
            )
        )
    assert invalid.value.orig.sqlstate == "23503"
