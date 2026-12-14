"""Clickable screen models and their approved-scope links."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_serializer, model_validator

from app.schemas.architecture import Detail, Label


class PrototypeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID
    label: Label
    kind: Literal["text", "email", "number", "date"] = "text"
    required: bool = False


class PrototypeAction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID
    label: Label
    target_screen_id: uuid.UUID


class PrototypeScreen(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID
    title: Label
    body: Detail | None = None
    component_ids: list[uuid.UUID] = Field(default_factory=list, max_length=100)
    requirement_version_ids: list[uuid.UUID] = Field(default_factory=list, max_length=1000)
    inputs: list[PrototypeInput] = Field(default_factory=list, max_length=8)
    actions: list[PrototypeAction] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def check_unique_items(self):
        for ids in (
            self.component_ids,
            self.requirement_version_ids,
            [item.id for item in self.inputs],
            [item.id for item in self.actions],
        ):
            if len(ids) != len(set(ids)):
                raise ValueError("A screen cannot contain duplicate links, inputs or actions.")
        return self


class PrototypeModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start_screen_id: uuid.UUID
    screens: list[PrototypeScreen] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def check_navigation(self):
        screen_ids = {screen.id for screen in self.screens}
        if len(screen_ids) != len(self.screens) or self.start_screen_id not in screen_ids:
            raise ValueError("Each screen needs a unique ID and the start screen must exist.")
        if any(
            action.target_screen_id not in screen_ids
            for screen in self.screens
            for action in screen.actions
        ):
            raise ValueError("Each action must lead to a screen in this prototype.")
        return self


class SavePrototype(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_revision: int = Field(ge=0)
    model: PrototypeModel


class PrototypeResponse(BaseModel):
    architecture_revision_id: uuid.UUID
    baseline_id: uuid.UUID
    revision: int
    model: PrototypeModel


class ReportPrototypeIssue(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prototype_revision: int = Field(ge=0)
    screen_id: uuid.UUID
    title: Label
    description: Detail


class PrototypeIssueSummary(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    architecture_revision_id: uuid.UUID
    baseline_id: uuid.UUID
    prototype_revision: int
    screen_id: uuid.UUID
    screen_title: str
    requirement_version_ids: list[uuid.UUID]
    component_ids: list[uuid.UUID]
    created_at: datetime
    change_id: uuid.UUID | None
    guest_feedback: bool = False

    @model_serializer(mode="wrap")
    def omit_member_source(self, handler):
        result = handler(self)
        if not self.guest_feedback:
            result.pop("guest_feedback", None)
        return result


class CreatePrototypeShare(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prototype_revision: int = Field(ge=1)


class PrototypeShareSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    prototype_revision: int
    expires_at: datetime


class OpenPrototypeShare(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: uuid.UUID


class GuestPrototypeFeedback(OpenPrototypeShare):
    screen_id: uuid.UUID
    title: Label
    description: Detail


class SharedPrototypeScreen(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: Label
    body: Detail | None
    inputs: list[PrototypeInput]
    actions: list[PrototypeAction]


class SharedPrototype(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    start_screen_id: uuid.UUID
    screens: list[SharedPrototypeScreen]


class RecordPrototypeRetest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    architecture_revision_id: uuid.UUID
    prototype_revision: int = Field(ge=0)
    screen_path: list[uuid.UUID] = Field(min_length=1, max_length=1000)
    outcome: Literal["passed", "failed"]
    note: Detail | None = None


class PrototypeRetestSummary(RecordPrototypeRetest):
    model_config = ConfigDict(from_attributes=True)

    tested_by_id: uuid.UUID
    created_at: datetime


class PrototypeIssueState(PrototypeIssueSummary):
    result_baseline_id: uuid.UUID | None = None
    latest_retest: PrototypeRetestSummary | None = None


class PrototypeIssueDetail(PrototypeIssueState):
    model: PrototypeModel
