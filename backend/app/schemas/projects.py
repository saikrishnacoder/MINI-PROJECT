"""Request and response schemas for projects."""

import uuid
from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ProjectCreateRequest(BaseModel):
    """Body of POST /projects."""

    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    budget_limit: Decimal | None = None
    deadline: date | None = None
    ai_enabled: bool = True


class ProjectPatchRequest(BaseModel):
    """Body of PATCH /projects/{project_id}: only the fields present change."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    budget_limit: Decimal | None = None
    deadline: date | None = None
    ai_enabled: bool | None = None


class ProjectResponse(BaseModel):
    """A project as seen by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str | None
    status: str
    budget_limit: Decimal | None
    deadline: date | None
    ai_enabled: bool


class ProjectDetail(ProjectResponse):
    role: str
