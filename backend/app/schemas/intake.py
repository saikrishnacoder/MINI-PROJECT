"""Request and response bodies for intake extraction and suggestion review."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.ai import RunTaskResponse, SuggestionResponse
from app.schemas.requirements import RequirementResponse


class IntakeRequest(BaseModel):
    """Body of POST /projects/{project_id}/intake."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=20000)


class IntakeResponse(RunTaskResponse):
    """The extraction run, its checked output and the suggestions it stored."""


class AcceptSuggestionRequest(BaseModel):
    """Body of the accept action; omit ``text`` to accept the candidate unchanged."""

    model_config = ConfigDict(extra="forbid")

    text: str | None = Field(default=None, max_length=4000)


class AcceptSuggestionResponse(BaseModel):
    """The created requirement and the suggestion it came from."""

    requirement: RequirementResponse
    suggestion: SuggestionResponse
