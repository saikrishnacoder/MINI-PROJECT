"""Post-checks on extracted requirement candidates.

The prompt forbids quoting text the input does not contain, but a prompt is not
an enforcement point. This module refuses an explicit candidate whose quote is
not present in the intake text before any row is written.
"""

import unicodedata

from app.schemas.ai import ExtractRequirementsOutput


class UnsupportedCandidate(ValueError):
    """The model labelled something explicit without a quote from the input."""


def _normalise(value: str) -> str:
    """Case-fold and collapse whitespace so line wrapping cannot fake a match."""
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def verify_candidates(output: ExtractRequirementsOutput, source_text: str) -> None:
    """Raise when an item quotes something the input does not say.

    Every item needs a quote from the input unless it is a recommendation, and
    an explicit item's quote must appear there word for word.
    """
    haystack = _normalise(source_text)
    problems: list[str] = []
    for position, item in enumerate(output.items, start=1):
        quote = _normalise(item.source_quote or "")
        if not quote:
            if item.provenance != "recommendation":
                problems.append(
                    f"item {position} has no source_quote and is not labelled 'recommendation'"
                )
            continue
        if item.provenance == "explicit" and quote not in haystack:
            problems.append(
                f"item {position} is marked explicit but its source_quote "
                "does not appear in the input text"
            )
    if problems:
        raise UnsupportedCandidate("; ".join(problems))
