"""The only place that speaks to an LLM provider.

``complete`` takes one system/user pair and returns text. The transport retries
timeouts and 5xx responses once unless the provider supplies Retry-After.
"""

import re
from collections.abc import Callable
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from math import ceil
from typing import Any

import httpx
from tenacity import (
    RetryCallState,
    Retrying,
    retry_if_exception,
    stop_after_attempt,
    stop_before_delay,
    wait_exponential,
)

from app.ai import fake_client
from app.config import Settings, get_settings

OPENAI_BASE = "https://api.openai.com/v1"
GROQ_BASE = "https://api.groq.com/openai/v1"
GROQ_MODEL = "openai/gpt-oss-20b"
GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai"
GEMINI_MODEL = "gemini-3.1-flash-lite"
ANTHROPIC_BASE = "https://api.anthropic.com"
ANTHROPIC_VERSION = "2023-06-01"
_JSON_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


class AIProviderError(RuntimeError):
    """The provider could not complete the request."""

    def __init__(self, message: str, *, retry_after_header: str | None = None):
        self.retry_after_header = retry_after_header
        super().__init__(message)


class AIProviderTimeout(AIProviderError):
    """The provider did not respond in time."""


class AIProviderRateLimit(AIProviderError):
    def __init__(self, retry_after: int, provider: str, *, retry_after_header: str | None = None):
        self.retry_after = retry_after
        super().__init__(
            f"{provider} rate limit reached. Try again in {retry_after} seconds.",
            retry_after_header=retry_after_header or str(retry_after),
        )


def _retry_delay(header: str) -> int | None:
    if not header.isascii() or not header.isprintable():
        return None
    try:
        if header.isdecimal():
            return int(header)
        retry_at = parsedate_to_datetime(header)
        if retry_at.tzinfo is None:
            retry_at = retry_at.replace(tzinfo=UTC)
        return max(0, ceil((retry_at - datetime.now(UTC)).total_seconds()))
    except (ValueError, OverflowError):
        return None


def _retryable(exc: BaseException) -> bool:
    if isinstance(exc, httpx.TimeoutException):
        return True
    return (
        isinstance(exc, httpx.HTTPStatusError)
        and 500 <= exc.response.status_code < 600
        and _retry_delay(exc.response.headers.get("Retry-After", "").strip()) is None
    )


def _with_retry(call: Callable[[float], httpx.Response], timeout: float) -> httpx.Response:
    remaining = timeout

    def cap_retry_timeout(state: RetryCallState) -> None:
        nonlocal remaining
        remaining = timeout - (state.seconds_since_start or 0) - state.upcoming_sleep

    retrying = Retrying(
        stop=stop_after_attempt(2) | stop_before_delay(timeout),
        wait=wait_exponential(multiplier=0.5, max=4),
        retry=retry_if_exception(_retryable),
        before_sleep=cap_retry_timeout,
        reraise=True,
    )
    return retrying(lambda: call(remaining))


def _require_key(settings: Settings) -> str:
    if not settings.llm_api_key:
        raise AIProviderError(f"LLM_API_KEY is not set for provider '{settings.llm_provider}'.")
    return settings.llm_api_key


def _require_model(settings: Settings) -> str:
    if not settings.llm_model:
        raise AIProviderError(
            f"LLM_MODEL is not set for provider '{settings.llm_provider}'. "
            "Set it in the environment; it is never chosen in code."
        )
    return settings.llm_model


def _post(
    url: str, *, provider: str, headers: dict[str, str], payload: dict[str, Any], timeout: float
) -> dict:
    def call(attempt_timeout: float) -> httpx.Response:
        response = httpx.post(url, headers=headers, json=payload, timeout=attempt_timeout)
        response.raise_for_status()
        return response

    try:
        data = _with_retry(call, timeout).json()
    except httpx.TimeoutException:
        raise AIProviderTimeout(f"{provider} timed out. Try again shortly.") from None
    except httpx.RequestError:
        raise AIProviderError(f"Tenor could not reach {provider}.") from None
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        header = exc.response.headers.get("Retry-After", "").strip()
        delay = _retry_delay(header)
        retry_after = header if delay is not None else None
        if status == 429:
            raise AIProviderRateLimit(
                delay if delay is not None else 60, provider, retry_after_header=retry_after
            ) from None
        if status in {408, 504}:
            raise AIProviderTimeout(
                f"{provider} timed out. Try again shortly.", retry_after_header=retry_after
            ) from None
        detail = (
            f"{provider} refused access. Check the backend API key and model access."
            if status in {401, 403}
            else f"{provider} returned HTTP {status}."
        )
        raise AIProviderError(detail, retry_after_header=retry_after) from None
    except ValueError:
        raise AIProviderError(f"{provider} returned invalid JSON.") from None
    if not isinstance(data, dict):
        raise AIProviderError(f"{provider} returned an invalid response.")
    return data


