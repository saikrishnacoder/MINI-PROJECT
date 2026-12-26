"""Request schema validation that does not require database services."""

import pytest
from pydantic import ValidationError

from app.schemas.architecture import ArchitectureModel
from app.schemas.auth import ChangePassword, RegisterRequest, ResetPassword
from app.schemas.projects import ProjectCreateRequest, ProjectPatchRequest
from app.schemas.requirements import RequirementCreateRequest, RequirementPatchRequest


@pytest.mark.parametrize(
    "model,payload",
    [
        (
            RegisterRequest,
            {"email": "nul-name@example.com", "password": "correct horse", "full_name": "A\0B"},
        ),
        (ProjectCreateRequest, {"title": "Project\0 title"}),
        (ProjectCreateRequest, {"title": "Valid title", "description": "Brief\0 text"}),
        (
            ProjectCreateRequest,
            {
                "title": "Nested text",
                "initial_requirements": [{"text": "Cannot persist\0 this", "type": "functional"}],
            },
        ),
        (ProjectPatchRequest, {"description": "Invalid\0 brief"}),
        (
            RequirementCreateRequest,
            {"text": "Invalid\0 requirement", "type": "functional"},
        ),
        (RequirementPatchRequest, {"expected_version": 1, "text": "Invalid\0 update"}),
        (
            ArchitectureModel,
            {
                "nodes": [
                    {
                        "id": "00000000-0000-0000-0000-000000000001",
                        "name": "NUL\0 component name",
                        "requirement_version_ids": ["00000000-0000-0000-0000-000000000002"],
                        "kind": "service",
                        "responsibility": "Store project data",
                    }
                ]
            },
        ),
    ],
)
def test_request_text_rejects_embedded_nul(model, payload):
    with pytest.raises(ValidationError):
        model.model_validate(payload)


def test_project_titles_reject_whitespace_and_trim_surrounding_space():
    with pytest.raises(ValidationError):
        ProjectCreateRequest.model_validate({"title": " \t\n "})
    with pytest.raises(ValidationError):
        ProjectPatchRequest.model_validate({"title": " \t\n "})

    assert ProjectCreateRequest.model_validate({"title": "  Brief  "}).title == "Brief"
    assert ProjectPatchRequest.model_validate({"title": "  Revised  "}).title == "Revised"


@pytest.mark.parametrize(
    "model,payload",
    [
        (RegisterRequest, {"email": "weak@example.com", "password": "aaaaaaaa"}),
        (
            ChangePassword,
            {"password": "current", "new_password": "aaaaabcd"},
        ),
        (
            ResetPassword,
            {"email": "reset@example.com", "code": "123456", "new_password": "aaaaaaaa"},
        ),
    ],
)
def test_new_passwords_reject_low_diversity_and_repetition(model, payload):
    with pytest.raises(ValidationError):
        model.model_validate(payload)


@pytest.mark.parametrize(
    "model,payload",
    [
        (RegisterRequest, {"email": "valid@example.com", "password": "correct horse battery"}),
        (
            ChangePassword,
            {"password": "current", "new_password": "replacement password"},
        ),
        (
            ResetPassword,
            {
                "email": "valid@example.com",
                "code": "123456",
                "new_password": "replacement password",
            },
        ),
    ],
)
def test_new_passwords_accept_diverse_existing_length_passwords(model, payload):
    model.model_validate(payload)
