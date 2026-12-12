"""Release sign-off and frozen verification evidence."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.architecture import ArchitectureModel
from app.schemas.prototypes import PrototypeModel
from app.schemas.work_plan import PlanRequirement, PlanSource, ReviewText, TaskResponse


class SignOffRelease(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_plan_id: uuid.UUID
    summary: ReviewText


class ReleasePerson(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str | None
    email: str


class ReleasedRequirement(PlanRequirement):
    verified_task_ids: list[uuid.UUID]


class ReleaseSnapshot(BaseModel):
    project_title: str
    source: PlanSource
    baseline_hash: str
    architecture_hash: str
    architecture: ArchitectureModel
    prototype: PrototypeModel
    requirements: list[ReleasedRequirement]
    tasks: list[TaskResponse]
    people: list[ReleasePerson]
    approver: ReleasePerson
    approver_role: str


class ReleaseSummary(BaseModel):
    id: uuid.UUID
    plan_id: uuid.UUID
    number: int
    created_at: datetime
    source: PlanSource
    approver: ReleasePerson


class ReleaseDetail(ReleaseSummary):
    summary: str
    snapshot: ReleaseSnapshot
