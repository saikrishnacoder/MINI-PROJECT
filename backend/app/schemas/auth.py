"""Request and response schemas for authentication."""

import uuid
from collections import Counter
from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field

from app.schemas.common import InputModel


def require_password_diversity(value: str) -> str:
    if len(set(value)) < 4 or max(Counter(value).values()) > len(value) / 2:
        raise ValueError(
            "Use at least 4 different characters and avoid repeating one character "
            "more than half the time"
        )
    return value


NewPassword = Annotated[
    str, Field(min_length=8, max_length=128), AfterValidator(require_password_diversity)
]


class RegisterRequest(InputModel):
    """Body of POST /auth/register."""

    email: EmailStr
    password: NewPassword
    full_name: str | None = Field(default=None, max_length=200)


class LoginRequest(InputModel):
    """Body of POST /auth/login."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    mfa_code: str | None = Field(default=None, max_length=64)


class TokenResponse(BaseModel):
    """The access token handed back by register and login."""

    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    """A user as seen by the API: never the password hash."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email_verified: bool
    email: EmailStr
    full_name: str | None = None


class EmailRequest(InputModel):
    email: EmailStr


class VerifyEmail(EmailRequest):
    password: str = Field(min_length=1, max_length=128)
    code: str = Field(pattern=r"^[0-9]{6}$")


class ConfirmPassword(InputModel):
    password: str = Field(min_length=1, max_length=128)
    mfa_code: str | None = Field(default=None, max_length=64)


class ChangePassword(ConfirmPassword):
    new_password: NewPassword


class ResetPassword(EmailRequest):
    code: str = Field(min_length=1, max_length=64)
    new_password: NewPassword
    mfa_code: str | None = Field(default=None, max_length=64)


class EnableMFA(BaseModel):
    setup: str = Field(max_length=1024)
    code: str = Field(pattern=r"^[0-9]{6}$")


class SessionInfo(BaseModel):
    id: uuid.UUID
    device: str
    current: bool
    created_at: datetime
    expires_at: datetime


class ActivityInfo(BaseModel):
    id: uuid.UUID
    title: str
    device: str
    used_recovery: bool
    created_at: datetime


class SecurityInfo(BaseModel):
    account_id: uuid.UUID
    email_verified: bool
    mfa_enabled: bool
    recovery_codes_left: int
    activity: list[ActivityInfo]
    sessions: list[SessionInfo]
