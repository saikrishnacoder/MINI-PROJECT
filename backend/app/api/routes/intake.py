"""Intake extraction and the human review of its suggestions.

POST /intake runs the extract_requirements task and stores pending suggestions;
nothing here writes to the requirements tables. A person then accepts or rejects
each suggestion, and only the accept path calls the requirements service.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.client import AIProviderError
from app.ai.runner import (
    AIDisabled,
    AIOutputRejected,
    AIResponseError,
    PromptTooLarge,
    run_task,
)
from app.api.ai_errors import provider_http_error
from app.api.deps import REQUEST_TRANSACTION, get_current_user, require_project_role
from app.api.routes.requirements import requirement_response
from app.models.ai import AIExecution, AISuggestion
from app.models.users import Project, ProjectMember, User
from app.schemas.ai import (
    TASK_SCHEMAS,
    ExecutionResponse,
    SuggestionResponse,
)
from app.schemas.intake import (
    AcceptSuggestionRequest,
    AcceptSuggestionResponse,
    IntakeRequest,
    IntakeResponse,
    ResolveQuestionRequest,
)
from app.services import suggestions as suggestion_service

router = APIRouter(prefix="/projects/{project_id}", tags=["intake"])

viewer_project = require_project_role(minimum_role="viewer")
editor_project = require_project_role(roles=("editor", "owner"))

INTAKE_TASK = "extract_requirements"
STATUSES = ("pending", "accepted", "rejected")


def _project(session: Session, project_id: uuid.UUID) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.post(
    "/intake",
    response_model=IntakeResponse,
    status_code=status.HTTP_201_CREATED,
)
def run_intake(
    project_id: uuid.UUID,
    payload: IntakeRequest,
    membership: ProjectMember = Depends(editor_project),
    session: Session = REQUEST_TRANSACTION,
) -> IntakeResponse:
    """Extract candidates from free text and store them as pending suggestions."""
    project = _project(session, project_id)
    schema = TASK_SCHEMAS[INTAKE_TASK]

    try:
        result = run_task(
            INTAKE_TASK,
            project,
            {"text": payload.text},
            schema,
            session=session,
        )
    except AIDisabled as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except AIOutputRejected as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    except PromptTooLarge as exc:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail=str(exc)
        ) from exc
    except AIProviderError as exc:
        raise provider_http_error(exc) from None
    except AIResponseError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    suggestions = (
        session.execute(
            select(AISuggestion)
            .where(AISuggestion.id.in_(result.suggestion_ids))
            .order_by(AISuggestion.created_at)
        )
        .scalars()
        .all()
    )
    execution = session.get(AIExecution, result.execution_id)
    return IntakeResponse(
        execution=ExecutionResponse.model_validate(execution),
        output=result.output.model_dump(mode="json"),
        suggestions=[SuggestionResponse.model_validate(item) for item in suggestions],
    )


@router.get("/suggestions", response_model=list[SuggestionResponse])
def list_suggestions(
    project_id: uuid.UUID,
    suggestion_status: str | None = Query(default=None, alias="status"),
    membership: ProjectMember = Depends(viewer_project),
    session: Session = REQUEST_TRANSACTION,
) -> list[SuggestionResponse]:
    """List intake suggestions, newest first, optionally filtered by status."""
    if suggestion_status is not None and suggestion_status not in STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown suggestion status '{suggestion_status}'.",
        )
    query = select(AISuggestion).where(
        AISuggestion.project_id == project_id,
        AISuggestion.target_table == INTAKE_TASK,
    )
    if suggestion_status is not None:
        query = query.where(AISuggestion.status == suggestion_status)
    suggestions = (
        session.execute(query.order_by(AISuggestion.created_at.desc()).limit(200)).scalars().all()
    )
    return [SuggestionResponse.model_validate(item) for item in suggestions]


@router.post(
    "/suggestions/{suggestion_id}/accept",
    response_model=AcceptSuggestionResponse,
    status_code=status.HTTP_201_CREATED,
)
def accept_suggestion(
    project_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    payload: AcceptSuggestionRequest | None = None,
    _membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> AcceptSuggestionResponse:
    """Create the requirement from the candidate, optionally with edited text."""
    try:
        created, suggestion = suggestion_service.accept_suggestion(
            session,
            project_id=project_id,
            suggestion_id=suggestion_id,
            actor=current_user,
            text=payload.text if payload else None,
            rationale=payload.rationale if payload else None,
        )
    except suggestion_service.SuggestionNotFound as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except suggestion_service.SuggestionConflict as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except suggestion_service.InvalidSuggestion as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc

    return AcceptSuggestionResponse(
        requirement=requirement_response(created),
        suggestion=SuggestionResponse.model_validate(suggestion),
    )


@router.post("/suggestions/{suggestion_id}/resolve", response_model=SuggestionResponse)
def resolve_question(
    project_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    payload: ResolveQuestionRequest,
    _membership: ProjectMember = Depends(editor_project),
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> SuggestionResponse:
    try:
        suggestion = suggestion_service.resolve_question(
            session, project_id, suggestion_id, current_user, payload.answer
        )
    except suggestion_service.SuggestionNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except suggestion_service.SuggestionConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except suggestion_service.InvalidSuggestion as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return SuggestionResponse.model_validate(suggestion)


@router.post(
    "/suggestions/{suggestion_id}/reject",
    response_model=SuggestionResponse,
)
def reject_suggestion(
    project_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    membership: ProjectMember = Depends(editor_project),
    session: Session = REQUEST_TRANSACTION,
) -> SuggestionResponse:
    """Dismiss a suggestion; no requirement is created."""
    try:
        suggestion = suggestion_service.reject_suggestion(
            session,
            project_id=project_id,
            suggestion_id=suggestion_id,
            actor=current_user,
        )
    except suggestion_service.SuggestionNotFound as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except suggestion_service.SuggestionConflict as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return SuggestionResponse.model_validate(suggestion)
