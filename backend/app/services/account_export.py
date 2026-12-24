"""Portable account data. Never serialize entire ORM rows or security credentials."""

from sqlalchemy import String, cast, func, literal, select, union_all
from sqlalchemy.orm import Session

from app import models as m
from app.models.users import AuthSession
from app.schemas.privacy import AccountExport, ExportPage
from app.services import account_activity

PAGE_SIZE = 100


def profile(session: Session, user: m.User) -> AccountExport:
    saved = session.get(m.AccountMap, user.id)
    sessions = session.execute(
        select(AuthSession.device, AuthSession.created_at, AuthSession.expires_at)
        .where(AuthSession.user_id == user.id, AuthSession.expires_at > func.now())
        .order_by(AuthSession.created_at.desc())
    )
    invitation = m.ProjectInvitation
    invitations = session.execute(
        select(
            invitation.role, invitation.created_at, invitation.expires_at, invitation.accepted_at
        )
        .where(invitation.email == user.email)
        .order_by(invitation.created_at.desc())
    )
    return AccountExport(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        created_at=user.created_at,
        email_verified_at=user.email_verified_at,
        mfa_enabled=bool(user.mfa_secret),
        recovery_codes_left=len(user.recovery_hashes or []),
        saved_map=saved.snapshot if saved else None,
        map_version=saved.version if saved else 0,
        sessions=[dict(row) for row in sessions.mappings()],
        invitations=[dict(row) for row in invitations.mappings()],
        activity=account_activity.recent(session, user),
    )


def _contributions(user_id):
    # An explicit projection per role keeps a reviewer's notes separate from
    # the author's submission. All paths end at a project the caller still belongs to.
    def records(kind, model, actor, fields, *parents):
        scope = parents[-1] if parents else model
        project_id = model.id if model is m.Project else scope.project_id
        columns = [getattr(model, field) for field in fields.split()]
        if model is m.Project:
            columns.extend([m.ProjectMember.role, m.ProjectMember.created_at.label("joined_at")])
        values = [item for col in columns for item in (col.key, col)]
        key = func.concat(
            literal(kind + ":"), *[cast(c, String) for c in model.__table__.primary_key]
        )
        query = select(
            key.label("cursor"),
            func.jsonb_build_object("kind", kind, "project_id", project_id, *values).label(
                "record"
            ),
        ).select_from(model)
        for parent in parents:
            if model is m.AuditFinding and parent is m.RequirementVersion:
                query = query.join(parent, parent.id == model.requirement_version_id)
            else:
                query = query.join(parent)
        query = query.join(m.ProjectMember, m.ProjectMember.project_id == project_id).where(
            m.ProjectMember.user_id == user_id
        )
        return query.where(actor == user_id) if actor is not None else query

    yield records(
        "project",
        m.Project,
        None,
        "id title description trial_design status created_at released_at "
        "ai_enabled mode budget_limit deadline",
    )
    yield records(
        "requirement",
        m.RequirementVersion,
        m.RequirementVersion.created_by_id,
        "id requirement_id version_number text source provenance rationale "
        "acceptance_criterion review_note created_at",
        m.Requirement,
    )
    yield records(
        "question",
        m.Clarification,
        m.Clarification.created_by_id,
        "id question blocking blocking_context created_at",
    )
    yield records(
        "answer", m.Clarification, m.Clarification.resolved_by_id, "id answer resolved_at"
    )
    yield records("baseline", m.Baseline, m.Baseline.sealed_by_id, "id version created_at")
    yield records(
        "feedback",
        m.BaselineFeedback,
        m.BaselineFeedback.reviewer_id,
        "id candidate_version comment created_at",
    )
    yield records(
        "approval",
        m.Approval,
        m.Approval.approver_id,
        "id baseline_id decision comment created_at",
        m.Baseline,
    )
    yield records(
        "audit", m.AuditEvent, m.AuditEvent.actor_id, "id baseline_id event_type created_at"
    )
    yield records(
        "finding",
        m.AuditFinding,
        m.AuditFinding.decided_by_id,
        "id status decision_reason decided_at",
        m.RequirementVersion,
        m.Requirement,
    )
    yield records(
        "suggestion_review",
        m.AISuggestion,
        m.AISuggestion.reviewed_by_id,
        "id status clarification_answer reviewed_at",
    )
    yield records(
        "architecture_review",
        m.ArchitectureRevision,
        m.ArchitectureRevision.reviewed_by_id,
        "id baseline_id number created_at",
    )
    yield records(
        "test_result",
        m.ArchitectureTestResult,
        m.ArchitectureTestResult.recorded_by_id,
        "revision_id test_id outcome recorded_at",
        m.ArchitectureRevision,
    )
    yield records(
        "issue",
        m.PrototypeIssue,
        m.PrototypeIssue.reported_by_id,
        "id title description created_at",
        m.ArchitectureRevision,
    )
    yield records(
        "retest",
        m.PrototypeRetest,
        m.PrototypeRetest.tested_by_id,
        "id issue_id outcome note screen_path created_at",
        m.ArchitectureRevision,
    )
    yield records(
        "change",
        m.ChangeRequest,
        m.ChangeRequest.requested_by_id,
        "id number description proposal status created_at",
    )
    yield records(
        "decision",
        m.ChangeDecision,
        m.ChangeDecision.reviewer_id,
        "id impact_run_id role decision note created_at",
        m.ChangeImpactRun,
        m.ChangeRequest,
    )
    yield records(
        "comment",
        m.ChangeComment,
        m.ChangeComment.author_id,
        "id change_id body created_at",
        m.ChangeRequest,
    )
    yield records(
        "assignment",
        m.WorkTask,
        m.WorkTask.assignee_id,
        "id plan_id title status revision",
        m.WorkPlan,
    )
    yield records(
        "submission",
        m.WorkTaskReview,
        m.WorkTaskReview.submitted_by_id,
        "id task_id evidence created_at",
        m.WorkTask,
        m.WorkPlan,
    )
    yield records(
        "task_review",
        m.WorkTaskReview,
        m.WorkTaskReview.reviewer_id,
        "id task_id decision review_note reviewed_at",
        m.WorkTask,
        m.WorkPlan,
    )


def page(session: Session, user: m.User, after: str) -> ExportPage:
    data = union_all(*_contributions(user.id)).subquery()
    rows = session.execute(
        select(data).where(data.c.cursor > after).order_by(data.c.cursor).limit(PAGE_SIZE + 1)
    ).all()
    return ExportPage(
        records=[row.record for row in rows[:PAGE_SIZE]],
        next_cursor=rows[PAGE_SIZE - 1].cursor if len(rows) > PAGE_SIZE else None,
    )
