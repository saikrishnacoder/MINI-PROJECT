"""The AI harness: redaction, prompt loading, fake provider and the runner."""

import hashlib
import json
import uuid

import httpx
import pytest
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import client as provider_client
from app.ai.client import AIProviderError, AIProviderRateLimit, complete, strip_fences
from app.ai.fake_client import FakeClient
from app.ai.prompts import PromptError, list_prompts, load_prompt
from app.ai.redact import EMAIL, PHONE, SECRET, redact, redact_obj
from app.ai.runner import AIDisabled, AIResponseError, PromptTooLarge, run_task
from app.config import Settings
from app.models.ai import AIExecution, AISuggestion
from app.models.users import Project, User

VALID = '{"items": [{"title": "Checkout must accept cards", "detail": "From the context."}]}'
INVALID = "Sure, here is the JSON you asked for."
SAMPLE_TOKEN = "ghp_" + "a" * 36


class SmokeItem(BaseModel):
    title: str
    detail: str


class SmokeOutput(BaseModel):
    items: list[SmokeItem] = Field(default_factory=list)


@pytest.fixture
def project(db_session: Session) -> Project:
    """A committed project with AI enabled, owned by a fresh user."""
    user = User(
        email=f"ai-{uuid.uuid4().hex}@example.com",
        hashed_password="not-a-real-hash",
        full_name="AI tester",
    )
    db_session.add(user)
    db_session.flush()
    record = Project(owner_id=user.id, title="Checkout rewrite", ai_enabled=True)
    db_session.add(record)
    db_session.flush()
    return record


def _count(session: Session, model: type) -> int:
    return len(session.execute(select(model)).scalars().all())


def get_settings_with(*, provider: str, key: str, model: str) -> Settings:
    """Build settings directly, bypassing the cached environment loader."""
    return Settings(
        database_url="postgresql+psycopg://unused:unused@127.0.0.1:5432/unused",
        jwt_secret="test-secret-for-settings-only",
        environment="test",
        llm_provider=provider,
        llm_api_key=key,
        llm_model=model,
    )


# --- redaction -------------------------------------------------------------


def test_redact_masks_keys_emails_and_phones() -> None:
    text = (
        "Contact ada@example.com or +44 7700 900123. "
        f"token {SAMPLE_TOKEN} and api_key: abcd1234efgh5678. "
        "password=hunter2s3cret"
    )
    masked = redact(text)
    assert "ada@example.com" not in masked
    assert "+44 7700 900123" not in masked
    assert SAMPLE_TOKEN not in masked
    assert "abcd1234efgh5678" not in masked
    assert "hunter2s3cret" not in masked
    assert EMAIL in masked and PHONE in masked and SECRET in masked


def test_redact_keeps_numbers_that_are_not_phone_numbers() -> None:
    assert redact("Version 2 covers 12000 records") == "Version 2 covers 12000 records"


def test_redact_obj_walks_nested_structures() -> None:
    source = {"owner": {"email": "grace@example.com"}, "notes": ["call +1 415 555 2671"]}
    masked = redact_obj(source)
    assert masked == {"owner": {"email": "[EMAIL]"}, "notes": ["call [PHONE]"]}
    assert source["owner"]["email"] == "grace@example.com"


# --- prompts ---------------------------------------------------------------


def test_smoke_prompt_header_and_blocks_parse() -> None:
    prompt = load_prompt("smoke_test")
    assert prompt.task == "smoke_test"
    assert prompt.version == 1
    assert prompt.version_label == "v1"
    assert prompt.temperature == 0.0
    assert "JSON" in prompt.system
    assert "{{context}}" not in prompt.render(project_title="P", context="{}")
    assert ("smoke_test", 1) in list_prompts()


def test_unknown_prompt_task_raises() -> None:
    with pytest.raises(PromptError):
        load_prompt("no_such_task")


# --- provider client -------------------------------------------------------


def test_strip_fences_removes_markdown_wrapping() -> None:
    assert strip_fences('```json\n{"a": 1}\n```') == '{"a": 1}'


