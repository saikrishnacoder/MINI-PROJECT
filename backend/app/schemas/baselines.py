"""The payload reviewed before sealing and the resulting baseline."""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ScopeRequirement(BaseModel):
    requirement_id: uuid.UUID
    version_id: uuid.UUID
    key: str
    version_number: int
    text: str
    type: str
    priority: str
    provenance: str
    acceptance_criterion: str
    rationale: str | None
    reviewed_by_id: uuid.UUID
    reviewed_version_id: uuid.UUID
    review_note: str | None


class ScopeClarification(BaseModel):
    suggestion_id: uuid.UUID
    question: str
    answer: str


class BaselineChange(BaseModel):
    parent_baseline_id: uuid.UUID
    parent_baseline_version: int
    parent_baseline_hash: str
    request_id: uuid.UUID
    request_number: int
    approved_impact_hash: str


class BaselineManifest(BaseModel):
    schema_version: Literal[1] = 1
    project_id: uuid.UUID
    title: str
    description: str | None
    mode: str | None
    budget_limit: str | None
    deadline: date | None
    requirements: list[ScopeRequirement]
    clarifications: list[ScopeClarification]
    change: BaselineChange | None = None


class BaselineCandidate(BaseModel):
    blockers: list[str]
    manifest: BaselineManifest
    hash: str | None = None


class SealBaselineRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_hash: str = Field(pattern=r"^[0-9a-f]{64}$")


class BaselineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    version: int
    hash: str
    manifest: BaselineManifest | None
    sealed_by_id: uuid.UUID | None
    created_at: datetime
