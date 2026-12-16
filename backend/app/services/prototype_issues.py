"""Keep prototype issue reports and their as-tested trace context."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.architecture import ArchitectureRevision
from app.models.changes import ChangeRequest
from app.models.prototypes import PrototypeIssue, PrototypeRetest
from app.schemas.prototypes import (
    PrototypeIssueDetail,
    PrototypeIssueState,
    PrototypeIssueSummary,
    PrototypeModel,
    PrototypeRetestSummary,
    RecordPrototypeRetest,
    ReportPrototypeIssue,
)
from app.services.architecture import get_revision, latest_revision
from app.services.prototypes import InvalidPrototypeTrace, PrototypeConflict, read_prototype
from app.services.requirements import lock_project


def _detail(
    issue: PrototypeIssue,
    baseline_id: uuid.UUID,
    change_id: uuid.UUID | None,
    result_baseline_id: uuid.UUID | None = None,
    retest: PrototypeRetest | None = None,
) -> PrototypeIssueDetail:
    model = PrototypeModel.model_validate(issue.model)
    screen = next(screen for screen in model.screens if screen.id == issue.screen_id)
    return PrototypeIssueDetail(
        id=issue.id,
        title=issue.title,
        description=issue.description,
        architecture_revision_id=issue.architecture_revision_id,
        baseline_id=baseline_id,
        prototype_revision=issue.prototype_revision,
        screen_id=screen.id,
        screen_title=screen.title,
        requirement_version_ids=screen.requirement_version_ids,
        component_ids=screen.component_ids,
        created_at=issue.created_at,
        change_id=change_id,
        guest_feedback=issue.share_id is not None,
        result_baseline_id=result_baseline_id,
        latest_retest=PrototypeRetestSummary.model_validate(retest) if retest else None,
        model=model,
    )


def summarize(issue: PrototypeIssueDetail) -> PrototypeIssueSummary:
    return PrototypeIssueSummary.model_validate(issue.model_dump(exclude={"model"}))


def _scoped_issues(project_id: uuid.UUID):
    latest_retest_id = (
        select(PrototypeRetest.id)
        .where(PrototypeRetest.issue_id == PrototypeIssue.id)
        .order_by(PrototypeRetest.created_at.desc(), PrototypeRetest.id)
        .limit(1)
        .correlate(PrototypeIssue)
        .scalar_subquery()
    )
    return (
        select(
            PrototypeIssue,
            ArchitectureRevision.baseline_id,
            ChangeRequest.id,
            ChangeRequest.result_baseline_id,
            PrototypeRetest,
        )
        .join(
            ArchitectureRevision, PrototypeIssue.architecture_revision_id == ArchitectureRevision.id
        )
        .outerjoin(ChangeRequest, ChangeRequest.prototype_issue_id == PrototypeIssue.id)
        .outerjoin(PrototypeRetest, PrototypeRetest.id == latest_retest_id)
        .where(ArchitectureRevision.project_id == project_id)
    )


def get_issue(session: Session, project_id: uuid.UUID, issue_id: uuid.UUID) -> PrototypeIssueDetail:
    row = session.execute(
        _scoped_issues(project_id).where(PrototypeIssue.id == issue_id)
    ).one_or_none()
    if row is None:
        raise LookupError("Prototype issue not found.")
    return _detail(*row)


def list_issues(
    session: Session, project_id: uuid.UUID, revision_id: uuid.UUID
) -> list[PrototypeIssueState]:
    get_revision(session, project_id, revision_id)
    rows = session.execute(
        _scoped_issues(project_id)
        .where(PrototypeIssue.architecture_revision_id == revision_id)
        .order_by(PrototypeIssue.created_at.desc(), PrototypeIssue.id)
    )
    return [
        PrototypeIssueState.model_validate(_detail(*row).model_dump(exclude={"model"}))
        for row in rows
    ]


def report_issue(
    session: Session,
    project_id: uuid.UUID,
    revision_id: uuid.UUID,
    actor_id: uuid.UUID,
    payload: ReportPrototypeIssue,
) -> PrototypeIssueSummary:
    lock_project(session, project_id)
    prototype = read_prototype(session, project_id, revision_id)
    if prototype.revision != payload.prototype_revision:
        raise PrototypeConflict(
            "The prototype changed. Open the latest version before flagging this screen."
        )
    issue = capture_issue(
        session,
        revision_id,
        prototype.revision,
        prototype.model,
        payload.screen_id,
        payload.title,
        payload.description,
        actor_id=actor_id,
    )
    return summarize(_detail(issue, prototype.baseline_id, None))


def capture_issue(
    session: Session,
    revision_id: uuid.UUID,
    prototype_revision: int,
    model: PrototypeModel,
    screen_id: uuid.UUID,
    title: str,
    description: str,
    *,
    actor_id: uuid.UUID | None = None,
    share_id: uuid.UUID | None = None,
) -> PrototypeIssue:
    if not any(screen.id == screen_id for screen in model.screens):
        raise InvalidPrototypeTrace("The flagged screen is not in this prototype revision.")
    issue = PrototypeIssue(
        architecture_revision_id=revision_id,
        prototype_revision=prototype_revision,
        screen_id=screen_id,
        title=title,
        description=description,
        model=model.model_dump(mode="json"),
        reported_by_id=actor_id,
        share_id=share_id,
    )
    session.add(issue)
    session.flush()
    return issue


def record_retest(
    session: Session,
    project_id: uuid.UUID,
    issue_id: uuid.UUID,
    actor_id: uuid.UUID,
    payload: RecordPrototypeRetest,
) -> PrototypeIssueDetail:
    lock_project(session, project_id)
    issue = get_issue(session, project_id, issue_id)
    if issue.latest_retest and issue.latest_retest.outcome == "passed":
        if payload.outcome == "passed":
            return issue
        raise PrototypeConflict("This issue has already been resolved.")
    if issue.result_baseline_id is None:
        raise PrototypeConflict("Apply the approved change before retesting this issue.")
    current = latest_revision(session, project_id, issue.result_baseline_id)
    if current is None or current.id != payload.architecture_revision_id:
        raise PrototypeConflict("Open the latest architecture for the applied baseline to retest.")
    prototype = read_prototype(session, project_id, current.id)
    if prototype.revision == 0:
        raise PrototypeConflict("Save the updated prototype before recording a retest.")
    if prototype.revision != payload.prototype_revision:
        raise PrototypeConflict("The prototype changed. Reload the saved flow and retest it.")
    model = prototype.model
    screens = {screen.id: screen for screen in model.screens}
    path = payload.screen_path
    if (
        path[0] != model.start_screen_id
        or any(screen_id not in screens for screen_id in path)
        or any(
            all(action.target_screen_id != target for action in screens[source].actions)
            for source, target in zip(path, path[1:], strict=False)
        )
    ):
        raise InvalidPrototypeTrace("Play a linked path from the start screen to record a retest.")
    if payload.outcome == "passed":
        if issue.screen_id in screens and issue.screen_id not in path:
            raise InvalidPrototypeTrace("Reach the originally flagged screen before resolving it.")
        if issue.screen_id not in screens and not payload.note:
            raise InvalidPrototypeTrace(
                "Explain how the screen at the end of the tested path replaces the original."
            )
    retest = PrototypeRetest(
        created_at=func.clock_timestamp(),
        issue_id=issue.id,
        architecture_revision_id=current.id,
        tested_by_id=actor_id,
        prototype_revision=prototype.revision,
        outcome=payload.outcome,
        note=payload.note,
        screen_path=[str(screen_id) for screen_id in path],
        model=model.model_dump(mode="json"),
    )
    session.add(retest)
    session.flush()
    return issue.model_copy(update={"latest_retest": PrototypeRetestSummary.model_validate(retest)})
