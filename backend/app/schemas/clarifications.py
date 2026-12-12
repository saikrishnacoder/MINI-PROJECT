"""Request and response models for project clarifications."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.requirements import RequirementText

ClarificationStatus = Literal["open", "resolved", "dismissed"]


class ClarificationLink(BaseModel):
    model_config = ConfigDict(extra="forbid")

    requirement_id: uuid.UUID | None


class ClarificationCreate(ClarificationLink):
    requirement_id: uuid.UUID | None = None
    question: RequirementText
    blocking: bool = True


class ClarificationResolve(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: RequirementText


class ClarificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    requirement_id: uuid.UUID | None
    source_suggestion_id: uuid.UUID | None
    question: str
    blocking: bool
    blocking_context: str | None
    status: ClarificationStatus
    answer: str | None
    created_at: datetime
    created_by_id: uuid.UUID | None
    resolved_at: datetime | None
    resolved_by_id: uuid.UUID | None
