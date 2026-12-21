"""Benchmark contracts and checks for the relationship between briefs and labels."""

import argparse
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parent
SCHEMA = ROOT / "gold.schema.json"
CRITERIA = (
    "ambiguity",
    "atomicity",
    "testability",
    "completeness",
    "consistency",
    "duplication",
    "nfr_coverage",
    "feasibility_signal",
    "provenance",
)
Criterion = Literal[
    "ambiguity",
    "atomicity",
    "testability",
    "completeness",
    "consistency",
    "duplication",
    "nfr_coverage",
    "feasibility_signal",
    "provenance",
]


class LabelModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class IntakeLabels(LabelModel):
    explicit: list[str] = Field(min_length=1)
    open_questions: list[str]


class Draft(LabelModel):
    text: str
    criterion: str | None


class Defect(LabelModel):
    requirement: int = Field(ge=1)
    type: Criterion
    span: str = Field(min_length=1)


class AuditFixture(LabelModel):
    drafts: list[Draft] = Field(min_length=1)
    defects: list[Defect] = Field(min_length=1)


class WorkflowStep(LabelModel):
    actor: str
    action: str
    source: str
    kind: Literal["task"]
    component: str
    record: str
    rule: str
    acceptance_check: str


class ReviewedRequirement(LabelModel):
    text: str
    acceptance: str


class ReviewedFixture(LabelModel):
    workflow: list[WorkflowStep] = Field(min_length=1, max_length=6)
    extra: ReviewedRequirement


class ChangeLabels(LabelModel):
    requirement: str
    text: str
    criterion: str
    expected_components: list[str]
    expected_tests: list[str]


class ReferenceLabels(LabelModel):
    requirement_keys: list[str]
    components: list[str]
    component_links: list[tuple[str, str]]
    test_links: list[tuple[str, str]]
    change: ChangeLabels


class Gold(LabelModel):
    title: str
    intake: IntakeLabels
    audit: AuditFixture
    reviewed: ReviewedFixture
    gold: ReferenceLabels


def normalized(text: str) -> str:
    return " ".join(text.casefold().split())


def load_cases(*, examples: bool = False) -> list[tuple[str, str, Gold]]:
    # Never mix local material with the public corpus or silently ignore partial pairs.
    local = any((ROOT / name).exists() for name in ("briefs", "gold"))
    source = ROOT if local and not examples else ROOT / "examples"
    briefs = {path.stem: path for path in (source / "briefs").glob("*.md")}
    labels = {path.stem: path for path in (source / "gold").glob("*.json")}
    if not briefs:
        raise ValueError(
            "No benchmark briefs found. Supply local Markdown briefs in eval/briefs/ "
            "and matching JSON labels in eval/gold/."
        )
    if briefs.keys() != labels.keys():
        raise ValueError(
            "Each benchmark brief must have exactly one matching gold file."
        )
    cases = []
    for name, brief in sorted(briefs.items()):
        text = brief.read_text(encoding="utf-8")
        body = text.partition("\n")[2].strip()
        gold = Gold.model_validate_json(labels[name].read_text(encoding="utf-8"))
        try:
            _validate_case(body, gold)
        except ValueError as exc:
            raise ValueError(f"{name}: {exc}") from exc
        cases.append((name, body, gold))
    return cases


def _validate_case(brief: str, case: Gold) -> None:
    if not 150 <= len(brief.split()) <= 400:
        raise ValueError("A brief must be between 150 and 400 words.")
    intake_spans = case.intake.explicit + case.intake.open_questions
    fixture_spans = [step.source for step in case.reviewed.workflow] + [
        case.reviewed.extra.text
    ]
    if any(not span or span not in brief for span in intake_spans + fixture_spans):
        raise ValueError("A quoted source span does not occur in the brief.")
    if len({normalized(quote) for quote in intake_spans}) != len(intake_spans):
        raise ValueError("Intake labels contain a duplicate source span.")
    defects = {(item.requirement, item.type) for item in case.audit.defects}
    if len(defects) != len(case.audit.defects) or any(
        item.requirement > len(case.audit.drafts)
        or item.span not in case.audit.drafts[item.requirement - 1].text
        for item in case.audit.defects
    ):
        raise ValueError(
            "A defect repeats a label or cites the wrong draft or text span."
        )
    known_keys = {f"REQ-{i:03d}" for i in range(1, len(case.reviewed.workflow) + 2)}
    gold = case.gold
    if (
        set(gold.requirement_keys) != known_keys
        or gold.change.requirement not in known_keys
    ):
        raise ValueError(
            "Reference requirement keys do not match the reviewed fixture."
        )
    if any(key not in known_keys for key, _ in gold.component_links + gold.test_links):
        raise ValueError("A trace label names an unknown requirement.")
    if set(gold.change.expected_components) - set(gold.components) or set(
        gold.change.expected_tests
    ) - {name for _, name in gold.test_links}:
        raise ValueError("An impact label names an unknown reference artifact.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write-schema", action="store_true")
    parser.add_argument(
        "--examples", action="store_true", help="Use only the bundled examples."
    )
    args = parser.parse_args()
    current = Gold.model_json_schema()
    if args.write_schema:
        SCHEMA.write_text(json.dumps(current, indent=2) + "\n", encoding="utf-8")
        raise SystemExit(0)
    if json.loads(SCHEMA.read_text(encoding="utf-8")) != current:
        raise SystemExit("Gold schema is out of date. Run dataset.py --write-schema.")
    try:
        cases = load_cases(examples=args.examples)
    except ValueError as exc:
        parser.error(str(exc))
    print(f"Validated {len(cases)} benchmark briefs and gold files.")
