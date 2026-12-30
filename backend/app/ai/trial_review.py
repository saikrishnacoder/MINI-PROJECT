"""Keep trial-review prompts and checks tied to the submitted brief."""

import re

from app.schemas.projects import (
    TRIAL_REVIEW_LIMIT,
    TrialConstraint,
    TrialDesignReview,
    TrialOpenQuestion,
)

_STATEMENTS = re.compile(r"(?<=[.!?。！？;])\s+|\n+")
_UNCERTAIN = re.compile(
    r"\b(?:undecided|unspecified|unclear|unknown|not yet decided|not decided|"
    r"not been decided|to be (?:decided|determined|confirmed)|tbd)\b",
    re.IGNORECASE,
)
_LIMIT = re.compile(
    r"\b(?:never|must not|may not|cannot|only once|at (?:most|least)|no more than|"
    r"no fewer than|not exceed|limited to|expires? after|within \d+|before approving|"
    r"only (?:after|if|when))\b",
    re.IGNORECASE,
)


def _span(text: str) -> str:
    return " ".join(text.split())


def _key(text: str) -> str:
    return _span(text).rstrip(".!?。！？;").casefold()


def review_design(brief: str, proposed: TrialDesignReview | None) -> TrialDesignReview:
    """Verify source spans and surface high-signal omissions for human review."""
    draft = proposed or TrialDesignReview()
    source_text = _span(brief)
    assumptions = [
        item.model_copy(update={"decision": None})
        for item in draft.assumptions
        if _span(item.source) in source_text
    ]
    questions = {
        _key(item.source): TrialOpenQuestion(question=item.question, source=item.source)
        for item in draft.open_questions
        if _span(item.source) in source_text
    }
    constraints = {
        _key(item.source): TrialConstraint(
            source=item.source,
            acceptance_check=(
                item.acceptance_check
                if item.acceptance_check and _key(item.acceptance_check) != _key(item.source)
                else None
            ),
        )
        for item in draft.constraints
        if _span(item.source) in source_text
    }
    unverified = sum(
        _span(item.source) not in source_text
        for item in (*draft.assumptions, *draft.open_questions, *draft.constraints)
    )

    for clause in _STATEMENTS.split(brief):
        source = clause.strip()[:4000].rstrip()
        if not source:
            continue
        key = _key(source)
        if source.endswith(("?", "？")) or _UNCERTAIN.search(source):
            questions.setdefault(key, TrialOpenQuestion(question=source, source=source))
            constraints.pop(key, None)
        elif _LIMIT.search(source):
            constraints.setdefault(key, TrialConstraint(source=source))

    return TrialDesignReview(
        assumptions=assumptions,
        open_questions=list(questions.values())[:TRIAL_REVIEW_LIMIT],
        constraints=list(constraints.values())[:TRIAL_REVIEW_LIMIT],
        unverified_suggestions=unverified,
        coverage_truncated=max(len(questions), len(constraints)) > TRIAL_REVIEW_LIMIT,
    )