def test_groq_uses_gpt_oss_json_over_the_existing_client(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings_with(provider="groq", key="", model="ignored")
    settings.groq_api_key = "benchmark-placeholder"
    monkeypatch.setattr(provider_client, "get_settings", lambda: settings)

    def respond(url, *, headers, json, timeout):
        assert url == "https://api.groq.com/openai/v1/chat/completions"
        assert headers["Authorization"] == "Bearer benchmark-placeholder"
        assert json["model"] == "openai/gpt-oss-20b"
        assert json["response_format"] == {"type": "json_object"}
        assert json["include_reasoning"] is False
        assert json["messages"][1]["content"] == "Synthetic test"
        assert timeout == 2
        return httpx.Response(
            200,
            request=httpx.Request("POST", url),
            json={"choices": [{"message": {"content": VALID}}]},
        )

    monkeypatch.setattr(provider_client.httpx, "post", respond)
    client = provider_client.get_client("smoke_test")
    assert client.model == "openai/gpt-oss-20b"
    assert client.complete("Return JSON", "Synthetic test", 0, 2) == VALID


def test_groq_rate_limit_retains_retry_after(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings_with(provider="groq", key="", model="")
    settings.groq_api_key = "benchmark-placeholder"
    monkeypatch.setattr(provider_client, "get_settings", lambda: settings)

    def limited(url, **_):
        return httpx.Response(429, request=httpx.Request("POST", url), headers={"retry-after": "7"})

    monkeypatch.setattr(provider_client.httpx, "post", limited)
    with pytest.raises(AIProviderRateLimit) as error:
        complete("Return JSON", "Synthetic test")
    assert error.value.retry_after == 7


def test_groq_key_is_required_and_redacted(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings_with(provider="groq", key="unrelated-provider-key", model="")
    settings.groq_api_key = ""
    monkeypatch.setattr(provider_client, "get_settings", lambda: settings)
    with pytest.raises(AIProviderError, match="GROQ_API_KEY"):
        complete("Return JSON", "Synthetic test")
    assert redact("Use gsk_" + "a" * 32) == f"Use {SECRET}"


def test_gemini_uses_dedicated_key_and_json_transport(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings_with(provider="gemini", key="unrelated-key", model="")
    settings.gemini_api_key = "synthetic-gemini-key"
    settings.llm_base_url = "https://unrelated.example"
    monkeypatch.setattr(provider_client, "get_settings", lambda: settings)

    def respond(url, *, headers, json, timeout):
        assert url == "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
        assert headers["Authorization"] == "Bearer synthetic-gemini-key"
        assert json["model"] == "gemini-3.1-flash-lite"
        assert json["response_format"] == {"type": "json_object"}
        assert "include_reasoning" not in json
        return httpx.Response(
            200,
            request=httpx.Request("POST", url),
            json={"choices": [{"message": {"content": VALID}}]},
        )

    monkeypatch.setattr(provider_client.httpx, "post", respond)
    client = provider_client.get_client("smoke_test")
    assert client.model == "gemini-3.1-flash-lite"
    assert client.complete("Return JSON", "Synthetic test", 0, 2) == VALID
    assert redact("Use AQ." + "a" * 50) == f"Use {SECRET}"


def test_fake_provider_needs_no_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "fake")
    from app.config import get_settings

    get_settings.cache_clear()
    try:
        assert '{"items"' in complete("system", "user")
    finally:
        get_settings.cache_clear()


def test_openai_provider_without_key_fails_clearly(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("LLM_API_KEY", "")
    monkeypatch.setenv("LLM_MODEL", "a-model-from-env")
    from app.config import get_settings

    get_settings.cache_clear()
    try:
        with pytest.raises(AIProviderError, match="LLM_API_KEY"):
            provider_client._call_openai(get_settings(), "s", "u", 0.0, 1.0)
    finally:
        get_settings.cache_clear()


def _status_error(status: int) -> httpx.HTTPStatusError:
    request = httpx.Request("POST", "https://example.invalid/v1/chat/completions")
    response = httpx.Response(status, request=request)
    return httpx.HTTPStatusError(f"{status}", request=request, response=response)


def test_5xx_is_retried_once_then_succeeds(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[int] = []

    def fake_post(*args: object, **kwargs: object) -> httpx.Response:
        calls.append(1)
        if len(calls) == 1:
            raise _status_error(503)
        request = httpx.Request("POST", "https://example.invalid/v1/chat/completions")
        return httpx.Response(
            200,
            request=request,
            json={"choices": [{"message": {"content": "ok"}}]},
        )

    monkeypatch.setattr(provider_client.httpx, "post", fake_post)
    settings = get_settings_with(provider="openai", key="placeholder", model="m")
    assert provider_client._call_openai(settings, "s", "u", 0.0, 1.0) == "ok"
    assert len(calls) == 2


def test_5xx_gives_up_after_two_attempts(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[int] = []

    def always_503(*args: object, **kwargs: object) -> httpx.Response:
        calls.append(1)
        raise _status_error(502)

    monkeypatch.setattr(provider_client.httpx, "post", always_503)
    settings = get_settings_with(provider="openai", key="placeholder", model="m")
    with pytest.raises(AIProviderError, match="HTTP 502"):
        provider_client._call_openai(settings, "s", "u", 0.0, 1.0)
    assert len(calls) == 2


def test_4xx_is_not_retried(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[int] = []

    def refuse(*args: object, **kwargs: object) -> httpx.Response:
        calls.append(1)
        raise _status_error(401)

    monkeypatch.setattr(provider_client.httpx, "post", refuse)
    settings = get_settings_with(provider="openai", key="placeholder", model="m")
    with pytest.raises(AIProviderError, match="refused access"):
        provider_client._call_openai(settings, "s", "u", 0.0, 1.0)
    assert len(calls) == 1


def test_timeout_is_retried(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[float] = []

    def slow_then_ok(*args: object, timeout: float, **kwargs: object) -> httpx.Response:
        calls.append(timeout)
        if len(calls) == 1:
            raise httpx.ReadTimeout("too slow")
        request = httpx.Request("POST", "https://example.invalid/v1/chat/completions")
        return httpx.Response(
            200, request=request, json={"choices": [{"message": {"content": "ok"}}]}
        )

    monkeypatch.setattr(provider_client.httpx, "post", slow_then_ok)
    settings = get_settings_with(provider="openai", key="placeholder", model="m")
    assert provider_client._call_openai(settings, "s", "u", 0.0, 1.0) == "ok"
    first, retry = calls
    assert first == 1.0
    assert 0 < retry < first


def test_retry_wait_cannot_exhaust_provider_timeout_budget(monkeypatch):
    calls = []

    def time_out(*args, timeout, **kwargs):
        calls.append(timeout)
        raise httpx.ReadTimeout("Synthetic timeout")

    monkeypatch.setattr(provider_client.httpx, "post", time_out)
    settings = get_settings_with(provider="openai", key="synthetic", model="m")
    with pytest.raises(provider_client.AIProviderTimeout):
        provider_client._call_openai(settings, "s", "u", 0.0, 0.1)
    assert calls == [0.1]


@pytest.mark.parametrize("provider", ["openai", "anthropic", "gemini", "groq"])
@pytest.mark.parametrize(
    "failure,attempts,message",
    [
        ("connection", 1, "could not reach"),
        ("timeout", 2, "timed out"),
        ("bad gateway", 2, "HTTP 502"),
        ("rate limit", 1, "rate limit"),
        ("unavailable", 1, "HTTP 503"),
        ("malformed response", 1, "invalid JSON"),
    ],
)
def test_provider_failures_are_normalized(monkeypatch, provider, failure, attempts, message):
    settings = get_settings_with(provider=provider, key="synthetic-key", model="test-model")
    settings.gemini_api_key = settings.groq_api_key = "synthetic-key"
    monkeypatch.setattr(provider_client, "get_settings", lambda: settings)
    calls = 0

    def fail(url, **_):
        nonlocal calls
        calls += 1
        request = httpx.Request("POST", url)
        if failure == "connection":
            raise httpx.ConnectError("synthetic private transport detail", request=request)
        if failure == "timeout":
            raise httpx.ReadTimeout("synthetic private transport detail", request=request)
        if failure == "malformed response":
            return httpx.Response(200, text="synthetic private transport detail", request=request)
        status, headers = {
            "bad gateway": (502, {}),
            "rate limit": (429, {"Retry-After": "0"}),
            "unavailable": (503, {"Retry-After": "17"}),
        }[failure]
        return httpx.Response(
            status, request=request, headers=headers, text="synthetic private transport detail"
        )

    monkeypatch.setattr(provider_client.httpx, "post", fail)
    with pytest.raises(AIProviderError, match=message) as error:
        complete("system", "user")
    assert calls == attempts
    assert "private transport detail" not in str(error.value)
    if failure == "rate limit":
        assert isinstance(error.value, AIProviderRateLimit)
        assert error.value.retry_after == 0
        assert error.value.retry_after_header == "0"
    elif failure == "timeout":
        assert isinstance(error.value, provider_client.AIProviderTimeout)
    elif failure == "unavailable":
        assert error.value.retry_after_header == "17"


def test_openai_provider_requires_model_from_config(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("LLM_API_KEY", "placeholder")
    monkeypatch.setenv("LLM_MODEL", "")
    from app.config import get_settings

    get_settings.cache_clear()
    try:
        with pytest.raises(AIProviderError, match="LLM_MODEL"):
            provider_client._call_openai(get_settings(), "s", "u", 0.0, 1.0)
    finally:
        get_settings.cache_clear()


# --- runner ----------------------------------------------------------------


def test_dummy_task_writes_one_execution_and_one_suggestion(
    db_session: Session, project: Project
) -> None:
    fake = FakeClient(task="smoke_test")
    result = run_task(
        "smoke_test",
        project,
        {"stakeholders": [{"name": "Ada", "email": "ada@example.com"}]},
        SmokeOutput,
        session=db_session,
        client=fake,
    )

    executions = db_session.execute(select(AIExecution)).scalars().all()
    suggestions = db_session.execute(select(AISuggestion)).scalars().all()
    assert len(executions) == 1
    assert len(suggestions) == 1

    execution = executions[0]
    assert result.execution_id == execution.id
    assert execution.project_id == project.id
    assert execution.task == "smoke_test"
    assert execution.prompt_version == "v1"
    assert execution.model == "fake"
    assert execution.output == result.output.model_dump(mode="json")
    assert suggestions[0].execution_id == execution.id
    assert suggestions[0].status == "pending"
    assert suggestions[0].project_id == project.id
    assert result.suggestion_ids == (suggestions[0].id,)


def test_execution_input_hash_matches_the_redacted_prompt(
    db_session: Session, project: Project
) -> None:
    fake = FakeClient(task="smoke_test")
    run_task("smoke_test", project, {}, SmokeOutput, session=db_session, client=fake)
    execution = db_session.execute(select(AIExecution)).scalar_one()
    call = fake.calls[0]
    expected = hashlib.sha256(f"{call['system']}\n\n{call['user']}".encode()).hexdigest()
    assert execution.input_hash == expected


def test_redaction_is_applied_before_the_provider_call(
    db_session: Session, project: Project
) -> None:
    fake = FakeClient(task="smoke_test")
    project.title = "Project for private-owner@example.org"
    run_task(
        "smoke_test",
        project,
        {
            "owner_email": "ada@example.com",
            "phone": "+44 7700 900123",
            "token": SAMPLE_TOKEN,
        },
        SmokeOutput,
        session=db_session,
        client=fake,
    )
    sent = str(fake.calls[0]["user"])
    assert "ada@example.com" not in sent
    assert "private-owner@example.org" not in sent
    assert "Project for [EMAIL]" in sent
    assert "7700 900123" not in sent
    assert SAMPLE_TOKEN not in sent
    assert "[EMAIL]" in sent


def test_invalid_json_then_valid_json_retries_once(db_session: Session, project: Project) -> None:
    fake = FakeClient(task="smoke_test", responses=[INVALID, VALID])
    result = run_task("smoke_test", project, {}, SmokeOutput, session=db_session, client=fake)

    assert len(fake.calls) == 2
    assert "Validation error" in str(fake.calls[1]["user"])
    assert result.output.items[0].title == "Checkout must accept cards"
    assert _count(db_session, AIExecution) == 1

    execution = db_session.execute(select(AIExecution)).scalar_one()
    second = fake.calls[1]
    expected = hashlib.sha256(f"{second['system']}\n\n{second['user']}".encode()).hexdigest()
    assert execution.input_hash == expected


def test_invalid_json_twice_raises_and_writes_nothing(
    db_session: Session, project: Project
) -> None:
    fake = FakeClient(task="smoke_test", responses=[INVALID, INVALID])
    with pytest.raises(AIResponseError):
        run_task("smoke_test", project, {}, SmokeOutput, session=db_session, client=fake)

    assert len(fake.calls) == 2
    assert _count(db_session, AIExecution) == 0
    assert _count(db_session, AISuggestion) == 0


def test_schema_violation_counts_as_invalid_json(db_session: Session, project: Project) -> None:
    fake = FakeClient(task="smoke_test", responses=['{"items": [{"title": 42}]}', VALID])
    result = run_task("smoke_test", project, {}, SmokeOutput, session=db_session, client=fake)
    assert len(fake.calls) == 2
    assert result.output.items


def test_ai_disabled_refuses_before_calling_the_provider(
    db_session: Session, project: Project
) -> None:
    project.ai_enabled = False
    db_session.flush()
    fake = FakeClient(task="smoke_test")
    with pytest.raises(AIDisabled, match=str(project.id)):
        run_task("smoke_test", project, {}, SmokeOutput, session=db_session, client=fake)

    assert fake.calls == []
    assert _count(db_session, AIExecution) == 0


def test_oversized_prompt_is_rejected(
    db_session: Session, project: Project, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("LLM_MAX_PROMPT_CHARS", "100")
    from app.config import get_settings

    get_settings.cache_clear()
    try:
        with pytest.raises(PromptTooLarge):
            run_task(
                "smoke_test",
                project,
                {"notes": "x" * 500},
                SmokeOutput,
                session=db_session,
                client=FakeClient(task="smoke_test"),
            )
    finally:
        get_settings.cache_clear()


def test_fake_audit_reads_target_when_peers_come_first():
    context = {"peers": [{"text": "Respond easily."}], "target": {"text": "Respond quickly."}}
    reply = FakeClient(task="audit_requirement").complete("", json.dumps(context))
    assert json.loads(reply)["findings"][0]["evidence"] == "quickly"
