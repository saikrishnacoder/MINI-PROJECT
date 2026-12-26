"""Shared validation for user-supplied request text."""

from typing import Any

from pydantic import BaseModel, field_validator


def reject_nul_characters(value: Any) -> Any:
    if isinstance(value, str):
        if "\0" in value:
            raise ValueError("Text must not contain NUL characters")
    elif isinstance(value, dict):
        for item in value.values():
            reject_nul_characters(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            reject_nul_characters(item)
    return value


class InputModel(BaseModel):
    """Base for request models whose text will be persisted or processed."""

    @field_validator("*", mode="before")
    @classmethod
    def validate_user_text(cls, value: Any) -> Any:
        return reject_nul_characters(value)
