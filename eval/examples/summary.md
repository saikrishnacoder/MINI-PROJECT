# Tenor benchmark results

20 synthetic briefs × 3 runs = 60 case runs. Provider: **fake**. Model setting: **fake**.
Dataset SHA-256: `e996ba76c39d33ce8ed97dd68580257b1516b9596eb114d23174523e8bf7538f`.

Median AI task time was 6.99 ms across 300 tasks including service work and retries.
The offline provider incurs no API charges.

## Gold comparison

| Measure | TP | FP | FN | Precision | Recall | F1 | False-positive rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intake explicit source spans | 210 | 0 | 30 | 100.0% | 87.5% | 93.3% | — |
| Intake open-question spans | 60 | 0 | 15 | 100.0% | 80.0% | 88.9% | — |
| Rule audit defects | 156 | 0 | 24 | 100.0% | 86.7% | 92.9% | 0.0% |
| AI audit defects | 36 | 0 | 144 | 100.0% | 20.0% | 33.3% | 0.0% |
| Combined audit defects | 156 | 0 | 24 | 100.0% | 86.7% | 92.9% | 0.0% |
| Reviewed requirement keys | 240 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Architecture components | 180 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Requirement-to-component links | 180 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Requirement-to-test links | 180 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |
| Change impact (components and tests) | 183 | 0 | 0 | 100.0% | 100.0% | 100.0% | — |

## Integrity and reproducibility

- Combined audit accuracy over draft/category pairs including negatives **1596/1620 (98.5%)**.
- Change approval and application: **60/60**.
- Baselines verified after applying changes: **120/120**. Prior baseline hash and frozen manifest preserved: **60/60**.
- Component justification: **180/180** generated components link to an approved requirement.
- Mermaid syntax accepted: **120/120**. Diagrams with content: **60/120**.
- Intake cases staged without writing requirements: **60/60**. Matching candidates successfully promoted with a stable key: **60/60**.
- Unsupported explicit source quotes in accepted outputs: **0/210** (the existing intake guard rejects invalid quotes before they reach these results).
- Intake candidates with a source reference: **270/270**.
- Project NFR suggestions: **0** across 60 successful calls.
- Exact repeat-pair agreement on successful output: **60/60** for intake and **60/60** for semantic audit and NFR suggestions.
- Provider or output failures: **0** intake runs and **0** audit calls.

## Observed gaps

- Intake explicit source spans missed labels in 10 briefs. Example from `college`: the registrar can place overflow applicants on a dated waiting list.
- Combined audit defects missed labels in 8 briefs. Example from `canteen`: 1 → ambiguity

## How to interpret this run

- Intake matches normalized source spans and provenance labels. Semantic entailment requires separate review.
- Audit scores each draft and category once. The false-positive denominator is all unlabelled draft/category pairs in this synthetic corpus. NFR suggestions are run and logged without a gold score.
- Architecture and impact start from separately supplied reviewed trial fixtures so extraction or audit mistakes cannot shield downstream checks. Component and planned-test links are matched by exact names.
- Mermaid scoring checks syntax and reports empty views separately.
- These synthetic labels are provisional and have no independent reviewer agreement. A fake-provider run measures deterministic behavior and known gaps. Live model quality, usability, review time and estimate calibration require separate measurements.
