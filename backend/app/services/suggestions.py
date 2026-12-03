"""Promote or dismiss an intake suggestion.

This is the only path from model output into the requirements table: a person
posts an accept, the candidate text is copied into a new requirement version,
and the suggestion records who decided and which requirement it became.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai import AISuggestion
from app.models.users import User
from app.schemas.ai import RequirementCandidate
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


def _candidate(suggestion: AISuggestion) -> RequirementCandidate:
    try:
        return RequirementCandidate.model_validate(suggestion.payload)
    except ValueError as exc:
        raise InvalidSuggestion("Suggestion payload is not a requirement candidate") from exc


def _rationale(candidate: RequirementCandidate) -> str | None:
    parts: list[str] = []
    if candidate.source_quote:
        parts.append(f"Source quote: {candidate.source_quote}")
    if candidate.blocks:
        parts.append(f"Blocks: {candidate.blocks}")
    return "\n".join(parts) or None


def accept_suggestion(
    session: Session,
    *,
    project_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    actor: User,
    role: str,
    text: str | None = None,
) -> tuple[CurrentRequirement, AISuggestion]:
    """Create a requirement from the candidate and mark the suggestion accepted."""
    suggestion = _load_locked(session, project_id, suggestion_id)
    if suggestion.status != "pending":
        raise SuggestionConflict(f"Suggestion is already {suggestion.status}")

    candidate = _candidate(suggestion)
    final_text = (text or candidate.text).strip()
    if not final_text:
        raise InvalidSuggestion("Requirement text cannot be empty")

    created = requirements_service.create_requirement(
        session,
        project_id=project_id,
        actor=actor,
        role=role,
        text=final_text,
        type=candidate.type,
        priority=candidate.priority,
        provenance=candidate.provenance,
        rationale=_rationale(candidate),
        source=f"ai_suggestion:{suggestion.id}",
    )

    suggestion.status = "accepted"
    suggestion.target_id = created.requirement.id
    suggestion.reviewed_by_id = actor.id
    suggestion.reviewed_at = datetime.now(UTC)
    session.flush()
    return created, suggestion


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
    session.flush()
    return suggestion