def _call_openai(
    settings: Settings, system: str, user: str, temperature: float, timeout: float
) -> str:
    provider = settings.llm_provider
    if provider == "groq":
        label = "Groq"
        base = GROQ_BASE
        key = settings.groq_api_key.strip()
    elif provider == "gemini":
        label = "Gemini"
        base = GEMINI_BASE
        key = settings.gemini_api_key.strip()
    else:
        label = "OpenAI"
        base = settings.llm_base_url.rstrip("/") or OPENAI_BASE
        key = _require_key(settings)
    if not key:
        raise AIProviderError(f"Set {provider.upper()}_API_KEY in Tenor's backend environment.")
    payload = {
        "model": _require_model(settings) if provider == "openai" else model_name(settings),
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    if provider in {"gemini", "groq"}:
        payload.update(
            response_format={"type": "json_object"},
            reasoning_effort="minimal" if provider == "gemini" else "low",
        )
    if provider == "groq":
        payload["include_reasoning"] = False
    data = _post(
        f"{base}/chat/completions",
        provider=label,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        payload=payload,
        timeout=timeout,
    )
    try:
        content = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise AIProviderError("Provider response did not contain a message.") from exc
    if not isinstance(content, str) or not content.strip():
        raise AIProviderError("Provider response did not contain text.")
    return content


def _call_anthropic(
    settings: Settings, system: str, user: str, temperature: float, timeout: float
) -> str:
    base = settings.llm_base_url.rstrip("/") if settings.llm_base_url else ANTHROPIC_BASE
    data = _post(
        f"{base}/v1/messages",
        provider="Anthropic",
        headers={
            "x-api-key": _require_key(settings),
            "anthropic-version": ANTHROPIC_VERSION,
            "Content-Type": "application/json",
        },
        payload={
            "model": _require_model(settings),
            "max_tokens": 4096,
            "temperature": temperature,
            "system": system,
            "messages": [{"role": "user", "content": user}],
        },
        timeout=timeout,
    )
    try:
        content = "".join(block["text"] for block in data["content"] if block["type"] == "text")
    except (KeyError, TypeError):
        raise AIProviderError("Provider response did not contain text content.") from None
    if not content.strip():
        raise AIProviderError("Provider response did not contain text content.")
    return content


def complete(
    system: str,
    user: str,
    temperature: float = 0.0,
    timeout: float | None = None,
) -> str:
    """Send one prompt to the configured provider and return its raw text."""
    settings = get_settings()
    limit = timeout if timeout is not None else settings.llm_timeout_seconds

    if settings.llm_provider == "fake":
        return fake_client.complete(system, user, temperature, limit)
    if settings.llm_provider in {"openai", "groq", "gemini"}:
        return _call_openai(settings, system, user, temperature, limit)
    if settings.llm_provider == "anthropic":
        return _call_anthropic(settings, system, user, temperature, limit)
    raise AIProviderError(
        f"Unknown LLM_PROVIDER '{settings.llm_provider}'. "
        "Use fake, gemini, groq, openai or anthropic."
    )


def model_name(settings: Settings | None = None) -> str:
    """The model recorded on an execution row, taken from config."""
    resolved = settings or get_settings()
    if resolved.llm_provider == "fake":
        return "fake"
    if resolved.llm_provider == "groq":
        return GROQ_MODEL
    if resolved.llm_provider == "gemini":
        return resolved.llm_model.strip() or GEMINI_MODEL
    return resolved.llm_model or f"{resolved.llm_provider}:unset"


def get_client(task: str) -> Any:
    """Return an object with ``complete`` and ``model`` for one task.

    In fake mode the canned response is chosen by task name, so the runner does
    not need to know which provider is in use.
    """
    settings = get_settings()
    if settings.llm_provider == "fake":
        return fake_client.FakeClient(task=task)
    return _ProviderClient(settings)


class _ProviderClient:
    """Binds the configured provider to the runner's client protocol."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self.model = model_name(settings)

    def complete(self, system: str, user: str, temperature: float, timeout: float | None) -> str:
        return complete(system, user, temperature, timeout)


def strip_fences(text: str) -> str:
    """Remove a surrounding markdown code fence, if a model added one."""
    return _JSON_FENCE.sub("", text.strip()).strip()
