# Tenor benchmark results

15 synthetic briefs × 3 runs = 45 case runs. Provider: **fake**. Model setting: **fake**.
Dataset SHA-256: `7246640c8b995622a91ee20bb8c090313cabc6ff92b10ffebef23a88c589c7fd`.

## Gold comparison

| Measure | TP | FP | FN | Precision | Recall | F1 | False-positive rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intake explicit source spans | 150 | 189 | 30 | 44.2% | 83.3% | 57.8% | — |
| Intake open-question spans | 45 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Rule audit defects | 54 | 0 | 18 | 100.0% | 75.0% | 85.7% | 0.0% |
| AI audit defects | 0 | 0 | 72 | — | 0.0% | 0.0% | 0.0% |
| Combined audit defects | 54 | 0 | 18 | 100.0% | 75.0% | 85.7% | 0.0% |
| Reviewed requirement keys | 180 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Architecture components | 135 | 0 | 45 | 100.0% | 75.0% | 85.7% | — |
| Requirement-to-component links | 135 | 0 | 45 | 100.0% | 75.0% | 85.7% | — |
| Requirement-to-test links | 135 | 0 | 45 | 100.0% | 75.0% | 85.7% | — |
| Change impact (components and tests) | 159 | 0 | 69 | 100.0% | 69.7% | 82.2% | — |

## Integrity and reproducibility

- Change approval and application: **45/45**.
- Baselines verified after applying changes: **90/90**. Prior baseline hash and frozen manifest preserved: **45/45**.
- Component justification: **135/135** generated components link to an approved requirement.
- Mermaid syntax accepted: **90/90**. Diagrams with content: **45/90**.
- Intake cases staged without writing requirements: **45/45**. Matching candidates successfully promoted with a stable key: **45/45**.
- Unsupported explicit source quotes in accepted outputs: **0/339** (the existing intake guard rejects invalid quotes before they reach these results).
- Intake candidates with a source reference: **384/384**.
- Project NFR suggestions: **0** across 45 successful calls.
- Exact repeat-pair agreement on successful output: **45/45** for intake and **45/45** for semantic audit and NFR suggestions.
- Provider or output failures: **0** intake runs and **0** audit calls.

## Observed gaps

- Intake explicit source spans missed labels in 10 briefs. Example from `council-permits`: permit records can support an export filtered by date range.
- Combined audit defects missed labels in 3 briefs. Example from `council-permits`: 1 → consistency, 2 → consistency
- Requirement-to-component links missed labels in 15 briefs. Example from `clinic-referrals`: REQ-004 → Records export
- Requirement-to-test links missed labels in 15 briefs. Example from `clinic-referrals`: REQ-004 → Verify REQ-004
- Change impact (components and tests) missed labels in 15 briefs. Example from `clinic-referrals`: test → Verify REQ-003

## How to interpret this run

- Intake matches normalized source spans and provenance labels. Semantic entailment requires separate review.
- Audit scores each draft and category once. The false-positive denominator is all unlabelled draft/category pairs in this synthetic corpus. NFR suggestions are run and logged without a gold score.
- Architecture and impact start from separately supplied reviewed trial fixtures so extraction or audit mistakes cannot shield downstream checks. Component and planned-test links are matched by exact names.
- Mermaid scoring checks syntax and reports empty views separately.
- These synthetic labels are provisional and have no independent reviewer agreement. A fake-provider run measures deterministic behavior and known gaps. Live model quality, usability, review time and estimate calibration require separate measurements.
