"""Write raw benchmark observations and summarize counts and agreement."""

import argparse
import csv
import json
from collections import defaultdict
from itertools import combinations
from pathlib import Path
from statistics import median

from dataset import ROOT

METRICS = {
    "intake_explicit": "Intake explicit source spans",
    "intake_questions": "Intake open-question spans",
    "rule_audit": "Rule audit defects",
    "ai_audit": "AI audit defects",
    "combined_audit": "Combined audit defects",
    "reviewed_keys": "Reviewed requirement keys",
    "components": "Architecture components",
    "component_trace": "Requirement-to-component links",
    "test_trace": "Requirement-to-test links",
    "change_impact": "Change impact (components and tests)",
}


def _ratio(numerator: float, denominator: int) -> str:
    return f"{numerator / denominator:.1%}" if denominator else "—"


def _aggregate(results: list[dict]) -> list[str]:
    totals: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for result in results:
        for stage in ("intake", "audit", "workflow"):
            for metric, counts in result[stage].get("metrics", {}).items():
                for field in ("tp", "fp", "fn", "negatives"):
                    totals[metric][field] += counts[field] or 0
    lines = [
        "| Measure | TP | FP | FN | Precision | Recall | F1 | False-positive rate |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for metric, label in METRICS.items():
        counts = totals[metric]
        tp, fp, fn = (counts[field] for field in ("tp", "fp", "fn"))
        precision = _ratio(tp, tp + fp)
        recall = _ratio(tp, tp + fn)
        f1 = _ratio(2 * tp, 2 * tp + fp + fn)
        fpr = _ratio(fp, counts["negatives"])
        lines.append(f"| {label} | {tp} | {fp} | {fn} | {precision} | {recall} | {f1} | {fpr} |")
    return lines


def _agreement(results: list[dict], stage: str) -> tuple[int, int]:
    by_case = defaultdict(list)
    for row in results:
        signature = row[stage].get("signature")
        if signature is not None:
            by_case[row["case"]].append(signature)
    pairs = [pair for signatures in by_case.values() for pair in combinations(signatures, 2)]
    return sum(left == right for left, right in pairs), len(pairs)


def _common_misses(results: list[dict]) -> list[str]:
    lines = []
    for metric, stage in (
        ("intake_explicit", "intake"),
        ("combined_audit", "audit"),
        ("component_trace", "workflow"),
        ("test_trace", "workflow"),
        ("change_impact", "workflow"),
    ):
        missed = {}
        for row in results:
            items = row[stage].get("metrics", {}).get(metric, {}).get("missed", [])
            if items:
                missed.setdefault(row["case"], items)
        if missed:
            name, items = next(iter(missed.items()))
            example = ", ".join(
                " → ".join(map(str, item)) if isinstance(item, (list, tuple)) else item
                for item in items
            )
            lines.append(
                f"- {METRICS[metric]} missed labels in {len(missed)} briefs. "
                f"Example from `{name}`: {example}"
            )
    return lines


def audit_accuracy(results: list[dict]) -> list[str]:
    counts = [row["audit"]["metrics"]["combined_audit"] for row in results]
    total = sum(c["negatives"] + c["tp"] + c["fn"] for c in counts)
    correct = sum(c["tp"] + c["negatives"] - c["fp"] for c in counts)
    return [
        (
            f"- Combined audit accuracy over draft/category pairs including negatives "
            f"**{correct}/{total} ({_ratio(correct, total)})**."
        )
    ]


def summarize(data: dict) -> str:
    results = data["results"]
    metadata = data["metadata"]
    runs = len(results)
    workflows = [row["workflow"] for row in results]
    intake = [row["intake"] for row in results if "error" not in row["intake"]]
    diagrams = [item for workflow in workflows for item in workflow["mermaid"].values()]
    audit_errors = sum(len(row["audit"]["failures"]) for row in results)
    intake_errors = runs - len(intake)
    verified = sum(workflow["verified_baselines"] for workflow in workflows)
    preserved = sum(workflow["prior_baseline_preserved"] for workflow in workflows)
    applied = sum(workflow["change_applied"] for workflow in workflows)
    unsupported = sum(item["unsupported_explicit_quotes"] for item in intake)
    explicit = sum(item["explicit_candidates"] for item in intake)
    sourced = sum(item["candidates_with_source"] for item in intake)
    candidates = sum(item["candidates"] for item in intake)
    nfr_runs = [row["audit"]["nfr_suggestions"] for row in results]
    successful_nfr = [count for count in nfr_runs if count is not None]
    staged = sum(item["staged_without_requirement_write"] for item in intake)
    promoted = sum(item["human_promotion_preserved_key"] is True for item in intake)
    justification = sum(workflow["justified_components"] for workflow in workflows)
    components = sum(workflow["total_components"] for workflow in workflows)
    parse = sum(item["parsed"] for item in diagrams)
    nonempty = sum(item["nonempty"] for item in diagrams)
    agreement = {stage: _agreement(results, stage) for stage in ("intake", "audit")}
    times = [ms for row in results for ms in row.get("task_ms", [])]
    timing = []
    if times:
        timing.append(
            f"Median AI task time was {median(times):.2f} ms across {len(times)} tasks "
            "including service work and retries."
        )
        if metadata["provider"] == "fake":
            timing.append("The offline provider incurs no API charges.")
        else:
            timing.append("Use the provider invoice for cost. A task may include retries.")
    lines = [
        "# Tenor benchmark results",
        "",
        (
            f"{metadata['briefs']} synthetic briefs × {metadata['repeats']} runs "
            f"= {runs} case runs. "
            f"Provider: **{metadata['provider']}**. Model setting: **{metadata['model']}**."
        ),
        f"Dataset SHA-256: `{metadata['dataset_sha256']}`.",
        "",
        *timing,
        "",
        "## Gold comparison",
        "",
        *_aggregate(results),
        "",
        "## Integrity and reproducibility",
        "",
        *audit_accuracy(results),
        f"- Change approval and application: **{applied}/{runs}**.",
        (
            f"- Baselines verified after applying changes: **{verified}/{runs * 2}**. "
            f"Prior baseline hash and frozen manifest preserved: **{preserved}/{runs}**."
        ),
        (
            f"- Component justification: **{justification}/{components}** generated "
            "components link to an approved requirement."
        ),
        (
            f"- Mermaid syntax accepted: **{parse}/{len(diagrams)}**. "
            f"Diagrams with content: **{nonempty}/{len(diagrams)}**."
        ),
        (
            f"- Intake cases staged without writing requirements: **{staged}/{len(intake)}**. "
            "Matching candidates successfully promoted with a stable key: "
            f"**{promoted}/{len(intake)}**."
        ),
        (
            "- Unsupported explicit source quotes in accepted outputs: "
            f"**{unsupported}/{explicit}** "
            "(the existing intake guard rejects invalid quotes before they reach these results)."
        ),
        f"- Intake candidates with a source reference: **{sourced}/{candidates}**.",
        (
            f"- Project NFR suggestions: **{sum(successful_nfr)}** across "
            f"{len(successful_nfr)} successful calls."
        ),
        (
            "- Exact repeat-pair agreement on successful output: "
            f"**{agreement['intake'][0]}/{agreement['intake'][1]}** for intake and "
            f"**{agreement['audit'][0]}/{agreement['audit'][1]}** for semantic audit "
            "and NFR suggestions."
        ),
        (
            f"- Provider or output failures: **{intake_errors}** intake runs "
            f"and **{audit_errors}** audit calls."
        ),
        "",
        "## Observed gaps",
        "",
        *_common_misses(results),
        "",
        "## How to interpret this run",
        "",
        (
            "- Intake matches normalized source spans and provenance labels. "
            "Semantic entailment requires separate review."
        ),
        (
            "- Audit scores each draft and category once. The false-positive denominator is "
            "all unlabelled draft/category pairs in this synthetic corpus. NFR suggestions "
            "are run and logged without a gold score."
        ),
        (
            "- Architecture and impact start from separately supplied reviewed trial fixtures "
            "so extraction or audit mistakes cannot shield downstream checks. Component and "
            "planned-test links are matched by exact names."
        ),
        "- Mermaid scoring checks syntax and reports empty views separately.",
        (
            "- These synthetic labels are provisional and have no independent reviewer "
            "agreement. A fake-provider run measures deterministic behavior and known gaps. "
            "Live model quality, usability, review time and estimate calibration require "
            "separate measurements."
        ),
    ]
    return "\n".join(lines) + "\n"


def write_results(data: dict, output: Path) -> None:
    output.mkdir(parents=True, exist_ok=True)
    (output / "details.json").write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    (output / "summary.md").write_text(summarize(data), encoding="utf-8")
    fields = (
        "case",
        "repeat",
        "stage",
        "metric",
        "tp",
        "fp",
        "fn",
        "negatives",
        "expected_count",
        "observed_count",
    )
    with (output / "results.csv").open("w", encoding="utf-8", newline="") as handle:
        table = csv.DictWriter(handle, fieldnames=fields)
        table.writeheader()
        for row in data["results"]:
            base = {"case": row["case"], "repeat": row["repeat"]}
            for stage in ("intake", "audit", "workflow"):
                for metric, counts in row[stage].get("metrics", {}).items():
                    table.writerow(
                        {
                            **base,
                            "stage": stage,
                            "metric": metric,
                            **{key: counts[key] for key in ("tp", "fp", "fn", "negatives")},
                            "expected_count": counts["tp"] + counts["fn"],
                            "observed_count": counts["tp"] + counts["fp"],
                        }
                    )
            workflow = row["workflow"]
            for metric, observed, expected in (
                ("verified_baselines", workflow["verified_baselines"], 2),
                (
                    "prior_baseline_preserved",
                    int(workflow["prior_baseline_preserved"]),
                    1,
                ),
                ("change_applied", int(workflow["change_applied"]), 1),
                (
                    "justified_components",
                    workflow["justified_components"],
                    workflow["total_components"],
                ),
                (
                    "mermaid_parse",
                    sum(item["parsed"] for item in workflow["mermaid"].values()),
                    2,
                ),
                (
                    "mermaid_nonempty",
                    sum(item["nonempty"] for item in workflow["mermaid"].values()),
                    2,
                ),
            ):
                table.writerow(
                    {
                        **base,
                        "stage": "workflow",
                        "metric": metric,
                        "observed_count": observed,
                        "expected_count": expected,
                    }
                )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("details", type=Path, nargs="?", default=ROOT / "results" / "details.json")
    args = parser.parse_args()
    print(summarize(json.loads(args.details.read_text(encoding="utf-8"))), end="")
