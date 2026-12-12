"""Clarification scope, hybrid Intake workflow, and baseline readiness."""

import uuid

from test_baselines import SALON_BRIEF, client, register

from app.db import SessionLocal
from app.models.users import ProjectMember


def new_project(headers: dict[str, str]) -> tuple[str, str]:
    response = client.post("/api/v1/projects", headers=headers, json={"title": "Salon"})
    assert response.status_code == 201, response.text
    project_id = response.json()["id"]
    return project_id, f"/api/v1/projects/{project_id}"


def new_requirement(path: str, headers: dict[str, str]) -> dict:
    response = client.post(
        f"{path}/requirements",
        headers=headers,
        json={
            "text": "The system shall reserve the selected slot.",
            "type": "functional",
            "acceptance_criterion": "A selected slot receives a booking reference.",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_manual_clarification_scope_roles_and_baseline() -> None:
    _, owner = register()
    viewer_id, viewer = register()
    _, outsider = register()
    project_id, path = new_project(owner)
    _, other_path = new_project(outsider)
    other_requirement = new_requirement(other_path, outsider)
    with SessionLocal.begin() as session:
        session.add(
            ProjectMember(
                project_id=uuid.UUID(project_id), user_id=uuid.UUID(viewer_id), role="viewer"
            )
        )

    requirement = new_requirement(path, owner)
    requirement_id = requirement["id"]
    review = client.post(
        f"{path}/requirements/{requirement_id}/versions/1/review",
        headers=owner,
        json={"decision": "confirmed"},
    )
    assert review.status_code == 200, review.text
    listed_requirement = client.get(f"{path}/requirements", headers=owner).json()[0]
    assert listed_requirement["rule_quality_score"] == 100

    questions = f"{path}/clarifications"
    payload = {"question": "Which timezone determines dates?", "requirement_id": requirement_id}
    response = client.post(questions, headers=owner, json=payload)
    assert response.status_code == 201, response.text
    question = response.json()
    assert question["status"] == "open" and question["blocking"]
    question_path = f"{questions}/{question['id']}"
    answer = {"answer": "Use the salon's timezone."}
    assert client.get(questions, headers=outsider).status_code == 404
    assert client.get(questions, headers=viewer).json() == [question]
    assert client.post(questions, headers=viewer, json=payload).status_code == 403
    assert client.patch(question_path, headers=viewer, json=payload).status_code == 403
    assert client.post(f"{question_path}/resolve", headers=viewer, json=answer).status_code == 403
    assert client.post(f"{question_path}/resolve", headers=outsider, json=answer).status_code == 404
    other_question_path = f"{other_path}/clarifications/{question['id']}"
    assert (
        client.post(f"{other_question_path}/resolve", headers=outsider, json=answer).status_code
        == 404
    )
    foreign_link = {"requirement_id": other_requirement["id"]}
    assert client.post(questions, headers=owner, json=payload | foreign_link).status_code == 404
    assert client.patch(question_path, headers=owner, json=foreign_link).status_code == 404
    assert client.get(questions, headers=owner, params=foreign_link).status_code == 404
    assert client.get(
        questions, headers=owner, params={"requirement_id": requirement_id}
    ).json() == [question]
    optional = client.post(
        questions, headers=owner, json={"question": "Do we need pictures?", "blocking": False}
    )
    assert optional.status_code == 201

    candidate_path = f"{path}/baselines/candidate"
    blocked = client.get(candidate_path, headers=owner).json()
    assert blocked["hash"] is None
    assert blocked["blockers"] == ["Resolve the blocking clarification: " + payload["question"]]
    response = client.post(f"{question_path}/resolve", headers=owner, json=answer)
    assert response.status_code == 200, response.text
    resolved = response.json()
    assert resolved["status"] == "resolved" and resolved["answer"] == answer["answer"]
    assert resolved["resolved_at"] and resolved["resolved_by_id"] == question["created_by_id"]
    assert client.post(f"{question_path}/resolve", headers=owner, json=answer).status_code == 409
    assert client.get(questions, headers=viewer, params={"status": "resolved"}).json() == [resolved]
    ready = client.get(candidate_path, headers=owner).json()
    assert ready["hash"] and ready["blockers"] == []
    assert ready["manifest"]["clarifications"] == [
        {
            "clarification_id": question["id"],
            "requirement_id": requirement_id,
            "question": payload["question"],
            "answer": answer["answer"],
        }
    ]


def test_intake_question_can_be_linked_and_resolved_from_clarifications() -> None:
    _, owner = register()
    _, path = new_project(owner)
    requirement_id = new_requirement(path, owner)["id"]
    run = client.post(f"{path}/intake", headers=owner, json={"text": SALON_BRIEF})
    assert run.status_code == 201, run.text
    intake_question = next(
        suggestion
        for suggestion in run.json()["suggestions"]
        if suggestion["payload"]["provenance"] == "open_question"
    )
    questions = f"{path}/clarifications"
    pending = client.get(questions, headers=owner, params={"status": "open"}).json()
    assert len(pending) == 1
    question = pending[0]
    assert question["id"] == question["source_suggestion_id"] == intake_question["id"]
    assert question["blocking_context"] == intake_question["payload"]["blocks"]
    assert question["requirement_id"] is None
    question_path = f"{questions}/{question['id']}"
    link = {"requirement_id": requirement_id}
    linked = client.patch(question_path, headers=owner, json=link)
    assert linked.status_code == 200, linked.text
    assert client.get(questions, headers=owner, params=link).json() == [linked.json()]
    answer = {"answer": "Collect a fixed deposit."}
    resolved = client.post(f"{question_path}/resolve", headers=owner, json=answer)
    assert resolved.status_code == 200, resolved.text
    suggestions = client.get(f"{path}/suggestions", headers=owner).json()
    intake_row = next(item for item in suggestions if item["id"] == question["id"])
    assert intake_row["status"] == "accepted"
    assert intake_row["clarification_answer"] == answer["answer"]
    retry = client.post(f"{path}/suggestions/{question['id']}/resolve", headers=owner, json=answer)
    assert retry.status_code == 409
