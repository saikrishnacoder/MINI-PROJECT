"""The only place that speaks to an LLM provider.

``complete`` is the transport: one system/user pair in, raw text out. Retries
cover timeouts and 5xx responses only; a 4xx is a configuration error and is
raised at once.
"""

import re
from typing import Any

import httpx
from tenacity import Retrying, retry_if_exception, stop_after_attempt, wait_exponential

from app.ai import fake_client
from app.config import Settings, get_settings

OPENAI_BASE = "https://api.openai.com/v1"
ANTHROPIC_BASE = "https://api.anthropic.com"
ANTHROPIC_VERSION = "2023-06-01"
_JSON_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


class AIProviderError(RuntimeError):
    """The provider could not be configured or reached."""


def _retryable(exc: BaseException) -> bool:
    if isinstance(exc, httpx.TimeoutException):
        return True
    return isinstance(exc, httpx.HTTPStatusError) and 500 <= exc.response.status_code < 600


def _with_retry(call: Any) -> httpx.Response:
    retrying = Retrying(
        stop=stop_after_attempt(2),
        wait=wait_exponential(multiplier=0.5, max=4),
        retry=retry_if_exception(_retryable),
        reraise=True,
    )
    return retrying(call)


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


def _post(url: str, *, headers: dict[str, str], payload: dict[str, Any], timeout: float) -> dict:
    def call() -> httpx.Response:
        response = httpx.post(url, headers=headers, json=payload, timeout=timeout)
        response.raise_for_status()
        return response

    return _with_retry(call).json()


def _call_openai(
    settings: Settings, system: str, user: str, temperature: float, timeout: float
) -> str:
    base = settings.llm_base_url.rstrip("/") if settings.llm_base_url else OPENAI_BASE
    data = _post(
        f"{base}/chat/completions",
        headers={
            "Authorization": f"Bearer {_require_key(settings)}",
            "Content-Type": "application/json",
        },
        payload={
            "model": _require_model(settings),
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        },
        timeout=timeout,
    )
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise AIProviderError("Provider response did not contain a message.") from exc


def _call_anthropic(
    settings: Settings, system: str, user: str, temperature: float, timeout: float
) -> str:
    base = settings.llm_base_url.rstrip("/") if settings.llm_base_url else ANTHROPIC_BASE
    data = _post(
        f"{base}/v1/messages",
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
        return "".join(block["text"] for block in data["content"] if block.get("type") == "text")
    except (KeyError, TypeError) as exc:
        raise AIProviderError("Provider response did not contain text content.") from exc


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
    if settings.llm_provider == "openai":
        return _call_openai(settings, system, user, temperature, limit)
    if settings.llm_provider == "anthropic":
        return _call_anthropic(settings, system, user, temperature, limit)
    raise AIProviderError(
        f"Unknown LLM_PROVIDER '{settings.llm_provider}'. Use fake, openai or anthropic."
    )


def model_name(settings: Settings | None = None) -> str:
    """The model recorded on an execution row, taken from config."""
    resolved = settings or get_settings()
    if resolved.llm_provider == "fake":
        return "fake"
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
