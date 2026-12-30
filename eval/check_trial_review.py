"""Check live guest drafting against two targeted, synthetic regressions."""

import argparse
import json
import re
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

CASES = Path(__file__).with_name("trial-review-cases.json")


def normalise(source: str) -> str:
    return " ".join(source.split()).rstrip(".!?").casefold()


def findings(case: dict, design: dict) -> list[str]:
    review = design.get("review") or {}
    constraints = {
        normalise(item["source"]): item.get("acceptance_check") or ""
        for item in review.get("constraints", [])
    }
    questions = {normalise(item["source"]) for item in review.get("open_questions", [])}
    gaps = []
    for expected in case["constraints"]:
        source = expected["source"]
        check = constraints.get(normalise(source), "")
        if not all(re.search(pattern, check, re.IGNORECASE) for pattern in expected["check"]):
            gaps.append(f"Acceptance check needs review for {source!r}")
    for source in case["questions"]:
        if normalise(source) not in questions:
            gaps.append(f"Open question missing for {source!r}")
    if unsupported := case.get("unsupported_rule"):
        workflow = " ".join(step["rule"] for step in design["workflow"])
        if re.search(unsupported, workflow, re.IGNORECASE):
            gaps.append("Unconfirmed queue ordering appeared as a workflow rule.")
    return gaps


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin", help="Base URL of the TENOR deployment to check")
    origin = parser.parse_args().origin.rstrip("/")
    failed = False
    for case in json.loads(CASES.read_text(encoding="utf-8")):
        request = Request(
            f"{origin}/api/v1/trial/design",
            data=json.dumps({key: case[key] for key in ("title", "brief")}).encode(),
            headers={"Content-Type": "application/json", "Origin": origin, "X-Tenor-Request": "1"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=40) as response:
                gaps = findings(case, json.load(response))
        except HTTPError as error:
            print(f"{case['title']}: HTTP {error.code}")
            return 1
        except (URLError, OSError, ValueError, KeyError, TypeError) as error:
            print(f"{case['title']}: {type(error).__name__}")
            return 1
        failed = failed or bool(gaps)
        if gaps:
            for gap in gaps:
                print(f"{case['title']}: {gap}")
        else:
            print(f"{case['title']}: constraint and open-question checks passed")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
