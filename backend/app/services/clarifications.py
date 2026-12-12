"""Track open questions and synchronize Intake decisions with their source."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai import AISuggestion
from app.models.clarifications import Clarification
from app.models.requirements import Requirement
from app.schemas.clarifications import ClarificationCreate, ClarificationStatus
from app.services.requirements import lock_project


class ClarificationNotFound(LookupError):
    pass


class ClarificationConflict(RuntimeError):
    pass


def _verify_requirement(session: Session, project_id: uuid.UUID, requirement_id: uuid.UUID | None):
    if (
        requirement_id is not None
        and session.scalar(
            select(Requirement.id).where(
                Requirement.project_id == project_id, Requirement.id == requirement_id
            )
        )
        is None
    ):
        raise ClarificationNotFound("Requirement not found")


def _load(session: Session, project_id: uuid.UUID, question_id: uuid.UUID) -> Clarification:
    question = session.scalar(
        select(Clarification).where(
            Clarification.project_id == project_id, Clarification.id == question_id
        )
    )
    if question is None:
        raise ClarificationNotFound("Clarification not found")
    return question


def list_questions(
    session: Session,
    project_id: uuid.UUID,
    status: ClarificationStatus | None = None,
    requirement_id: uuid.UUID | None = None,
) -> list[Clarification]:
    _verify_requirement(session, project_id, requirement_id)
    query = select(Clarification).where(Clarification.project_id == project_id)
    if requirement_id is not None:
        query = query.where(Clarification.requirement_id == requirement_id)
    if status is not None:
        query = query.where(Clarification.status == status)
    else:
        query = query.where(Clarification.status != "dismissed")
    return list(session.scalars(query.order_by(Clarification.created_at.desc(), Clarification.id)))


def create(
    session: Session, project_id: uuid.UUID, actor_id: uuid.UUID, payload: ClarificationCreate
) -> Clarification:
    lock_project(session, project_id)
    _verify_requirement(session, project_id, payload.requirement_id)
    question = Clarification(project_id=project_id, created_by_id=actor_id, **payload.model_dump())
    session.add(question)
    session.flush()
    return question


def register_intake_question(session: Session, suggestion: AISuggestion) -> None:
    session.add(
        Clarification(
            id=suggestion.id,
            project_id=suggestion.project_id,
            source_suggestion_id=suggestion.id,
            question=suggestion.payload["text"],
            blocking=True,
            blocking_context=suggestion.payload.get("blocks"),
        )
    )


def link(
    session: Session,
    project_id: uuid.UUID,
    question_id: uuid.UUID,
    requirement_id: uuid.UUID | None,
) -> Clarification:
    lock_project(session, project_id)
    question = _load(session, project_id, question_id)
    _verify_requirement(session, project_id, requirement_id)
    question.requirement_id = requirement_id
    session.flush()
    return question


def resolve(
    session: Session,
    project_id: uuid.UUID,
    question_id: uuid.UUID,
    actor_id: uuid.UUID,
    answer: str,
) -> Clarification:
    lock_project(session, project_id)
    question = _load(session, project_id, question_id)
    if question.status != "open":
        raise ClarificationConflict(f"Clarification is already {question.status}")
    question.status = "resolved"
    question.answer = answer
    question.resolved_by_id = actor_id
    question.resolved_at = datetime.now(UTC)
    if question.source_suggestion_id:
        suggestion = session.get(AISuggestion, question.source_suggestion_id)
        suggestion.status = "accepted"
        suggestion.clarification_answer = answer
        suggestion.reviewed_by_id = actor_id
        suggestion.reviewed_at = question.resolved_at
    session.flush()
    return question


def dismiss_intake_question(session: Session, suggestion: AISuggestion) -> None:
    # The Intake caller already holds the project lock.
    question = session.get(Clarification, suggestion.id)
    if question is not None:
        question.status = "dismissed"
