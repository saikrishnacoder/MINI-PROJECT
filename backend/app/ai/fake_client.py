"""Canned provider responses for tests, CI and local development.

Selected by ``LLM_PROVIDER=fake``. Responses are keyed by task name so a test
can exercise the whole runner without a network call.
"""

import json
import re
from dataclasses import dataclass, field

CANNED: dict[str, str] = {
    "default": '{"items": [{"title": "Harness self-check", "detail": "Fake provider response."}]}',
    "smoke_test": (
        '{"items": [{"title": "Harness self-check", '
        '"detail": "The AI runner executed the smoke_test task."}]}'
    ),
}

_SENTENCE_END = re.compile(r"(?<=[.!?])\s+")
_JSON_TEXT = re.compile(r'"text"\s*:\s*"((?:[^"\\]|\\.)*)"')
_REQUIREMENT_HINT = re.compile(
    r"\b(should|must|shall|needs? to|has to|will|cannot)\b", re.IGNORECASE
)


def _intake_text(user: str) -> str | None:
    """Pull the intake text back out of the rendered context JSON."""
    match = _JSON_TEXT.search(user)
    if match is None:
        return None
    try:
        return json.loads(f'"{match.group(1)}"')
    except json.JSONDecodeError:
        return None


def _extract_requirements_reply(user: str) -> str | None:
    """Build a deterministic fixture whose quotes really appear in the input.

    This is a test double, not a model: it splits the intake text on sentence
    boundaries and proposes the first sentence as explicit, plus any question
    as an open question. A person still has to accept both.
    """
    text = (_intake_text(user) or "").strip()
    if not text:
        return None
    sentences = [part.strip() for part in _SENTENCE_END.split(text) if part.strip()]
    if not sentences:
        return None

    statements = [part for part in sentences if not part.endswith("?")]
    chosen = next(
        (part for part in statements if _REQUIREMENT_HINT.search(part)),
        statements[0] if statements else None,
    )
    items: list[dict[str, object]] = []
    if chosen is not None:
        items.append(
            {
                "text": chosen,
                "type": "functional",
                "priority": "medium",
                "provenance": "explicit",
                "source_quote": chosen,
                "blocks": None,
            }
        )
    question = next((part for part in sentences if part.endswith("?")), None)
    if question is not None:
        items.append(
            {
                "text": f"The input leaves this open: {question}",
                "type": "functional",
                "priority": "medium",
                "provenance": "open_question",
                "source_quote": question,
                "blocks": "The decision the question asks for.",
            }
        )
    return json.dumps({"items": items})


@dataclass
class FakeClient:
    """A provider stand-in that records calls and returns canned JSON.

    ``responses`` is a queue of raw strings used before falling back to the
    canned response for ``task``; tests use it to script an invalid reply
    followed by a valid one.
    """

    task: str | None = None
    responses: list[str] = field(default_factory=list)
    calls: list[dict[str, object]] = field(default_factory=list)
    model: str = "fake"

    def complete(
        self,
        system: str,
        user: str,
        temperature: float = 0.0,
        timeout: float | None = None,
    ) -> str:
        self.calls.append(
            {
                "system": system,
                "user": user,
                "temperature": temperature,
                "timeout": timeout,
            }
        )
        if self.responses:
            return self.responses.pop(0)
        if self.task == "extract_requirements":
            derived = _extract_requirements_reply(user)
            if derived is not None:
                return derived
        return CANNED.get(self.task or "default", CANNED["default"])


def complete(
    system: str,
    user: str,
    temperature: float = 0.0,
    timeout: float | None = None,
) -> str:
    """Answer as the fake provider without a task name."""
    return FakeClient().complete(system, user, temperature, timeout)
