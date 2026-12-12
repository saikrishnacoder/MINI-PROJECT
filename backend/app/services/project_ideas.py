"""Project-scoped review material for generating follow-on ideas."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.clarifications import Clarification
from app.services.requirements import list_current


def review_context(session: Session, project_id: uuid.UUID) -> dict[str, list[dict]]:
    current = [
        item
        for item in list_current(session, project_id)
        if item.requirement.current_status not in {"rejected", "superseded"}
        and item.version.validation_status != "rejected"
    ]
    current.sort(key=lambda item: item.version.validation_status != "confirmed")
    questions = session.scalars(
        select(Clarification)
        .where(Clarification.project_id == project_id, Clarification.status != "dismissed")
        .order_by(Clarification.created_at.desc(), Clarification.id)
        .limit(6)
    )
    return {
        "requirements": [
            {
                "ref": f"{requirement.key} v{version.version_number}",
                "status": version.validation_status,
                "text": version.text[:700],
            }
            for requirement, version in ((item.requirement, item.version) for item in current[:10])
        ],
        "questions": [
            {
                "ref": f"Clarification {question.id}",
                "status": question.status,
                "question": question.question[:400],
                "answer": (question.answer or "")[:400],
            }
            for question in questions
        ],
    }
