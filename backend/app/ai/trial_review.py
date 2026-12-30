"""Keep trial-review prompts and checks tied to the submitted brief."""

import re

from app.schemas.projects import (
    TRIAL_REVIEW_LIMIT,
    ProjectTrialDesign,
    TrialAssumption,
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
_DEADLINE = re.compile(
    r"\b(?:expires? after|within|no later than)\s+(\d+)[\s-]*(?:seconds?|minutes?|hours?|days?)\b",
    re.IGNORECASE,
)
_PREREQUISITE = re.compile(
    r"^.+?\s+(?:must|shall)\s+(?!not\b)(.+?)\s+before\s+([a-z]+ing\b.*)$",
    re.IGNORECASE,
)


def _span(text: str) -> str:
    return " ".join(text.split())


def _key(text: str) -> str:
    return _span(text).rstrip(".!?。！？;").casefold()


def _usable_check(source: str, check: str | None) -> str | None:
    if not check or _key(check) == _key(source):
        return None
    if (deadline := _DEADLINE.search(source)) and not re.search(rf"\b{deadline[1]}\b", check):
        return None
    return check


def _prerequisite_check(source: str) -> str | None:
    match = _PREREQUISITE.fullmatch(_span(source).rstrip(".!;"))
    if not match:
        return None
    prerequisite, action = match.groups()
    check = (
        f"Attempt the action ‘{action}’ before completing ‘{prerequisite}’. "
        "Verify that the action is blocked."
    )
    return check if len(check) <= 400 else None


def fill_constraint_checks(
    review: TrialDesignReview, additions: list[TrialConstraint]
) -> TrialDesignReview:
    """Fill gaps without changing the draft or accepting an unrelated source."""
    checks = {_key(item.source): item.acceptance_check for item in additions}
    constraints = [
        item.model_copy(
            update={
                "acceptance_check": item.acceptance_check
                or _usable_check(item.source, checks.get(_key(item.source)))
            }
        )
        for item in review.constraints
    ]
    return review.model_copy(update={"constraints": constraints})


def separate_proposed_rules(
    design: ProjectTrialDesign, review: TrialDesignReview
) -> ProjectTrialDesign:
    """Keep a rule based on an unresolved decision out of the workflow draft."""
    decisions = {_key(item.source) for item in (*review.assumptions, *review.open_questions)}
    assumptions = {(item.statement, item.source): item for item in review.assumptions}
    workflow = []
    for step in design.workflow:
        source = _key(step.source)
        shares_source = any(
            source == pending
            or (min(len(source), len(pending)) >= 12 and (source in pending or pending in source))
            for pending in decisions
        )
        if shares_source and _key(step.rule) not in source:
            assumptions.setdefault(
                (step.rule, step.source), TrialAssumption(statement=step.rule, source=step.source)
            )
            step = step.model_copy(update={"rule": step.source})
        workflow.append(step)
    review = review.model_copy(
        update={
            "assumptions": list(assumptions.values())[:TRIAL_REVIEW_LIMIT],
            "coverage_truncated": (
                review.coverage_truncated or len(assumptions) > TRIAL_REVIEW_LIMIT
            ),
        }
    )
    return design.model_copy(update={"workflow": workflow, "review": review})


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
            acceptance_check=_usable_check(item.source, item.acceptance_check),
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
        else:
            prerequisite_check = _prerequisite_check(source)
            if prerequisite_check or _LIMIT.search(source):
                constraint = constraints.setdefault(key, TrialConstraint(source=source))
                if prerequisite_check and not constraint.acceptance_check:
                    constraint.acceptance_check = prerequisite_check

    return TrialDesignReview(
        assumptions=assumptions,
        open_questions=list(questions.values())[:TRIAL_REVIEW_LIMIT],
        constraints=list(constraints.values())[:TRIAL_REVIEW_LIMIT],
        unverified_suggestions=unverified,
        coverage_truncated=max(len(questions), len(constraints)) > TRIAL_REVIEW_LIMIT,
    )
