"""Account controls are bound to the account displayed when the form opened."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.auth import ActivityInfo, ConfirmPassword


class PrivacyConfirmation(ConfirmPassword):
    model_config = ConfigDict(extra="forbid")
    account_id: UUID


class DeleteAccount(PrivacyConfirmation):
    confirmation: Literal["DELETE"]
    # Every owned project must be acknowledged. Null means archive a solo project.
    successors: dict[UUID, UUID | None]


class Teammate(BaseModel):
    id: UUID
    email: str
    verified: bool


class OwnedProject(BaseModel):
    id: UUID
    title: str
    teammates: list[Teammate]


class DeletionReview(BaseModel):
    account_id: UUID
    email: str
    mfa_enabled: bool
    owned: list[OwnedProject]
    joined_count: int


class ExportSession(BaseModel):
    device: str
    created_at: datetime
    expires_at: datetime


class AccountExport(BaseModel):
    id: UUID
    email: str
    full_name: str | None
    created_at: datetime
    email_verified_at: datetime | None
    mfa_enabled: bool
    recovery_codes_left: int
    saved_map: dict | None
    map_version: int
    sessions: list[ExportSession]
    invitations: list[dict]
    activity: list[ActivityInfo]


class ExportCursor(BaseModel):
    account_id: UUID
    after: str = Field(default="", max_length=128)


class ExportPage(BaseModel):
    records: list[dict]
    next_cursor: str | None
