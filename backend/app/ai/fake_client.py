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
    "audit_project_nfr": '{"items": []}',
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
    boundaries and proposes requirement-like sentences as explicit. The first
    question remains a clarification for a human to answer.
    """
    text = (_intake_text(user) or "").strip()
    if not text:
        return None
    sentences = [part.strip() for part in _SENTENCE_END.split(text) if part.strip()]
    if not sentences:
        return None

    statements = [part for part in sentences if not part.endswith("?")]
    question = next((part for part in sentences if part.endswith("?")), None)
    chosen = [part for part in statements if _REQUIREMENT_HINT.search(part)] or statements[:1]
    items: list[dict[str, object]] = [
        {
            "text": statement,
            "type": "functional",
            "priority": "medium",
            "provenance": "explicit",
            "source_quote": statement,
            "blocks": None,
        }
        for statement in chosen[: 49 if question else 50]
    ]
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


def _project_ideas_reply(user: str) -> str:
    context, _ = json.JSONDecoder().raw_decode(user.rpartition("Review context:\n")[2].lstrip())
    ideas = []
    if context["requirements"]:
        requirement = context["requirements"][0]
        ideas.append(
            {
                "title": "Pilot feedback tracker",
                "problem": "A product team needs to record where users get stuck when trying "
                f"this workflow: {requirement['text'][:500]}",
                "basis": requirement["ref"],
                "workflow": [
                    "A team lead must be able to define one pilot task for a selected workflow.",
                    "Pilot users must be able to record completion and any blockers.",
                    "Reviewers must be able to group findings and choose a change to test.",
                ],
                "pilot": "Run one task with five users. Count completions and common blockers.",
            }
        )
    if context["questions"]:
        question = context["questions"][0]
        ideas.append(
            {
                "title": "Decision validation workspace",
                "problem": "The team needs to compare options with stakeholders around this review "
                f"question: {question['question']}",
                "basis": question["ref"],
                "workflow": [
                    "A reviewer must be able to record competing options for the decision.",
                    "Stakeholders must be able to record a preference and the reason for it.",
                    "A reviewer must be able to link the chosen option to a small validation task.",
                ],
                "pilot": "Compare two options and record what evidence changed preferences.",
            }
        )
    return json.dumps({"items": ideas})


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
            return derived if derived is not None else '{"items": []}'
        if self.task == "project_ideas":
            return _project_ideas_reply(user)
        if self.task == "audit_requirement":
            # The rendered JSON sorts peers before the target.
            context, _ = json.JSONDecoder().raw_decode(user[user.index("{") :])
            text = context["target"]["text"]
            unclear = re.search(
                r"\b(quickly|easily|as needed|user-friendly)\b", text, re.IGNORECASE
            )
            findings = []
            if unclear:
                findings.append(
                    {
                        "type": "ambiguity",
                        "severity": "medium",
                        "evidence": unclear.group(),
                        "suggestion": "State an observable criterion for this term.",
                        "confidence": 0.8,
                    }
                )
            return json.dumps({"findings": findings})
        return CANNED.get(self.task or "default", CANNED["default"])


def complete(
    system: str,
    user: str,
    temperature: float = 0.0,
    timeout: float | None = None,
) -> str:
    """Answer as the fake provider without a task name."""
    return FakeClient().complete(system, user, temperature, timeout)
