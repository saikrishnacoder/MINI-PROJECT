"""Project-scoped endpoints for the AI harness.

Running a task is an editor action because it appends suggestions; reading the
execution log is open to viewers. Neither endpoint promotes anything.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.client import AIProviderError
from app.ai.intake import UnsupportedCandidate
from app.ai.runner import AIDisabled, AIOutputRejected, AIResponseError, PromptTooLarge, run_task
from app.api.ai_errors import provider_http_error
from app.api.deps import REQUEST_TRANSACTION, limited_project_action, require_project_role
from app.models.ai import AIExecution, AISuggestion
from app.models.users import Project
from app.schemas.ai import (
    TASK_SCHEMAS,
    ExecutionResponse,
    ProjectIdeaOutput,
    ProjectIdeaRun,
    RunTaskRequest,
    RunTaskResponse,
    SuggestionResponse,
)
from app.schemas.intake import IntakeRequest
from app.services.project_ideas import review_context

router = APIRouter(prefix="/projects/{project_id}/ai", tags=["ai"])

viewer_project = require_project_role(minimum_role="viewer")
editor_project = require_project_role(minimum_role="editor")
ai_editor = limited_project_action(editor_project, "project_ai")
IDEA_TASK = "project_ideas"


def _project(session: Session, project_id: uuid.UUID) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.post("/run", response_model=RunTaskResponse)
def run_ai_task(
    project_id: uuid.UUID,
    payload: RunTaskRequest,
    membership: object = Depends(ai_editor),
    session: Session = REQUEST_TRANSACTION,
) -> RunTaskResponse:
    """Run a registered AI task and store its execution and pending suggestions."""
    schema = TASK_SCHEMAS.get(payload.task)
    if schema is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown AI task '{payload.task}'.",
        )

    project = _project(session, project_id)
    context = payload.context
    run_options = {}
    if payload.task == "extract_requirements":
        try:
            context = IntakeRequest.model_validate(context).model_dump()
        except ValidationError as exc:
            raise HTTPException(
                status_code=422, detail="Extraction requires only intake text."
            ) from exc
    if payload.task == IDEA_TASK:
        context = review_context(session, project_id)
        references = {item["ref"] for items in context.values() for item in items}
        if not references:
            raise HTTPException(
                status_code=409,
                detail="Add a project requirement or clarification before generating ideas.",
            )

        def verify_idea_basis(output: ProjectIdeaOutput) -> None:
            if any(item.basis not in references for item in output.items):
                raise UnsupportedCandidate("An idea must cite a reference from the review context.")

        run_options = {
            "post_check": verify_idea_basis,
            "store_suggestions": False,
            "input_metadata": {"review_references": sorted(references)},
        }
    try:
        result = run_task(payload.task, project, context, schema, session=session, **run_options)
    except AIOutputRejected as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AIDisabled as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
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
    return RunTaskResponse(
        execution=ExecutionResponse.model_validate(execution),
        output=result.output.model_dump(mode="json"),
        suggestions=[SuggestionResponse.model_validate(item) for item in suggestions],
    )


@router.get("/ideas", response_model=ProjectIdeaRun | None)
def latest_project_ideas(
    project_id: uuid.UUID,
    membership: object = Depends(viewer_project),
    session: Session = REQUEST_TRANSACTION,
) -> ProjectIdeaRun | None:
    """Read the most recent idea generation for this project."""
    execution = session.scalar(
        select(AIExecution)
        .where(AIExecution.project_id == project_id, AIExecution.task == IDEA_TASK)
        .order_by(AIExecution.created_at.desc(), AIExecution.id.desc())
        .limit(1)
    )
    if execution is None:
        return None
    return ProjectIdeaRun(
        execution=ExecutionResponse.model_validate(execution),
        output=ProjectIdeaOutput.model_validate(execution.output),
    )


@router.get("/executions", response_model=list[ExecutionResponse])
def list_executions(
    project_id: uuid.UUID,
    membership: object = Depends(viewer_project),
    session: Session = REQUEST_TRANSACTION,
) -> list[ExecutionResponse]:
    """List the project's provider calls, newest first, capped at 100."""
    executions = (
        session.execute(
            select(AIExecution)
            .where(AIExecution.project_id == project_id)
            .order_by(AIExecution.created_at.desc(), AIExecution.id.desc())
            .limit(100)
        )
        .scalars()
        .all()
    )
    return [ExecutionResponse.model_validate(item) for item in executions]
