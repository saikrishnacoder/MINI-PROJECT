"""Run one registered AI task through nine fixed steps.

1. Refuse the run when the project has ``ai_enabled`` off.
2. Load the newest prompt template for the task and parse its header.
3. Render the user block from the supplied context.
4. Redact credentials and personal data, then enforce the prompt size limit.
5. Hash the exact redacted text that will be sent.
6. Call the provider with retry (timeouts and 5xx only).
7. Parse the reply, validate it against the caller's schema and run the
   caller's optional post-check on the validated object.
8. On invalid JSON, a schema violation or a failed post-check, retry once with
   the error appended.
9. Append one ``ai_executions`` row and one pending ``ai_suggestions`` row per item.

The runner never updates a governed record, and never logs prompt or response
text. A person promotes a suggestion through a service function elsewhere.
"""

import hashlib
import json
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session

from app.ai import client as provider_client
from app.ai.intake import UnsupportedCandidate, verify_candidates
from app.ai.prompts import PromptTemplate, load_prompt
from app.ai.redact import redact, redact_obj
from app.config import get_settings
from app.models.ai import AIExecution, AISuggestion
from app.schemas.ai import ExtractRequirementsOutput
from app.services.clarifications import register_intake_question
from app.services.requirements import lock_project

MAX_CORRECTION_CHARS = 600


class AIDisabled(RuntimeError):
    """The project has AI switched off."""


class AIResponseError(RuntimeError):
    """The model did not return schema-valid JSON, even after one correction."""


class AIOutputRejected(RuntimeError):
    """The validated output failed the caller's post-check, even after one correction."""


class PromptTooLarge(RuntimeError):
    """The rendered prompt exceeds ``LLM_MAX_PROMPT_CHARS``."""


@dataclass(frozen=True)
class RunResult:
    """What the caller gets back: the validated object and where it is logged."""

    execution_id: uuid.UUID
    output: BaseModel
    suggestion_ids: tuple[uuid.UUID, ...]


def _render(prompt: PromptTemplate, project: Any, context: Any) -> tuple[str, str]:
    redacted = redact_obj(context)
    try:
        context_text = json.dumps(
            redacted, indent=2, sort_keys=True, ensure_ascii=False, default=str
        )
    except TypeError:
        context_text = str(redacted)
    user = prompt.render(project_title=redact(project.title), context=context_text)
    return prompt.system, user


def _extract(raw: str, schema: type[BaseModel]) -> BaseModel:
    return schema.model_validate(json.loads(provider_client.strip_fences(raw)))


def _correction(user: str, error: BaseException) -> str:
    detail = redact(str(error).strip().replace("\n", " "))[:MAX_CORRECTION_CHARS]
    return (
        f"{user}\n\n"
        "Your previous reply could not be used. Fix it and return JSON only.\n"
        f"Validation error: {detail}"
    )


def _suggestion_payloads(output: BaseModel) -> list[dict]:
    data = output.model_dump(mode="json")
    items = data.get("items") if isinstance(data, dict) else None
    if isinstance(items, list):
        return [item if isinstance(item, dict) else {"value": item} for item in items]
    return [data]


def run_task(
    task: str,
    project: Any,
    context: Any,
    schema: type[BaseModel],
    *,
    session: Session,
    client: Any | None = None,
    prompt_version: int | None = None,
    timeout: float | None = None,
    post_check: Callable[[BaseModel], None] | None = None,
    before_persist: Callable[[], None] | None = None,
    store_suggestions: bool = True,
    input_metadata: dict | None = None,
) -> RunResult:
    """Execute ``task`` for ``project`` and record the execution and suggestions."""
    if not project.ai_enabled:
        raise AIDisabled(f"AI is disabled for project {project.id}.")

    settings = get_settings()
    prompt = load_prompt(task, prompt_version)
    system, user = _render(prompt, project, context)
    is_intake = task == "extract_requirements"
    source_text = redact(context["text"]) if is_intake else None

    if len(system) + len(user) > settings.llm_max_prompt_chars:
        raise PromptTooLarge(
            f"Rendered prompt is {len(system) + len(user)} characters; "
            f"the limit is {settings.llm_max_prompt_chars}."
        )

    active_client = client if client is not None else provider_client.get_client(task)
    sent = user
    for attempt in (1, 2):
        raw = active_client.complete(system, sent, prompt.temperature, timeout)
        try:
            output = _extract(raw, schema)
            if source_text is not None:
                verify_candidates(ExtractRequirementsOutput.model_validate(output), source_text)
            if post_check is not None:
                post_check(output)
            break
        except (json.JSONDecodeError, ValidationError, UnsupportedCandidate) as exc:
            if attempt == 2:
                if isinstance(exc, UnsupportedCandidate):
                    raise AIOutputRejected(
                        f"Task '{task}' output failed the post-check twice; "
                        f"no rows were written. {exc}"
                    ) from None
                raise AIResponseError(
                    f"Task '{task}' returned invalid JSON twice; no rows were written."
                ) from None
            sent = _correction(user, exc)

    digest = hashlib.sha256(f"{system}\n\n{sent}".encode()).hexdigest()
    output_data = output.model_dump(mode="json")
    if is_intake and not lock_project(session, project.id).ai_enabled:
        raise AIDisabled(f"AI is disabled for project {project.id}.")
    if before_persist is not None:
        before_persist()

    execution = AIExecution(
        project_id=project.id,
        task=task,
        model=active_client.model,
        prompt_version=prompt.version_label,
        input_hash=digest,
        input_refs={
            "task": task,
            "context_keys": sorted(context) if isinstance(context, dict) else [],
            "chars": len(sent),
            **({"source_verified": True} if is_intake else {}),
            **(input_metadata or {}),
        },
        output=output_data,
    )
    session.add(execution)
    session.flush()

    suggestion_ids: list[uuid.UUID] = []
    for payload in _suggestion_payloads(output) if store_suggestions else ():
        suggestion = AISuggestion(
            execution_id=execution.id,
            project_id=project.id,
            target_table=task,
            payload=payload,
            status="pending",
        )
        session.add(suggestion)
        session.flush()
        if is_intake and payload.get("provenance") == "open_question":
            register_intake_question(session, suggestion)
        suggestion_ids.append(suggestion.id)

    return RunResult(
        execution_id=execution.id,
        output=output,
        suggestion_ids=tuple(suggestion_ids),
    )
