"""Request and response schemas for requirements and their versions."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

RequirementType = Literal["functional", "non_functional", "constraint"]
RequirementPriority = Literal["low", "medium", "high", "critical"]
RequirementStatus = Literal["draft", "in_review", "approved", "rejected", "superseded"]
Provenance = Literal["human", "ai", "imported"]
ValidationStatus = Literal["unvalidated", "confirmed", "rejected"]


class RequirementCreateRequest(BaseModel):
    """Body of POST /projects/{project_id}/requirements."""

    text: str = Field(min_length=1)
    type: RequirementType
    priority: RequirementPriority = "medium"
    provenance: Provenance = "human"
    rationale: str | None = None
    quality_score: int | None = Field(default=None, ge=0, le=100)
    validation_status: ValidationStatus = "unvalidated"


class RequirementPatchRequest(BaseModel):
    """Body of PATCH /requirements/{requirement_id}: only the fields present change.

    Any wording field present appends a new version; the requirement row itself
    keeps its key and only its classification fields move.
    """

    text: str | None = Field(default=None, min_length=1)
    type: RequirementType | None = None
    priority: RequirementPriority | None = None
    current_status: RequirementStatus | None = None
    provenance: Provenance | None = None
    rationale: str | None = None
    quality_score: int | None = Field(default=None, ge=0, le=100)
    validation_status: ValidationStatus | None = None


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
