"""Request and response schemas for requirements and their versions."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)

from app.schemas.common import InputModel, reject_nul_characters

RequirementType = Literal["functional", "non_functional", "constraint"]
RequirementPriority = Literal["low", "medium", "high", "critical"]
RequirementStatus = Literal["draft", "in_review", "approved", "rejected", "superseded"]
Provenance = Literal["human", "ai", "imported"]
ValidationStatus = Literal["unvalidated", "confirmed", "rejected"]
RequirementText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=4000),
    AfterValidator(reject_nul_characters),
]


class RequirementCreateRequest(InputModel):
    """Body of POST /projects/{project_id}/requirements."""

    model_config = ConfigDict(extra="forbid")

    text: RequirementText
    type: RequirementType
    priority: RequirementPriority = "medium"
    provenance: Provenance = "human"
    source: str | None = Field(default=None, max_length=200)
    rationale: str | None = None
    quality_score: int | None = Field(default=None, ge=0, le=100)
    validation_status: ValidationStatus = "unvalidated"
    acceptance_criterion: RequirementText | None = None


class RequirementPatchRequest(InputModel):
    """Body of PATCH /requirements/{requirement_id}: only the fields present change.

    Any wording field present appends a new version; the requirement row itself
    keeps its key and only its classification fields move.
    """

    model_config = ConfigDict(extra="forbid")

    expected_version: int | None = Field(default=None, ge=1)
    text: RequirementText | None = None
    type: RequirementType | None = None
    priority: RequirementPriority | None = None
    current_status: RequirementStatus | None = None
    provenance: Provenance | None = None
    rationale: str | None = None
    quality_score: int | None = Field(default=None, ge=0, le=100)
    validation_status: ValidationStatus | None = None
    acceptance_criterion: RequirementText | None = None

    @field_validator("text", "type", "priority", "provenance")
    @classmethod
    def reject_explicit_null(cls, value):
        if value is None:
            raise ValueError("This field cannot be null")
        return value


class RequirementReviewRequest(InputModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["confirmed", "rejected"]
    note: RequirementText | None = None


class RequirementVersionResponse(BaseModel):
    """One immutable version of a requirement."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    requirement_id: uuid.UUID
    version_number: int
    text: str
    source: str | None
    provenance: str
    quality_score: int | None
    validation_status: str
    rationale: str | None
    acceptance_criterion: str | None
    reviewed_version_id: uuid.UUID | None
    review_note: str | None
    created_by_id: uuid.UUID | None
    created_at: datetime


class RequirementResponse(BaseModel):
    """A requirement with its newest version."""

    id: uuid.UUID
    project_id: uuid.UUID
    key: str
    type: str
    priority: str
    current_status: str
    created_at: datetime
    current_version: RequirementVersionResponse
    rule_quality_score: int | None = None
    checks: list[str] = Field(default_factory=list)
