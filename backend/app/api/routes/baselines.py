"""Project-scoped baseline preview, approval and history."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.baselines import Baseline
from app.models.users import ProjectMember
from app.schemas.baselines import (
    BaselineCandidate,
    BaselineComparison,
    BaselineResponse,
    BaselineVerification,
    ReturnBaselineRequest,
    SealBaselineRequest,
)
from app.services import baselines as service

router = APIRouter(prefix="/projects/{project_id}/baselines", tags=["baselines"])
member_project = require_project_role(minimum_role="viewer")
approver_project = require_project_role(minimum_role="approver")


def _baseline_response(baseline: Baseline) -> BaselineResponse:
    try:
        return BaselineResponse.model_validate(baseline)
    except ValidationError:
        # The verify endpoint can report damage even if the manifest cannot be displayed.
        return BaselineResponse(
            id=baseline.id,
            version=baseline.version,
            hash=baseline.hash,
            manifest=None,
            sealed_by_id=baseline.sealed_by_id,
            created_at=baseline.created_at,
        )


@router.get("")
def list_baselines(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> list[BaselineResponse]:
    return [
        _baseline_response(baseline) for baseline in service.list_baselines(session, project_id)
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
        baseline = service.approve_baseline(
            session,
            project_id,
            membership.user_id,
            payload.note,
            expected_hash=payload.expected_hash,
            expected_baseline_version=payload.expected_baseline_version,
        )
    except service.BaselineConflict as exc:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "Baseline approval refused.",
                "reasons": [
                    reason.model_dump(mode="json", exclude_none=True) for reason in exc.reasons
                ],
            },
        ) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    return _baseline_response(baseline)


@router.post("/candidate/return", status_code=204)
def return_candidate(
    project_id: uuid.UUID,
    payload: ReturnBaselineRequest,
    membership: ProjectMember = Depends(approver_project),
    session: Session = Depends(get_session),
) -> None:
    try:
        service.return_baseline(
            session,
            project_id,
            membership.user_id,
            payload.expected_hash,
            payload.expected_baseline_version,
            payload.note,
        )
    except service.BaselineConflict as exc:
        raise HTTPException(409, str(exc)) from exc


@router.get("/{baseline_id}")
def get_baseline(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> BaselineResponse:
    try:
        return _baseline_response(service.get_baseline(session, project_id, baseline_id))
    except service.BaselineNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{baseline_id}/verify")
def verify_baseline(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> BaselineVerification:
    try:
        return service.verify_baseline(session, project_id, baseline_id)
    except service.BaselineNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{baseline_id}/diff")
def diff_baselines(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    against: uuid.UUID,
    _membership: ProjectMember = Depends(member_project),
    session: Session = Depends(get_session),
) -> BaselineComparison:
    try:
        return service.diff_baselines(session, project_id, against, baseline_id)
    except service.BaselineNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.BaselineIntegrityError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
