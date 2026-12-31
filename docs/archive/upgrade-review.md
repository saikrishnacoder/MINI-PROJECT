# Historical upgrade review

This dated review and benchmark snapshot is retained for provenance; its findings
are not current operating instructions. Use the maintained [backend](../backend.md),
[frontend](../frontend.md) and [database](../database.md) guides for current
procedures.

## Release verification · 22 December 2026

The public Startup Ideas library now supports saved comparisons, keyboard
search, topic filtering and list or grid views. Bookmarks stay in the browser.
The mobile staging test saves an idea, reloads the collection and checks that
opening its template fills in the project name.

### Semantic audit

Both prompts ran against the same 20 public synthetic briefs, with three
drafts per brief. Each row counts a defect category once per draft. The
baseline uses stored v2 findings. The candidate replays saved v3 findings
through the final evidence checks in isolated PostgreSQL projects. The
comparison excludes deterministic checks and project-wide NFR suggestions.

| Gemini Flash Lite | Prompt | Correct | Extra | Missed | Precision | Recall |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 3.1 (production) | v2 | 60 | 32 | 0 | 65.2% | 100% |
| 3.1 (production) | v3 | 60 | 5 | 0 | 92.3% | 100% |
| 3.5 | v2 | 43 | 2 | 17 | 95.6% | 71.7% |
| 3.5 | v3 | 60 | 0 | 0 | 100% | 100% |

Neither model lost any previously detected labels. Five extra production-model
flags remain on the third drafts of garden, library, museum, shop and tools.
They concern the scope of an export and which events bound its duration.
Both can be genuine issues in other requirements, so those checks remain.

The examples share templates and were used during tuning. Their provisional
labels cover ambiguity, testability, completeness and atomicity. Performance
on unseen briefs and other categories remains unmeasured.

## Original review · 21 December 2026

This review covers the local working tree, including pending changes. Local
`main` was five commits behind the cached `origin/main`. Several incoming
changes already appear in the working files. Reconcile those versions before
publishing and include the untracked files imported by the application and CI.

## Phase 1 · Protect test data

The PostgreSQL fixture previously trusted any explicit test URL before dropping
tables. It now requires a distinct database name ending in `_test` and verifies
the connected database name inside the schema reset transaction. Four regression
cases cover a regular database name, a matching application name, the maintenance
database and an overlong identifier. A test database is still disposable.
Use a dedicated PostgreSQL role with access only to the intended test resources.

## Phase 2 · Keep pending work visible

Project Overview previously selected the newest change even if a rejected
request hid an older review. It now skips withdrawn changes and puts unfinished
work, including approved changes awaiting application, ahead of rejected or
applied decisions. Within each group the newest request wins. An integration
test exercises two proposals on the same baseline.

## Phase 3 · Keep copied decisions accurate

Applying an approved change adds the sealed baseline to its summary. The
clipboard confirmation now belongs to the exact text copied. An end-to-end
component test follows approval, copying, application and clipboard refusal,
then verifies that the manual copy field includes the new baseline.

## Phase 4 · Make verification repeatable

CI now installs frontend dependencies from the lockfile, checks the sample
workflow and impact types, checks SEO after the build, runs the smoke harness
unit tests and checks Python formatting and lint across the API and evaluation
code. The smoke harness tests use mocks and do not contact staging.

Local verification covered 170 backend tests, 86 frontend tests and six smoke
harness tests. Ruff, ESLint, Prettier, the scoped TypeScript check, the build
and noindex SEO checks passed. The offline benchmark used one synthetic brief
three times. All three changes applied and all six baseline checks passed.
The fake provider recovered 22.2% of explicit intake spans and none of the
open questions. These results describe the fixture and fake provider only.

## Follow-up before release

1. Run the merged revision in hosted CI and smoke-test a designated staging
   deployment. Verify invitations and sign-in with the staging mail setup.
2. Build with the intended public origin and verify canonical links, sitemap
   entries and indexing policy. The local build omitted a public origin.
3. Expand the labeled dataset across multiple project types before assessing
   a live provider. Track explicit spans and open questions separately.
4. Measure first interaction on a mobile device with the 3D view enabled.
   The lazy-loaded Three.js chunk exceeds 500 kB minified. Compare it with
   the fallback view before changing the rendering strategy.
