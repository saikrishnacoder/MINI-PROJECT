"""Project-scoped baseline preview, approval and history."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.users import ProjectMember
from app.schemas.baselines import BaselineCandidate, BaselineResponse, SealBaselineRequest
from app.services import baselines as service

router = APIRouter(prefix="/projects/{project_id}/baselines", tags=["baselines"])
member_project = require_project_role(minimum_role="viewer")
approver_project = require_project_role(minimum_role="approver")


@router.get("")
def list_baselines(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> list[BaselineResponse]:
    return [
        BaselineResponse.model_validate(baseline)
        for baseline in service.list_baselines(session, project_id)
    ]


@router.get("/candidate")
def preview_baseline(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> BaselineCandidate:
    return service.preview_baseline(session, project_id)


@router.post("")
def seal_baseline(
    project_id: uuid.UUID,
    payload: SealBaselineRequest,
    membership: ProjectMember = Depends(approver_project),
    session: Session = Depends(get_session),
) -> BaselineResponse:
    try:
        baseline = service.seal_baseline(
            session, project_id, membership.user_id, payload.expected_hash
        )
    except service.BaselineConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    return BaselineResponse.model_validate(baseline)
