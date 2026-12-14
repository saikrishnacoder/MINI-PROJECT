"""Project-scoped questions, links and resolution."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.users import ProjectMember
from app.schemas.clarifications import (
    ClarificationCreate,
    ClarificationLink,
    ClarificationResolve,
    ClarificationResponse,
    ClarificationStatus,
)
from app.services import clarifications as service

router = APIRouter(prefix="/projects/{project_id}/clarifications", tags=["clarifications"])
member_project = require_project_role(minimum_role="viewer")
editor_project = require_project_role(roles=("editor", "owner"))


@router.get("")
def list_clarifications(
    project_id: uuid.UUID,
    status: ClarificationStatus | None = None,
    requirement_id: uuid.UUID | None = None,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> list[ClarificationResponse]:
    try:
        questions = service.list_questions(session, project_id, status, requirement_id)
    except service.ClarificationNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return [ClarificationResponse.model_validate(question) for question in questions]


@router.post("", status_code=201)
def create_clarification(
    project_id: uuid.UUID,
    payload: ClarificationCreate,
    membership: ProjectMember = Depends(editor_project),
    session: Session = Depends(get_session),
) -> ClarificationResponse:
    try:
        question = service.create(session, project_id, membership.user_id, payload)
    except service.ClarificationNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return ClarificationResponse.model_validate(question)


@router.patch("/{q_id}")
def link_clarification(
    project_id: uuid.UUID,
    q_id: uuid.UUID,
    payload: ClarificationLink,
    _membership: ProjectMember = Depends(editor_project),
    session: Session = Depends(get_session),
) -> ClarificationResponse:
    try:
        question = service.link(session, project_id, q_id, payload.requirement_id)
    except service.ClarificationNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return ClarificationResponse.model_validate(question)


@router.post("/{q_id}/resolve")
def resolve_clarification(
    project_id: uuid.UUID,
    q_id: uuid.UUID,
    payload: ClarificationResolve,
    membership: ProjectMember = Depends(editor_project),
    session: Session = Depends(get_session),
) -> ClarificationResponse:
    try:
        question = service.resolve(session, project_id, q_id, membership.user_id, payload.answer)
    except service.ClarificationNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.ClarificationConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return ClarificationResponse.model_validate(question)
