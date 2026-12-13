"""Mask credentials and personal data before any text leaves the process.

Every string sent to the LLM provider goes through :func:`redact`. The masks are
deliberately conservative: an over-masked word is a small loss, an emailed API
key is not.
"""

import re
from typing import Any

EMAIL = "[EMAIL]"
PHONE = "[PHONE]"
SECRET = "[SECRET]"

_KEY_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\bsk-(?:ant-)?[A-Za-z0-9_-]{16,}"),
    re.compile(r"\bgsk_[A-Za-z0-9_-]{16,}"),
    re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}"),
    re.compile(r"\bAIza[0-9A-Za-z_-]{30,}"),
    re.compile(r"\bAQ\.[0-9A-Za-z_-]{40,}"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"),
    re.compile(r"(?i)\b(?:api[_-]?key|secret|token|password)\b\s*[:=]\s*[\"']?[^\s\"',;]{6,}"),
)

_EMAIL_PATTERN = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+(?![\w-])")
_PHONE_PATTERN = re.compile(r"(?<![\w.+-])\+?\d[\d ()._-]{7,}\d(?![\w-])")
_DIGITS = re.compile(r"\D")


def _mask_phone(match: re.Match[str]) -> str:
    digits = len(_DIGITS.sub("", match.group(0)))
    return PHONE if 9 <= digits <= 15 else match.group(0)


def redact(text: str) -> str:
    """Return ``text`` with credentials, e-mail addresses and phone numbers masked."""
    if not text:
        return text

    masked = text
    for pattern in _KEY_PATTERNS:
        masked = pattern.sub(SECRET, masked)
    masked = _EMAIL_PATTERN.sub(EMAIL, masked)
    masked = _PHONE_PATTERN.sub(_mask_phone, masked)
    return masked


def redact_obj(value: Any) -> Any:
    """Return a deep copy of a JSON-like value with every string redacted."""
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, dict):
        return {key: redact_obj(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [redact_obj(item) for item in value]
    return value
