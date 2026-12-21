"""Change proposals, reproducible analysis, and decisions on frozen impact runs."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_serializer,
    model_validator,
)

from app.schemas.prototypes import PrototypeIssueState, PrototypeIssueSummary
from app.schemas.requirements import RequirementPriority, RequirementText, RequirementType

Amount = Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)]
ImpactHash = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


class AddRequirement(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation: Literal["add"]
    text: RequirementText
    acceptance_criterion: RequirementText
    type: RequirementType = "functional"
    priority: RequirementPriority = "medium"
    related_version_ids: list[uuid.UUID] = Field(default_factory=list, max_length=20)


class EditRequirement(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation: Literal["edit"]
    version_id: uuid.UUID
    text: RequirementText
    acceptance_criterion: RequirementText


class RemoveRequirement(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation: Literal["remove"]
    version_id: uuid.UUID


Operation = Annotated[
    AddRequirement | EditRequirement | RemoveRequirement, Field(discriminator="operation")
]


class EstimateInputs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    low_hours: Amount
    expected_hours: Amount
    high_hours: Amount
    hourly_rate: Amount
    currency: Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]
    one_time_cost: Amount = Decimal(0)
    recurring_monthly_cost: Amount = Decimal(0)
    weekly_capacity_hours: Annotated[Decimal, Field(gt=0, le=168, decimal_places=2)] | None = None

    @model_validator(mode="after")
    def ordered_range(self):
        if not self.low_hours <= self.expected_hours <= self.high_hours:
            raise ValueError("Effort must be ordered low, expected, high.")
        return self


class ChangeProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    rationale: RequirementText
    operations: list[Operation] = Field(min_length=1, max_length=30)
    estimate: EstimateInputs | None = None

    @model_validator(mode="after")
    def unique_operations(self):
        ids = [item.version_id for item in self.operations if item.operation != "add"]
        if len(set(ids)) != len(ids):
            raise ValueError(
                "A baseline requirement may be edited or removed only once per proposal."
            )
        if any(
            len(set(item.related_version_ids)) != len(item.related_version_ids)
            for item in self.operations
            if item.operation == "add"
        ):
            raise ValueError("A related requirement can only be selected once per addition.")
        return self


class NewChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    baseline_id: uuid.UUID
    architecture_revision_id: uuid.UUID
    proposal: ChangeProposal
    prototype_issue_id: uuid.UUID | None = None


class UpdateChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=1)
    architecture_revision_id: uuid.UUID
    redraft_baseline_id: uuid.UUID | None = None
    proposal: ChangeProposal


class AnalyzeChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=1)
    recommendation: RequirementText | None = None


class ApplyChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_hash: ImpactHash


class ReviewChange(ApplyChange):
    decision: Literal["approved", "rejected"]
    note: RequirementText | None = None


class ImpactPath(BaseModel):
    artifact_type: Literal["component", "test", "connection"]
    artifact_id: str
    name: str
    reach: Literal["direct", "transitive", "related"]
    path: list[str]


class ProposedDifference(BaseModel):
    operation: Literal["add", "edit", "remove"]
    key: str | None
    before: str | None
    after: str | None
    criterion_before: str | None
    criterion_after: str | None


class EstimateRange(BaseModel):
    low: Decimal
    expected: Decimal
    high: Decimal


class ImpactEstimate(BaseModel):
    hours: EstimateRange
    one_time_cost: EstimateRange
    recurring_monthly_cost: Decimal
    currency: str
    elapsed_weeks: EstimateRange | None


class WorkingVersion(BaseModel):
    requirement_id: uuid.UUID
    baseline_version_id: uuid.UUID
    version_id: uuid.UUID
    key: str
    number: int
    text: str
    acceptance_criterion: str | None


class AffectedPrototypeScreen(BaseModel):
    screen_id: uuid.UUID
    title: str
    reasons: list[str]


class PrototypeImpact(BaseModel):
    issue: PrototypeIssueSummary
    screens: list[AffectedPrototypeScreen]


class ImpactSnapshot(BaseModel):
    schema_version: Literal[1] = 1
    change_request_id: uuid.UUID
    proposal_revision: int
    baseline_id: uuid.UUID
    baseline_version: int
    baseline_hash: ImpactHash
    architecture_revision_id: uuid.UUID
    architecture_number: int
    graph_hash: ImpactHash
    proposal: ChangeProposal
    working_versions: list[WorkingVersion]
    differences: list[ProposedDifference]
    impacts: list[ImpactPath]
    coverage_gaps: list[str]
    estimate: ImpactEstimate | None
    prototype: PrototypeImpact | None = None
    recommendation: RequirementText | None = None

    @model_serializer(mode="wrap")
    def preserve_legacy_snapshot(self, handler):
        data = handler(self)
        if self.prototype is None:
            data.pop("prototype", None)
        if self.recommendation is None:
            data.pop("recommendation", None)
        return data


class DecisionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    reviewer_id: uuid.UUID
    decision: Literal["approved", "rejected"]
    note: str | None
    created_at: datetime


class RunResponse(BaseModel):
    id: uuid.UUID
    hash: ImpactHash
    snapshot: ImpactSnapshot
    decision: DecisionResponse | None
    created_at: datetime


class ChangeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    number: int
    revision: int
    description: str
    source_baseline_id: uuid.UUID
    architecture_revision_id: uuid.UUID
    result_baseline_id: uuid.UUID | None
    status: Literal["draft", "analyzed", "approved", "rejected", "applied"]
    created_at: datetime


class ChangeResponse(ChangeSummary):
    proposal: ChangeProposal
    current_run: RunResponse | None
    stale_reason: str | None
    prototype_issue: PrototypeIssueState | None = None
