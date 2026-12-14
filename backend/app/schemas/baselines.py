"""The payload reviewed before sealing and the resulting baseline."""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_serializer

from app.schemas.requirements import RequirementText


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
    suggestion_id: uuid.UUID | None = None
    clarification_id: uuid.UUID | None = None
    requirement_id: uuid.UUID | None = None
    question: str
    answer: str

    @model_serializer(mode="wrap")
    def omit_absent_links(self, handler):
        return {key: value for key, value in handler(self).items() if value is not None}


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


class BaselineBlocker(BaseModel):
    code: Literal[
        "project_inactive",
        "requirement_unconfirmed",
        "acceptance_criterion_missing",
        "scope_empty",
        "open_audit_finding",
        "unresolved_clarification",
        "scope_unchanged",
        "stale_candidate",
        "candidate_returned",
    ]
    message: str
    requirement_key: str | None = None
    finding_id: uuid.UUID | None = None
    clarification_id: uuid.UUID | None = None


class BaselineCandidate(BaseModel):
    blockers: list[str]
    blocking_reasons: list[BaselineBlocker]
    next_version: int
    manifest: BaselineManifest
    hash: str | None = None
    review_comment: str | None = None


class SealBaselineRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_hash: str = Field(pattern=r"^[0-9a-f]{64}$")
    expected_baseline_version: int | None = Field(default=None, ge=0)
    note: RequirementText | None = None


class ReturnBaselineRequest(SealBaselineRequest):
    expected_baseline_version: int = Field(ge=0)
    note: RequirementText


class BaselineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    version: int
    hash: str
    manifest: BaselineManifest | None
    sealed_by_id: uuid.UUID | None
    created_at: datetime


class BaselineVerification(BaseModel):
    baseline_id: uuid.UUID
    status: Literal["verified", "mismatch", "unavailable"]
    valid: bool
    manifest_hash: str
    computed_hash: str | None = None
    reasons: list[str] = Field(default_factory=list)


class BaselineDifference(BaseModel):
    key: str
    status: Literal["added", "removed", "changed", "unchanged"]
    old_text: str | None
    new_text: str | None
    old_version: int | None
    new_version: int | None


class BaselineComparison(BaseModel):
    from_baseline_id: uuid.UUID
    from_version: int
    to_baseline_id: uuid.UUID
    to_version: int
    differences: list[BaselineDifference]
