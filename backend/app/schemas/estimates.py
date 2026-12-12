"""User-supplied assumptions and planning evidence for sealed scope."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.changes import EstimateInputs, ImpactEstimate
from app.schemas.requirements import RequirementText


class BaselineEstimateInputs(EstimateInputs):
    assumptions: RequirementText
    confidence: Literal["low", "medium", "high"]
    contingency_percent: Annotated[Decimal, Field(ge=0, le=100, decimal_places=2)] = Decimal(0)
    weekly_capacity_hours: Annotated[Decimal, Field(gt=0, le=10000, decimal_places=2)] | None = None
    planned_start: date | None = None
    budget_in_estimate_currency: bool = False


class SaveBaselineEstimate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=0)
    inputs: BaselineEstimateInputs


class SavedBaselineEstimate(BaseModel):
    revision: int
    inputs: BaselineEstimateInputs
    updated_at: datetime
    totals: ImpactEstimate


class FeasibilityEvidence(BaseModel):
    architecture_revision: int | None
    requirement_count: int
    missing_component_keys: list[str]
    missing_test_keys: list[str]
    open_question_count: int
    open_blocking_question_count: int
    budget_limit: Decimal | None
    budget_status: Literal[
        "not_checked", "within_budget", "high_over_budget", "expected_over_budget"
    ]
    deadline: date | None
    schedule_status: Literal[
        "not_checked", "within_deadline", "high_over_deadline", "expected_over_deadline"
    ]


class BaselinePlanningResponse(BaseModel):
    baseline_id: uuid.UUID
    baseline_version: int
    baseline_hash: str
    estimate: SavedBaselineEstimate | None
    feasibility: FeasibilityEvidence
