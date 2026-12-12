"""Contracts for version-scoped findings and project-level NFR recommendations."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.schemas.requirements import RequirementText, RequirementVersionResponse

Criterion = Literal[
    "ambiguity",
    "atomicity",
    "testability",
    "completeness",
    "consistency",
    "duplication",
    "nfr_coverage",
    "feasibility_signal",
    "provenance",
]
Severity = Literal["low", "medium", "high", "critical"]
Origin = Literal["rule", "ai"]
FindingStatus = Literal["open", "accepted", "dismissed", "applied"]
NfrCategory = Literal[
    "security",
    "performance",
    "availability",
    "accessibility",
    "privacy",
    "backup",
    "audit_trail",
    "device_support",
]


class SemanticFinding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Criterion
    severity: Severity
    evidence: Annotated[str, StringConstraints(min_length=1, max_length=4000)]
    suggestion: RequirementText
    confidence: Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]
    ears_rewrite: RequirementText | None = None


class SemanticAuditOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    findings: list[SemanticFinding] = Field(max_length=18)


class NfrRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: NfrCategory
    gap: RequirementText
    suggestion: RequirementText
    provenance: Literal["recommendation"] = "recommendation"


class ProjectNfrOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[NfrRecommendation] = Field(max_length=8)

    @model_validator(mode="after")
    def unique_categories(self):
        if len({item.category for item in self.items}) != len(self.items):
            raise ValueError("Report each NFR category at most once.")
        return self


class RunAuditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Without a selected version, run the project-wide NFR pass.
    requirement_version_id: uuid.UUID | None = None


class FindingDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["accept", "dismiss", "apply_rewrite"]
    reason: RequirementText | None = None

    @model_validator(mode="after")
    def require_dismiss_reason(self):
        if self.decision == "dismiss" and not self.reason:
            raise ValueError("Provide a reason to dismiss the finding.")
        return self


class FindingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    requirement_id: uuid.UUID
    requirement_key: str
    requirement_version_id: uuid.UUID
    version_number: int
    is_current: bool
    type: str
    severity: Severity
    origin: Origin
    status: FindingStatus
    evidence: str | None
    suggestion: str | None
    confidence: float | None
    ears_rewrite: str | None
    execution_id: uuid.UUID | None
    decision_reason: str | None
    decided_by_id: uuid.UUID | None
    decided_at: datetime | None
    applied_version_id: uuid.UUID | None
    created_at: datetime


class FindingDecisionResponse(BaseModel):
    finding: FindingResponse
    new_version: RequirementVersionResponse | None = None


class RuleBreakdown(BaseModel):
    criterion: Criterion
    weight: int
    checked: int
    passed: int


class AuditQuality(BaseModel):
    requirement_count: int
    score: int | None
    breakdown: list[RuleBreakdown]


class ProjectNfrRecommendation(BaseModel):
    id: uuid.UUID
    recommendation: NfrRecommendation


class AuditSummary(BaseModel):
    quality: AuditQuality
    nfr_execution_id: uuid.UUID | None
    recommendations: list[ProjectNfrRecommendation]


class AuditRunResponse(BaseModel):
    execution_id: uuid.UUID
    new_findings: int = 0
    new_rule_findings: int = 0
    discarded_findings: int = 0
    recommendations: list[ProjectNfrRecommendation] = Field(default_factory=list)


class RuleRunResponse(BaseModel):
    new_findings: int
