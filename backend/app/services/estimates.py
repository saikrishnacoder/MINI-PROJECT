"""Calculate ranges and report evidence for a project's approved scope."""

import uuid
from decimal import ROUND_CEILING, ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.clarifications import Clarification
from app.models.estimates import BaselineEstimate
from app.models.users import Project
from app.schemas.changes import EstimateInputs, EstimateRange, ImpactEstimate
from app.schemas.estimates import (
    BaselineEstimateInputs,
    BaselinePlanningResponse,
    FeasibilityEvidence,
    SaveBaselineEstimate,
    SavedBaselineEstimate,
)
from app.services.architecture import get_coverage, get_sealed_baseline, latest_revision
from app.services.requirements import lock_project

PRECISION = Decimal("0.01")


class EstimateConflict(ValueError):
    """The caller's copy of the estimate is stale."""


def calculate_estimate(
    inputs: EstimateInputs, contingency_percent: Decimal = Decimal(0)
) -> ImpactEstimate:
    hours = {"low": inputs.low_hours, "expected": inputs.expected_hours, "high": inputs.high_hours}
    contingency_multiplier = Decimal(1) + contingency_percent / 100
    costs = {
        scenario: (
            (effort * inputs.hourly_rate + inputs.one_time_cost) * contingency_multiplier
        ).quantize(PRECISION, rounding=ROUND_HALF_UP)
        for scenario, effort in hours.items()
    }
    weeks = None
    if inputs.weekly_capacity_hours is not None:
        weeks = EstimateRange(
            **{
                scenario: (effort / inputs.weekly_capacity_hours).quantize(
                    PRECISION, rounding=ROUND_CEILING
                )
                for scenario, effort in hours.items()
            }
        )
    return ImpactEstimate(
        hours=EstimateRange(**hours),
        one_time_cost=EstimateRange(**costs),
        recurring_monthly_cost=inputs.recurring_monthly_cost,
        currency=inputs.currency,
        elapsed_weeks=weeks,
    )


def planning_report(
    session: Session, project: Project, baseline_id: uuid.UUID
) -> BaselinePlanningResponse:
    baseline, manifest = get_sealed_baseline(session, project.id, baseline_id)
    latest = latest_revision(session, project.id, baseline_id)
    keys = [item.key for item in manifest.requirements]
    missing_components = missing_tests = keys
    if latest is not None:
        coverage = get_coverage(session, latest)
        missing_components = [item.key for item in coverage.requirements if not item.components]
        missing_tests = [item.key for item in coverage.requirements if not item.planned_tests]

    open_questions, blocking_questions = session.execute(
        select(func.count(), func.count().filter(Clarification.blocking)).where(
            Clarification.project_id == project.id, Clarification.status == "open"
        )
    ).one()
    saved = session.get(BaselineEstimate, (project.id, baseline_id))
    estimate = None
    budget_status = schedule_status = "not_checked"
    if saved is not None:
        inputs = BaselineEstimateInputs.model_validate(saved.inputs)
        totals = calculate_estimate(inputs, inputs.contingency_percent)
        estimate = SavedBaselineEstimate(
            revision=saved.revision, inputs=inputs, totals=totals, updated_at=saved.updated_at
        )
        if project.budget_limit is not None and inputs.budget_in_estimate_currency:
            if totals.one_time_cost.expected > project.budget_limit:
                budget_status = "expected_over_budget"
            elif totals.one_time_cost.high > project.budget_limit:
                budget_status = "high_over_budget"
            else:
                budget_status = "within_budget"
        if (
            project.deadline is not None
            and inputs.planned_start is not None
            and inputs.weekly_capacity_hours is not None
        ):
            days = (project.deadline - inputs.planned_start).days
            capacity = Decimal(days) * inputs.weekly_capacity_hours / 7
            if inputs.expected_hours > capacity:
                schedule_status = "expected_over_deadline"
            elif inputs.high_hours > capacity:
                schedule_status = "high_over_deadline"
            else:
                schedule_status = "within_deadline"

    return BaselinePlanningResponse(
        baseline_id=baseline_id,
        baseline_version=baseline.version,
        baseline_hash=baseline.hash,
        estimate=estimate,
        feasibility=FeasibilityEvidence(
            architecture_revision=latest.number if latest is not None else None,
            requirement_count=len(keys),
            missing_component_keys=missing_components,
            missing_test_keys=missing_tests,
            open_question_count=open_questions,
            open_blocking_question_count=blocking_questions,
            budget_limit=project.budget_limit,
            budget_status=budget_status,
            deadline=project.deadline,
            schedule_status=schedule_status,
        ),
    )


def save_estimate(
    session: Session, project_id: uuid.UUID, baseline_id: uuid.UUID, draft: SaveBaselineEstimate
) -> BaselinePlanningResponse:
    project = lock_project(session, project_id)
    get_sealed_baseline(session, project_id, baseline_id)
    current = session.get(BaselineEstimate, (project_id, baseline_id))
    revision = current.revision if current else 0
    inputs = draft.inputs.model_dump(mode="json")
    if current is not None and current.inputs == inputs:
        return planning_report(session, project, baseline_id)
    if revision != draft.expected_revision:
        raise EstimateConflict(
            "This estimate changed. Reload the saved estimate before editing it."
        )
    if current is None:
        session.add(
            BaselineEstimate(
                project_id=project_id, baseline_id=baseline_id, revision=1, inputs=inputs
            )
        )
    else:
        current.revision += 1
        current.inputs = inputs
    session.flush()
    return planning_report(session, project, baseline_id)
