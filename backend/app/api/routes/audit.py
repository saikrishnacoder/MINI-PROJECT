"""Project-scoped deterministic and semantic requirement auditing."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.ai.client import AIProviderError
from app.ai.runner import AIDisabled, AIResponseError, PromptTooLarge
from app.api.ai_errors import provider_http_error
from app.api.deps import (
    REQUEST_TRANSACTION,
    get_current_user,
    limited_project_action,
    require_project_role,
)
from app.models.users import ProjectMember, User
from app.schemas.audit import (
    AuditRunResponse,
    AuditSummary,
    FindingDecision,
    FindingDecisionResponse,
    FindingResponse,
    FindingStatus,
    Origin,
    RuleRunResponse,
    RunAuditRequest,
    Severity,
)
from app.services import audit
from app.services.requirements import VersionConflict

router = APIRouter(prefix="/projects/{project_id}", tags=["audit"])
member = require_project_role(minimum_role="viewer")
editor = require_project_role(roles=("editor", "owner"))
ai_editor = limited_project_action(editor, "project_ai")


@router.get("/audit/summary")
def summary(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(member),
    session: Session = REQUEST_TRANSACTION,
) -> AuditSummary:
    return audit.summary(session, project_id)


@router.post("/audit/rules")
def run_rules(
    project_id: uuid.UUID,
    _membership: ProjectMember = Depends(editor),
    session: Session = REQUEST_TRANSACTION,
) -> RuleRunResponse:
    return RuleRunResponse(new_findings=audit.run_rules(session, project_id))


@router.post("/audit/ai")
def run_ai(
    project_id: uuid.UUID,
    payload: RunAuditRequest,
    _membership: ProjectMember = Depends(ai_editor),
    session: Session = REQUEST_TRANSACTION,
) -> AuditRunResponse:
    try:
        return audit.run_ai(session, project_id, payload.requirement_version_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (audit.AuditConflict, AIDisabled) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except PromptTooLarge as exc:
        raise HTTPException(status_code=413, detail=str(exc)) from exc
    except AIProviderError as exc:
        raise provider_http_error(exc) from None
    except AIResponseError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/findings")
def list_findings(
    project_id: uuid.UUID,
    severity: Severity | None = None,
    origin: Origin | None = None,
    status: FindingStatus | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    _membership: ProjectMember = Depends(member),
    session: Session = REQUEST_TRANSACTION,
) -> list[FindingResponse]:
    return audit.list_findings(
        session,
        project_id,
        severity=severity,
        origin=origin,
        status=status,
        offset=offset,
        limit=limit,
    )


@router.post("/findings/{finding_id}/decision")
def decide_finding(
    project_id: uuid.UUID,
    finding_id: uuid.UUID,
    payload: FindingDecision,
    _membership: ProjectMember = Depends(editor),
    actor: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> FindingDecisionResponse:
    try:
        return audit.decide(session, project_id, finding_id, actor, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (audit.AuditConflict, VersionConflict) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except audit.InvalidFindingAction as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
