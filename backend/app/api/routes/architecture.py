"""Membership-scoped architecture revisions, diagrams and coverage."""

import uuid
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.api.deps import require_project_role
from app.db import get_session
from app.models.architecture import ArchitectureRevision
from app.models.users import ProjectMember
from app.models.workflow_records import ArchitectureTestResult
from app.schemas.architecture import (
    ArchitectureModel,
    CoverageResponse,
    DiagramView,
    RevisionResponse,
    RevisionSummary,
    SaveArchitectureRevision,
)
from app.services import architecture as service
from app.services import trial_design

router = APIRouter(prefix="/projects/{project_id}/architecture/revisions", tags=["architecture"])
member = require_project_role(minimum_role="viewer")
developer = require_project_role(roles=("developer",))


@router.get("")
def list_revisions(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> list[RevisionSummary]:
    try:
        return [
            RevisionSummary.model_validate(revision)
            for revision in service.list_revisions(session, project_id, baseline_id)
        ]
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.ArchitectureConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("")
def save_revision(
    project_id: uuid.UUID,
    payload: SaveArchitectureRevision,
    membership: ProjectMember = Depends(developer),
    session: Session = Depends(get_session),
) -> RevisionResponse:
    try:
        revision = service.save_revision(session, project_id, membership.user_id, payload)
        return RevisionResponse.model_validate(revision)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.ArchitectureConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except service.InvalidTraceTarget as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def _revision(
    project_id: uuid.UUID,
    revision_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ArchitectureRevision:
    try:
        return service.get_revision(session, project_id, revision_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/trial-draft")
def get_trial_architecture_draft(
    project_id: uuid.UUID,
    baseline_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = Depends(get_session),
) -> ArchitectureModel:
    try:
        return trial_design.draft_architecture(session, project_id, baseline_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (service.ArchitectureConflict, trial_design.TrialDraftUnavailable) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/{revision_id}")
def get_revision(revision: ArchitectureRevision = Depends(_revision)) -> RevisionResponse:
    return RevisionResponse.model_validate(revision)


@router.get("/{revision_id}/coverage")
def get_coverage(
    revision: ArchitectureRevision = Depends(_revision),
    session: Session = Depends(get_session),
) -> CoverageResponse:
    return service.get_coverage(session, revision)


class TestOutcome(BaseModel):
    outcome: Literal["passed", "failed"]


@router.get("/{revision_id}/test-results")
def test_results(
    revision: ArchitectureRevision = Depends(_revision),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    rows = session.execute(
        select(ArchitectureTestResult.test_id, ArchitectureTestResult.outcome).where(
            ArchitectureTestResult.revision_id == revision.id
        )
    )
    return {str(test_id): outcome for test_id, outcome in rows}


@router.put("/{revision_id}/test-results/{test_id}", status_code=204)
def record_result(
    test_id: uuid.UUID,
    payload: TestOutcome,
    revision: ArchitectureRevision = Depends(_revision),
    membership: ProjectMember = Depends(developer),
    session: Session = Depends(get_session),
) -> None:
    if not any(str(test_id) == test["id"] for test in revision.model["tests"]):
        raise HTTPException(404, "Planned test not found in this revision.")
    values = {
        "outcome": payload.outcome,
        "recorded_by_id": membership.user_id,
        "recorded_at": datetime.now(UTC),
    }
    session.execute(
        insert(ArchitectureTestResult)
        .values(revision_id=revision.id, test_id=test_id, **values)
        .on_conflict_do_update(index_elements=["revision_id", "test_id"], set_=values)
    )


@router.get("/{revision_id}/mermaid")
def get_mermaid(
    view: DiagramView = "technical",
    revision: ArchitectureRevision = Depends(_revision),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    return {"source": service.project_mermaid(session, revision, view)}
