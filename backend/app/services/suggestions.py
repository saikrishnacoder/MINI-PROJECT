"""Promote or dismiss an intake suggestion.

This is the only path from model output into the requirements table: a person
posts an accept, the candidate text is copied into a new requirement version,
and the suggestion records who decided and which requirement it became.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai import AIExecution, AISuggestion
from app.models.users import User
from app.schemas.ai import RequirementCandidate
from app.services import clarifications
from app.services import requirements as requirements_service
from app.services.requirements import CurrentRequirement

#: Only extraction suggestions can be promoted here; other tasks have their own flow.
INTAKE_TARGET = "extract_requirements"


class SuggestionNotFound(LookupError):
    """No such suggestion in this project."""


class SuggestionConflict(RuntimeError):
    """The suggestion was already accepted or rejected."""


class InvalidSuggestion(ValueError):
    """The stored payload is not a usable requirement candidate."""


def _load_locked(session: Session, project_id: uuid.UUID, suggestion_id: uuid.UUID) -> AISuggestion:
    """Read the suggestion and hold its row until the transaction ends."""
    requirements_service.lock_project(session, project_id)
    suggestion = session.execute(
        select(AISuggestion)
        .where(
            AISuggestion.id == suggestion_id,
            AISuggestion.project_id == project_id,
            AISuggestion.target_table == INTAKE_TARGET,
        )
        .with_for_update()
    ).scalar_one_or_none()
    if suggestion is None:
        raise SuggestionNotFound("Suggestion not found")
    return suggestion


def _candidate(session: Session, suggestion: AISuggestion) -> RequirementCandidate:
    execution = session.get(AIExecution, suggestion.execution_id)
    if not execution or not (execution.input_refs or {}).get("source_verified"):
        raise InvalidSuggestion("This suggestion predates source verification. Extract it again.")
    try:
        return RequirementCandidate.model_validate(suggestion.payload)
    except ValueError as exc:
        raise InvalidSuggestion("Suggestion payload is not a requirement candidate") from exc


def _rationale(candidate: RequirementCandidate, rationale: str | None) -> str | None:
    parts: list[str] = []
    if candidate.source_quote:
        parts.append(f"Source quote: {candidate.source_quote}")
    if rationale:
        parts.append(f"Adoption rationale: {rationale}")
    return "\n".join(parts) or None


def accept_suggestion(
    session: Session,
    *,
    project_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    actor: User,
    text: str | None = None,
    rationale: str | None = None,
) -> tuple[CurrentRequirement, AISuggestion]:
    """Create a requirement from the candidate and mark the suggestion accepted."""
    suggestion = _load_locked(session, project_id, suggestion_id)
    if suggestion.status != "pending":
        raise SuggestionConflict(f"Suggestion is already {suggestion.status}")

    candidate = _candidate(session, suggestion)
    if candidate.provenance == "open_question":
        raise InvalidSuggestion("Record an answer to this question in Intake.")
    if candidate.provenance == "recommendation" and not rationale:
        raise InvalidSuggestion("Explain why you are adopting this recommendation.")
    final_text = (text or candidate.text).strip()
    if not final_text:
        raise InvalidSuggestion("Requirement text cannot be empty")

    created = requirements_service.create_requirement(
        session,
        project_id=project_id,
        actor=actor,
        text=final_text,
        type=candidate.type,
        priority=candidate.priority,
        provenance="human" if final_text != candidate.text.strip() else candidate.provenance,
        rationale=_rationale(candidate, rationale),
        source=f"ai_suggestion:{suggestion.id}",
    )

    suggestion.status = "accepted"
    suggestion.target_id = created.requirement.id
    suggestion.reviewed_by_id = actor.id
    suggestion.reviewed_at = datetime.now(UTC)
    session.flush()
    return created, suggestion


def resolve_question(
    session: Session, project_id: uuid.UUID, suggestion_id: uuid.UUID, actor: User, answer: str
) -> AISuggestion:
    """Record the human answer without adding a question to the requirements register."""
    suggestion = _load_locked(session, project_id, suggestion_id)
    if suggestion.status != "pending":
        raise SuggestionConflict(f"Suggestion is already {suggestion.status}")
    if suggestion.payload.get("provenance") != "open_question":
        raise InvalidSuggestion("Only open questions can be resolved.")
    try:
        clarifications.resolve(session, project_id, suggestion.id, actor.id, answer)
    except clarifications.ClarificationNotFound as exc:
        raise InvalidSuggestion("The stored question has no text to resolve.") from exc
    except clarifications.ClarificationConflict as exc:
        raise SuggestionConflict(str(exc)) from exc
    return suggestion


def reject_suggestion(
    session: Session,
    *,
    project_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    actor: User,
) -> AISuggestion:
    """Mark the suggestion rejected; nothing is created."""
    suggestion = _load_locked(session, project_id, suggestion_id)
    if suggestion.status != "pending":
        raise SuggestionConflict(f"Suggestion is already {suggestion.status}")

    suggestion.status = "rejected"
    suggestion.reviewed_by_id = actor.id
    suggestion.reviewed_at = datetime.now(UTC)
    if suggestion.payload.get("provenance") == "open_question":
        clarifications.dismiss_intake_question(session, suggestion)
    session.flush()
    return suggestion
