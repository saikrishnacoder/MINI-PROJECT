"""Request and response schemas for projects."""

import json
import uuid
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.schemas.common import InputModel
from app.schemas.requirements import RequirementCreateRequest

DesignText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
DesignLabel = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
DesignSource = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)
]
TRIAL_REVIEW_LIMIT = 60
ProjectTitle = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
BudgetLimit = Annotated[Decimal, Field(ge=0)]


class TrialWorkflowStep(InputModel):
    model_config = ConfigDict(extra="forbid")

    actor: DesignLabel
    action: DesignText
    source: DesignText
    kind: Literal["approval", "booking", "payment", "lookup", "notification", "request", "task"]
    component: DesignLabel
    record: DesignLabel
    rule: DesignText
    acceptance_check: DesignText | None = None


class TrialAssumption(InputModel):
    model_config = ConfigDict(extra="forbid")

    statement: DesignText
    source: DesignSource
    decision: Literal["confirmed", "deferred"] | None = None


class TrialOpenQuestion(InputModel):
    model_config = ConfigDict(extra="forbid")

    question: DesignSource
    source: DesignSource
    answer: DesignText | None = None
    deferred: bool = False

    @model_validator(mode="after")
    def answer_or_defer(self):
        if self.answer and self.deferred:
            raise ValueError("An answered question cannot also be deferred.")
        return self


class TrialConstraint(InputModel):
    model_config = ConfigDict(extra="forbid")

    source: DesignSource
    acceptance_check: DesignText | None = None


class TrialDesignReview(InputModel):
    model_config = ConfigDict(extra="forbid")

    assumptions: list[TrialAssumption] = Field(default_factory=list, max_length=TRIAL_REVIEW_LIMIT)
    open_questions: list[TrialOpenQuestion] = Field(
        default_factory=list, max_length=TRIAL_REVIEW_LIMIT
    )
    constraints: list[TrialConstraint] = Field(default_factory=list, max_length=TRIAL_REVIEW_LIMIT)
    unverified_suggestions: int = Field(default=0, ge=0)
    coverage_truncated: bool = False


class ProjectTrialDesign(InputModel):
    """Planning snapshot captured from the browser trial at project creation."""

    model_config = ConfigDict(extra="forbid")

    version: Literal[1]
    goal: DesignText
    users: list[DesignLabel] = Field(max_length=7)
    success_check: DesignText | None
    workflow: list[TrialWorkflowStep] = Field(max_length=6)
    review: TrialDesignReview | None = Field(default=None, exclude_if=lambda value: value is None)


BRIEF_RULES = json.loads(Path(__file__).with_name("brief.json").read_text(encoding="utf-8"))


def trial_input_error(error: dict) -> str:
    """Translate validation failures without returning the submitted text."""
    rule = BRIEF_RULES.get(error["loc"][-1]) if error.get("loc") else None
    if rule and error["type"] in {"missing", "string_too_short", "string_type"}:
        return rule["short"]
    if rule and error["type"] == "string_too_long":
        return rule["long"]
    return "Send a project name and brief as JSON."


class TrialDesignRequest(InputModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(
        min_length=BRIEF_RULES["title"]["min"], max_length=BRIEF_RULES["title"]["max"]
    )
    brief: str = Field(
        min_length=BRIEF_RULES["brief"]["min"], max_length=BRIEF_RULES["brief"]["max"]
    )


class ProjectCreateRequest(InputModel):
    """Body of POST /projects."""

    title: ProjectTitle
    description: str | None = None
    budget_limit: BudgetLimit | None = None
    deadline: date | None = None
    ai_enabled: bool = True
    trial_design: ProjectTrialDesign | None = None
    initial_requirements: list[RequirementCreateRequest] = Field(
        default_factory=list, max_length=30
    )


class ProjectPatchRequest(InputModel):
    """Body of PATCH /projects/{project_id}: only the fields present change."""

    title: ProjectTitle | None = None
    description: str | None = None
    budget_limit: BudgetLimit | None = None
    deadline: date | None = None
    ai_enabled: bool | None = None

    @field_validator("title", "ai_enabled")
    @classmethod
    def reject_explicit_null(cls, value: str | bool | None) -> str | bool:
        if value is None:
            raise ValueError("This field cannot be null")
        return value


class ProjectListItem(BaseModel):
    """Fields shown in the project list."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    status: str
    released_at: datetime | None = None
    budget_limit: Decimal | None
    deadline: date | None
    ai_enabled: bool

    @model_validator(mode="after")
    def public_release_status(self):
        if self.status == "active" and self.released_at is not None:
            self.status = "released"
        return self


class ProjectResponse(ProjectListItem):
    """A project as seen by the API."""

    description: str | None


class ProjectNextAction(BaseModel):
    kind: Literal[
        "prepare_scope",
        "review_requirements",
        "resolve_clarification",
        "review_audit",
        "seal_scope",
        "review_architecture",
        "draft_change",
        "analyze_change",
        "review_change",
        "share_change",
    ]
    change_id: uuid.UUID | None = None


class ProjectDetail(ProjectResponse):
    role: str
    trial_design: ProjectTrialDesign | None = None
    workflow_stage: Literal[
        "Draft", "In analysis", "In review", "Baselined", "In build", "Change review"
    ]
    next_action: ProjectNextAction


class ProjectPage(BaseModel):
    items: list[ProjectListItem]
    next_cursor: uuid.UUID | None
