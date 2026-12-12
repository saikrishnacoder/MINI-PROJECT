"""Request and response schemas for the AI harness API."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

RequirementType = Literal["functional", "non_functional", "constraint"]
RequirementPriority = Literal["low", "medium", "high", "critical"]
IntakeProvenance = Literal["explicit", "derived", "assumption", "recommendation", "open_question"]


class SmokeTestItem(BaseModel):
    """One proposed item from the smoke-test task."""

    title: str
    detail: str


class SmokeTestOutput(BaseModel):
    """Schema the smoke-test task must return before anything is stored."""

    items: list[SmokeTestItem] = Field(default_factory=list)


class RequirementCandidate(BaseModel):
    """One requirement the model proposes from an intake text.

    The candidate is never authoritative: a person accepts or rejects it. The
    schema only enforces what is checkable without the source text; the quote
    containment check lives in ``app.ai.intake``.
    """

    text: str = Field(min_length=1, max_length=4000)
    type: RequirementType
    priority: RequirementPriority = "medium"
    provenance: IntakeProvenance
    source_quote: str | None = Field(default=None, max_length=4000)
    blocks: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def _quote_and_blocks(self) -> "RequirementCandidate":
        # Whether a quote is present is checked against the intake text in
        # ``app.ai.intake``; the schema only normalises it.
        self.source_quote = (self.source_quote or "").strip() or None

        blocks = (self.blocks or "").strip()
        if self.provenance == "open_question":
            if not blocks:
                raise ValueError("blocks is required for provenance 'open_question'")
        elif blocks:
            raise ValueError("blocks is only allowed for provenance 'open_question'")
        return self


class ExtractRequirementsOutput(BaseModel):
    """Schema the extract_requirements task must return before anything is stored."""

    items: list[RequirementCandidate] = Field(default_factory=list, max_length=50)


class ProjectIdea(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=200)
    problem: str = Field(min_length=1, max_length=700)
    workflow: list[str] = Field(min_length=2, max_length=5)
    pilot: str = Field(min_length=1, max_length=500)
    basis: str = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def check_steps(self) -> "ProjectIdea":
        self.workflow = [step.strip() for step in self.workflow]
        if any(not step or len(step) > 400 for step in self.workflow):
            raise ValueError("Workflow steps must contain 1 to 400 characters.")
        return self


class ProjectIdeaOutput(BaseModel):
    items: list[ProjectIdea] = Field(max_length=3)


#: Tasks the API may run, each bound to the schema its output is validated against.
TASK_SCHEMAS: dict[str, type[BaseModel]] = {
    "smoke_test": SmokeTestOutput,
    "extract_requirements": ExtractRequirementsOutput,
    "project_ideas": ProjectIdeaOutput,
}


class RunTaskRequest(BaseModel):
    """Body of POST /projects/{project_id}/ai/run."""

    task: str = Field(min_length=1, max_length=80)
    context: dict[str, Any] = Field(default_factory=dict)


class ExecutionResponse(BaseModel):
    """One recorded provider call."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID | None
    task: str | None
    model: str
    prompt_version: str | None
    input_hash: str | None
    created_at: datetime


class SuggestionResponse(BaseModel):
    """A pending proposal waiting for a human decision."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    execution_id: uuid.UUID
    project_id: uuid.UUID
    target_table: str
    target_id: uuid.UUID | None
    payload: dict
    status: str
    reviewed_by_id: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    clarification_answer: str | None = None
    created_at: datetime


class RunTaskResponse(BaseModel):
    """The execution, its validated output and the suggestions it produced."""

    execution: ExecutionResponse
    output: dict[str, Any]
    suggestions: list[SuggestionResponse]


class ProjectIdeaRun(BaseModel):
    execution: ExecutionResponse
    output: ProjectIdeaOutput
