# Tenor benchmark results

15 synthetic briefs × 1 runs = 15 case runs. Provider: **gemini**. Model setting: **gemini-3.1-flash-lite**.
Dataset SHA-256: `7246640c8b995622a91ee20bb8c090313cabc6ff92b10ffebef23a88c589c7fd`.

## Gold comparison

| Measure | TP | FP | FN | Precision | Recall | F1 | False-positive rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intake explicit source spans | 60 | 9 | 0 | 87.0% | 100.0% | 93.0% | — |
| Intake open-question spans | 15 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Rule audit defects | 18 | 0 | 6 | 100.0% | 75.0% | 85.7% | 0.0% |
| AI audit defects | 21 | 85 | 3 | 19.8% | 87.5% | 32.3% | 22.3% |
| Combined audit defects | 24 | 85 | 0 | 22.0% | 100.0% | 36.1% | 22.3% |
| Reviewed requirement keys | 60 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Architecture components | 45 | 0 | 15 | 100.0% | 75.0% | 85.7% | — |
| Requirement-to-component links | 45 | 0 | 15 | 100.0% | 75.0% | 85.7% | — |
| Requirement-to-test links | 45 | 0 | 15 | 100.0% | 75.0% | 85.7% | — |
| Change impact (components and tests) | 53 | 0 | 23 | 100.0% | 69.7% | 82.2% | — |

## Integrity and reproducibility

- Change approval and application: **15/15**.
- Baselines verified after applying changes: **30/30**. Prior baseline hash and frozen manifest preserved: **15/15**.
- Component justification: **45/45** generated components link to an approved requirement.
- Mermaid syntax accepted: **30/30**. Diagrams with content: **15/30**.
- Intake cases staged without writing requirements: **15/15**. Matching candidates successfully promoted with a stable key: **15/15**.
- Unsupported explicit source quotes in accepted outputs: **0/69** (the existing intake guard rejects invalid quotes before they reach these results).
- Intake candidates with a source reference: **86/86**.
- Project NFR suggestions: **33** across 15 successful calls.
- Exact repeat-pair agreement on successful output: **0/0** for intake and **0/0** for semantic audit and NFR suggestions.
- Provider or output failures: **0** intake runs and **1** audit calls.

## Observed gaps

- Requirement-to-component links missed labels in 15 briefs. Example from `clinic-referrals`: REQ-004 → Records export
- Requirement-to-test links missed labels in 15 briefs. Example from `clinic-referrals`: REQ-004 → Verify REQ-004
- Change impact (components and tests) missed labels in 15 briefs. Example from `clinic-referrals`: test → Verify REQ-003

## How to interpret this run

- Intake matches normalized source spans and provenance labels. Semantic entailment requires separate review.
- Audit scores each draft and category once. The false-positive denominator is all unlabelled draft/category pairs in this synthetic corpus. NFR suggestions are run and logged without a gold score.
- Architecture and impact start from separately supplied reviewed trial fixtures so extraction or audit mistakes cannot shield downstream checks. Component and planned-test links are matched by exact names.
- Mermaid scoring checks syntax and reports empty views separately.
- These synthetic labels are provisional and have no independent reviewer agreement. A fake-provider run measures deterministic behavior and known gaps. Live model quality, usability, review time and estimate calibration require separate measurements.
