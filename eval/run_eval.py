"""Run the Tenor benchmark through the application's service layer."""

import argparse
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

from dataset import ROOT, load_cases
from report import summarize, write_results
from sandbox_db import BACKEND, MissingProviderKey, isolated_database


def _parse(diagrams: list[str]) -> list[dict]:
    process = subprocess.run(
        ["node", str(ROOT / "parse_mermaid.mjs")],
        input=json.dumps(diagrams),
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=False,
        cwd=ROOT,
        timeout=120,
    )
    if process.returncode:
        raise RuntimeError(
            "Mermaid check failed. Run npm ci --prefix eval and retry.\n"
            + process.stderr
        )
    results = json.loads(process.stdout)
    if len(results) != len(diagrams):
        raise RuntimeError("Mermaid did not return a result for each diagram.")
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument(
        "--examples", action="store_true", help="Use only the bundled examples."
    )
    parser.add_argument(
        "--provider",
        choices=["fake", "gemini", "groq", "configured"],
        default="fake",
        help="Use fake by default. Live options send synthetic briefs to the selected provider.",
    )
    parser.add_argument(
        "--case",
        action="append",
        help="Run only the named case. Repeat to select more.",
    )
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    args = parser.parse_args()
    if args.repeats < 1:
        parser.error("--repeats must be at least 1.")
    output = args.output.resolve()
    try:
        cases = load_cases(examples=args.examples)
    except ValueError as exc:
        parser.error(str(exc))
    if args.case:
        unknown = set(args.case) - {name for name, _, _ in cases}
        if unknown:
            parser.error("Unknown cases: " + ", ".join(sorted(unknown)))
        cases = [case for case in cases if case[0] in args.case]
    dataset_hash = hashlib.sha256(
        json.dumps(
            [
                (name, brief, case.model_dump(mode="json"))
                for name, brief, case in cases
            ],
            sort_keys=True,
        ).encode()
    ).hexdigest()
    smoke = _parse(
        ["flowchart LR\n    A[Start] --> B[End]", "flowchart LR\n    A --> |"]
    )
    if [item["parsed"] for item in smoke] != [True, False]:
        raise RuntimeError(
            "Mermaid parser failed its valid and invalid control checks."
        )

    sys.path.insert(0, str(BACKEND))
    os.chdir(BACKEND)
    results = []
    with isolated_database(args.provider) as (sessions, settings):
        from app.ai.client import complete, model_name
        from benchmark import run_case

        if settings.llm_provider in {"gemini", "groq"}:
            try:
                complete(
                    "Return a JSON object with a boolean ready field.",
                    "Set ready to true.",
                )
            except RuntimeError as exc:
                parser.exit(
                    1, f"{settings.llm_provider} connectivity check failed: {exc}\n"
                )
        model = model_name(settings)
        metadata = {
            "briefs": len(cases),
            "repeats": args.repeats,
            "provider": settings.llm_provider,
            "model": model or "provider default",
            "dataset_sha256": dataset_hash,
        }
        print(
            f"Running {len(cases)} briefs × {args.repeats} with {settings.llm_provider}.",
            flush=True,
        )
        for position, case in enumerate(cases, start=1):
            for trial in range(1, args.repeats + 1):
                with sessions() as session:
                    results.append(run_case(session, case, trial))
            if position % 5 == 0 or position == len(cases):
                print(f"Completed {position}/{len(cases)} briefs.", flush=True)

    sources = [
        source for row in results for source in row["workflow"]["diagrams"].values()
    ]
    parsed = iter(_parse(sources))
    for row in results:
        flow = row["workflow"]
        flow["mermaid"] = {view: next(parsed) for view in flow.pop("diagrams")}
    data = {"metadata": metadata, "results": results}
    write_results(data, output)
    print(summarize(data).split("## Observed gaps")[0], end="")
    print(f"Saved CSV, details and summary in {output}")


if __name__ == "__main__":
    try:
        main()
    except MissingProviderKey as exc:
        raise SystemExit(str(exc)) from None
