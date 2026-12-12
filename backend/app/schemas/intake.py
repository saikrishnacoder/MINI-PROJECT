"""Request and response bodies for intake extraction and suggestion review."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.ai import RunTaskResponse, SuggestionResponse
from app.schemas.requirements import RequirementResponse, RequirementText


class IntakeRequest(BaseModel):
    """Body of POST /projects/{project_id}/intake."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    text: str = Field(min_length=1, max_length=20000)


class IntakeResponse(RunTaskResponse):
    """The extraction run, its checked output and the suggestions it stored."""


class AcceptSuggestionRequest(BaseModel):
    """Body of the accept action; omit ``text`` to accept the candidate unchanged."""

    model_config = ConfigDict(extra="forbid")

    text: RequirementText | None = None
    rationale: RequirementText | None = None


class ResolveQuestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: RequirementText


class AcceptSuggestionResponse(BaseModel):
    """The created requirement and the suggestion it came from."""

    requirement: RequirementResponse
    suggestion: SuggestionResponse
