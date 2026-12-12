"""The source, assignment and trace information for project work."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

TaskStatus = Literal["todo", "in_progress", "submitted", "changes_requested", "approved"]
TaskTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
ReviewText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
ReviewDecision = Literal["approved", "changes_requested"]


class PlanSource(BaseModel):
    baseline_id: uuid.UUID
    baseline_version: int
    architecture_revision_id: uuid.UUID
    architecture_number: int
    prototype_revision: int = Field(ge=0)


class PlanRequirement(BaseModel):
    version_id: uuid.UUID
    key: str
    version_number: int
    text: str
    acceptance_criterion: str


class PlanScreen(BaseModel):
    id: uuid.UUID
    title: str
    body: str | None


class PlanComponent(BaseModel):
    id: uuid.UUID
    name: str
    responsibility: str


class PlanSnapshot(BaseModel):
    source: PlanSource
    requirements: list[PlanRequirement]
    screens: list[PlanScreen]
    components: list[PlanComponent]


class TaskCoverage(BaseModel):
    kind: Literal["screen", "component", "requirement"]
    requirement_version_ids: list[uuid.UUID]
    screen_ids: list[uuid.UUID]
    component_ids: list[uuid.UUID]


class TaskReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    submitted_by_id: uuid.UUID | None
    submitted_revision: int
    created_at: datetime
    evidence: str | None
    decision: ReviewDecision | None
    reviewer_id: uuid.UUID | None
    reviewed_at: datetime | None
    review_note: str | None
    checked_version_ids: list[uuid.UUID]
    verified_result: bool


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    status: TaskStatus
    revision: int
    assignee_id: uuid.UUID | None
    coverage: TaskCoverage
    latest_review: TaskReviewResponse | None = None


class UpdateTask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=1)
    title: TaskTitle | None = None
    status: Literal["todo", "in_progress"] | None = None
    assignee_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def validate_updates(self):
        for field in ("title", "status"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be empty.")
        return self


class SubmitTask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=1)
    evidence: ReviewText


class ReviewTask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=1)
    decision: ReviewDecision
    checked_version_ids: set[uuid.UUID] = Field(default_factory=set, max_length=1000)
    verified_result: bool = False
    note: ReviewText | None = None

    @model_validator(mode="after")
    def require_feedback(self):
        if self.decision == "changes_requested" and self.note is None:
            raise ValueError("Describe the changes needed before returning this task.")
        return self


class PlanSummary(BaseModel):
    id: uuid.UUID
    source: PlanSource


class PlanDetail(PlanSummary):
    snapshot: PlanSnapshot
    tasks: list[TaskResponse]


class PlanMember(BaseModel):
    user_id: uuid.UUID
    email: str
    full_name: str | None
    role: str


class AddPlanMember(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr


class ReleaseBlocker(BaseModel):
    kind: Literal[
        "baseline", "architecture", "plan", "task", "audit", "clarification", "change", "issue"
    ]
    message: str
    target_id: uuid.UUID | None = None
    baseline_id: uuid.UUID | None = None
    architecture_revision_id: uuid.UUID | None = None
    task_status: TaskStatus | None = None


class ReleaseReadiness(BaseModel):
    plan_id: uuid.UUID | None
    approved_tasks: int
    total_tasks: int
    blockers: list[ReleaseBlocker]


class PlanWorkspace(BaseModel):
    latest_source: PlanSource | None
    blocker: Literal["baseline", "architecture"] | None
    baseline_id: uuid.UUID | None
    selected: PlanDetail | None
    plans: list[PlanSummary]
    members: list[PlanMember]
    current_user_id: uuid.UUID
    release_readiness: ReleaseReadiness
