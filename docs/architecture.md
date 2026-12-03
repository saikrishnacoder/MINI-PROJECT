# Tenor — System Architecture

Tenor is a requirements governance and change-impact workspace for small
software projects. This document describes it in four views, each aimed at a
different reader: a business view for a client, a technical view for someone
operating the system, an engineering view for someone changing the code, and
two sequence diagrams plus an entity diagram for the people building it.

Everything here follows three rules from the project brief:

1. The AI never writes to `requirements`, `requirement_versions`, `baselines`,
   `baseline_requirements`, `trace_links` or `estimates`. It writes only to
   `ai_suggestions`, and a human action promotes a suggestion into a real row
   through a service function.
2. `requirement_versions`, `baselines` and `baseline_requirements` are
   append-only. Database triggers enforce this, not just application code.
3. Hashing, diffing, impact traversal and coverage are deterministic code. AI
   output is advisory and is always labelled as a suggestion.

Diagrams use only `flowchart`, `sequenceDiagram` and `erDiagram`. Labels with
punctuation are quoted, labels contain no HTML, and the only colour used is a
pale blue (`#0b5cad` at low opacity) marking AI-generated steps.

---

## 1. Business view

For the client: who is involved, what the product does for them, and which
outside services take part.

```mermaid
flowchart LR
    client["Client: the person paying for the software"]
    team["Delivery team: freelancer or small agency"]
    approver["Approver: whoever signs off a version"]
    product["Tenor workspace: one shared record of what was agreed"]
    assistant["Outside AI assistant"]
    agreed["Agreed requirements: locked once signed off"]
    changes["Change requests: what someone wants different"]
    effort["Effort and cost notes"]

    client -->|"describes what they need"| product
    team -->|"records and reviews requirements"| product
    product -->|"asks for a second opinion"| assistant
    assistant -.->|"suggests wording only"| product
    product -->|"lists what is waiting for sign-off"| approver
    approver -->|"signs off a version"| agreed
    client -->|"asks for a change"| changes
    changes -->|"is checked against"| agreed
    product -->|"shows effort for each item"| effort
```

The client and the delivery team work in one shared workspace instead of
scattered documents and email threads. Everything the team writes can be
checked by an outside assistant before a person accepts it, so the assistant
suggests and the person decides. Once someone signs off a set of requirements,
that set is frozen: it stays exactly as agreed, and later changes are compared
against it rather than editing it. When a change is requested, the workspace
shows which agreed requirements and effort notes it touches, so the client can
see the cost of the change before saying yes.

---

## 2. Technical view (container level)

For whoever runs or integrates the system: four containers and the protocol on
every arrow.

```mermaid
flowchart LR
    person["Team member using a browser"]
    spa["React single-page app, served as static files"]
    api["FastAPI application: routers, services, AI runner"]
    db[("PostgreSQL 16: records, suggestions, execution log")]
    llm["External LLM provider"]

    person -->|"HTTPS, browser page load"| spa
    spa -->|"HTTPS, JSON over REST, bearer token"| api
    api -->|"SQL over TCP port 5432"| db
    api -->|"HTTPS, JSON REST with API key"| llm
```

The browser only ever loads static files and talks to the API; it never holds
a database connection or a provider key. All traffic between the browser and
the API is HTTPS carrying JSON, and every request after sign-in carries a
bearer token. The API is the only component with a database connection, and it
is also the only component that may call the language model provider, through
one small module. The provider key lives in the API's configuration and is
never sent to the browser.

---

## 3. Engineering view

For developers: the modules inside the API and the database objects that sit
underneath them. Solid arrows are allowed calls.

```mermaid
flowchart TB
    subgraph edge["HTTP layer"]
        routers["Routers: auth, projects, requirements, baselines, changes, suggestions"]
    end

    subgraph domain["Domain services"]
        services["Service functions: hashing, diffing, impact traversal, coverage, promotion"]
    end

    subgraph ailayer["AI layer"]
        runner["AI runner: builds prompts, validates output, records executions"]
        clientmod["ai/client: the only module that calls the provider"]
    end

    subgraph persistence["Persistence"]
        models["SQLAlchemy models: one module per table group"]
        session["Session and unit of work: one transaction per request"]
    end

    subgraph database["PostgreSQL"]
        tables["Tables: core, suggestions, executions, audit"]
        triggers["Triggers: append-only guards, approval checks, suggestion targets"]
    end

    llm["External LLM provider"]

    routers -->|"calls one service function"| services
    services -->|"reads and writes through"| models
    models -->|"uses"| session
    session -->|"SQL"| tables
    services -->|"requests a suggestion"| runner
    runner -->|"calls"| clientmod
    clientmod -->|"HTTPS"| llm
    runner -->|"writes suggestion and execution rows only"| models
    tables -->|"fires on insert, update, delete"| triggers
    triggers -->|"raises an exception that aborts the transaction"| session
```

Who may call whom:

| Caller | May call | Must not call |
| --- | --- | --- |
| Router | one service function | models, session, AI runner, provider |
| Service | models, session, AI runner | provider directly, routers |
| AI runner | `ai/client`, models (suggestion and execution rows only) | routers, core record tables |
| `ai/client` | the provider | anything in the database |
| Trigger | raise an exception | call back into application code |

The routers do no business logic: they validate input, resolve the current
user, call one service function and shape the response. Service functions own
the transaction, which is why promotion of an AI suggestion can only happen
there. The AI runner sits beside the services rather than inside them, so a
provider outage degrades to "no suggestion available" instead of blocking a
save. The database triggers are the last line of defence, and they fire even if
code above them is wrong.

---

## 4. Sequence: approving a baseline

For developers: the write path that freezes a baseline, including the
transaction boundary and each trigger that runs inside it.

```mermaid
sequenceDiagram
    autonumber
    actor R as Reviewer
    participant S as SPA
    participant API as API - baseline router
    participant SVC as Baseline service
    participant DB as PostgreSQL
    participant T as Triggers

    R->>S: click Approve on the draft
    S->>API: POST /baselines/:id/approve
    API->>API: check bearer token and approver role
    API->>SVC: approve_baseline(baseline_id, actor)
    SVC->>DB: BEGIN
    SVC->>DB: SELECT the draft and its requirement versions FOR UPDATE
    DB-->>SVC: rows locked for this transaction
    SVC->>SVC: compute SHA-256 over ordered version ids and content hashes
    SVC->>DB: INSERT INTO baselines with status approved and the hash
    DB->>T: BEFORE INSERT on baselines
    T-->>DB: hash is present and matches the expected shape
    SVC->>DB: INSERT INTO baseline_requirements, one row per version
    DB->>T: BEFORE INSERT on baseline_requirements
    T-->>DB: every referenced version is approved and not deleted
    SVC->>DB: INSERT INTO audit_log with actor, baseline and hash
    SVC->>DB: COMMIT
    DB-->>SVC: committed
    SVC-->>API: baseline id and hash
    API-->>S: 201 with the approved baseline
    S-->>R: baseline shown as approved and locked
    Note over DB,T: any later UPDATE or DELETE on the three append-only tables raises an exception and the transaction rolls back
```

Approving a baseline is one database transaction from the first read to the
commit, so a visitor either sees the whole approved baseline or does not see it
at all. The service locks the draft rows while it works, so two approvers
clicking at the same moment cannot interleave into a half-built baseline. The
fingerprint (a hash) is computed in application code from the ordered list of
version identifiers and their contents, and is stored on the baseline row. The
triggers run inside the same transaction: they check the hash is present and
that every referenced requirement version is itself approved. After the commit,
those tables reject any update or delete, which is what "locked" means here.

---

## 5. Sequence: change request to impact analysis to new baseline

For developers: which steps are deterministic code and which are AI
suggestions. The shaded blocks are AI steps.

```mermaid
sequenceDiagram
    autonumber
    actor M as Team member
    participant S as SPA
    participant API as API - change router
    participant CS as Change service
    participant IS as Impact service
    participant RUN as AI runner
    participant P as LLM provider
    participant DB as PostgreSQL

    M->>S: submits a change request
    S->>API: POST /change-requests
    API->>CS: create_change_request(payload, actor)
    CS->>DB: INSERT INTO change_requests with status draft
    DB-->>CS: new change request id
    CS-->>API: change request
    API-->>S: 201 created

    rect rgba(11, 92, 173, 0.08)
    CS->>RUN: suggest revised requirement wording
    RUN->>P: HTTPS request with the requirement text and prompt
    P-->>RUN: proposed wording
    RUN->>DB: INSERT INTO ai_executions and ai_suggestions with status pending
    end

    M->>S: reviews the suggestion
    S->>API: POST /ai-suggestions/:id/accept
    API->>CS: promote_suggestion(suggestion_id, actor)
    CS->>DB: INSERT a new requirement_version and mark the suggestion accepted
    DB-->>CS: new version id

    M->>S: asks for impact analysis
    S->>API: POST /change-requests/:id/impact
    API->>IS: analyse_impact(change_request_id)
    IS->>DB: recursive query over trace_links from the changed version
    DB-->>IS: affected requirements, baselines and coverage
    IS->>IS: compute the deterministic result set

    rect rgba(11, 92, 173, 0.08)
    IS->>RUN: summarise the impact and flag estimate changes
    RUN->>P: HTTPS request with the affected set and prompt
    P-->>RUN: narrative and flags
    RUN->>DB: INSERT INTO ai_executions and ai_suggestions
    end

    IS->>DB: INSERT INTO impact_analyses with the computed result set
    API-->>S: impact report with computation and suggestions kept apart
    M->>S: creates a new baseline from the updated versions
    S->>API: POST /baselines
    API->>CS: create_baseline(...)
    CS->>DB: hash, diff and INSERT new baseline and links, then COMMIT
    DB-->>S: new baseline written, previous baseline unchanged
```

The change is recorded first, before any AI work starts, so the request exists
even if the provider is down. AI steps only ever produce rows in
`ai_suggestions` (with a matching record in `ai_executions`); nothing is
written to a requirement until a person accepts the suggestion, and that
acceptance is what appends a new requirement version. Impact analysis is
deterministic: it walks the trace links with a recursive query and stores the
result, and the AI narrative is stored beside it, never merged into it. The new
baseline is built from the promoted versions, gets its own hash and diff, and
leaves the previous baseline untouched.

---

## 6. Entity relationship diagram

For developers: tables, keys and relationships.

```mermaid
erDiagram
    USERS {
        uuid id PK
        text email UK
        text password_hash
        timestamptz created_at
    }
    PROJECTS {
        uuid id PK
        text name
        uuid owner_id FK
        timestamptz created_at
    }
    PROJECT_MEMBERS {
        uuid project_id PK
        uuid user_id PK
        text role
    }
    REQUIREMENTS {
        uuid id PK
        uuid project_id FK
        text code
        text title
        uuid current_version_id FK
    }
    REQUIREMENT_VERSIONS {
        uuid id PK
        uuid requirement_id FK
        int version_no
        text statement
        text status
        text content_hash
        uuid created_by FK
    }
    BASELINES {
        uuid id PK
        uuid project_id FK
        int version_no
        text status
        text content_hash
        text diff_from_previous
        uuid approved_by FK
        timestamptz approved_at
    }
    BASELINE_REQUIREMENTS {
        uuid baseline_id PK
        uuid requirement_version_id PK
    }
    TRACE_LINKS {
        uuid id PK
        uuid from_version_id FK
        uuid to_version_id FK
        text link_type
    }
    CHANGE_REQUESTS {
        uuid id PK
        uuid project_id FK
        uuid requirement_id FK
        text status
        text description
    }
    IMPACT_ANALYSES {
        uuid id PK
        uuid change_request_id FK
        uuid baseline_id FK
        jsonb affected_set
    }
    AI_EXECUTIONS {
        uuid id PK
        uuid project_id FK
        uuid user_id FK
        text task
        text model
        int latency_ms
    }
    AI_SUGGESTIONS {
        uuid id PK
        uuid execution_id FK
        uuid project_id FK
        text target_table
        uuid target_id
        text status
        jsonb payload
        uuid reviewed_by FK
    }

    USERS ||--o{ PROJECT_MEMBERS : "joins"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has members"
    USERS ||--o{ PROJECTS : "owns"
    PROJECTS ||--o{ REQUIREMENTS : "contains"
    REQUIREMENTS ||--o{ REQUIREMENT_VERSIONS : "is versioned as"
    PROJECTS ||--o{ BASELINES : "freezes"
    BASELINES ||--o{ BASELINE_REQUIREMENTS : "lists"
    REQUIREMENT_VERSIONS ||--o{ BASELINE_REQUIREMENTS : "is frozen in"
    REQUIREMENT_VERSIONS ||--o{ TRACE_LINKS : "is source of"
    REQUIREMENT_VERSIONS ||--o{ TRACE_LINKS : "is target of"
    PROJECTS ||--o{ CHANGE_REQUESTS : "receives"
    REQUIREMENTS ||--o{ CHANGE_REQUESTS : "is changed by"
    CHANGE_REQUESTS ||--o{ IMPACT_ANALYSES : "is analysed by"
    BASELINES ||--o{ IMPACT_ANALYSES : "is compared against"
    PROJECTS ||--o{ AI_EXECUTIONS : "logs"
    USERS ||--o{ AI_EXECUTIONS : "requests"
    AI_EXECUTIONS ||--o{ AI_SUGGESTIONS : "produces"
    USERS ||--o{ AI_SUGGESTIONS : "reviews"
```

A requirement is a stable identity with a code, while each wording of it is a
separate row in `requirement_versions`; that is why history is never lost and
why a baseline can point at exact wordings. A baseline is a set of those
wordings, listed in `baseline_requirements`, which is the join table that the
append-only triggers protect. Trace links connect one requirement version to
another, so impact analysis can follow them from the changed version out to
everything that depends on it. `ai_executions` records every call made to the
provider and `ai_suggestions` records what came back and who reviewed it, and
those two tables are the only place AI output is allowed to land.

---

## Assumptions

These are flows your brief did not pin down. Each one is easy to change; say
which should go the other way and the diagram and text will follow.

1. **Drafts are not stored as baselines.** I assumed the approve action
   *inserts* the approved baseline row rather than updating a status column on
   an existing one, because `baselines` is append-only. If drafts live in the
   table with `status = draft`, then the trigger must allow exactly one
   `draft -> approved` transition, and the sequence diagram gains an `UPDATE`.
2. **Hash input.** The baseline hash covers the ordered list of requirement
   version ids and their individual content hashes, computed in the service,
   never in the database.
3. **Trigger set.** I showed three guards: hash present on `baselines`, every
   referenced version approved in `baseline_requirements`, and no update or
   delete on the three append-only tables. The exact trigger names and the
   audit table are placeholders.
4. **Promotion creates a new version.** Accepting an AI suggestion inserts a
   new `requirement_versions` row and marks the suggestion accepted; it never
   edits the existing version.
5. **Impact analysis runs synchronously** inside the request, so there is no
   queue or background worker. The AI narrative is generated in the same call
   but stored as a separate suggestion.
6. **One transaction per request**, committed by the service, with no explicit
   savepoints.
7. **`impact_analyses` stores one baseline id** (the baseline the change was
   measured against) rather than a range.
8. **ER table list.** Build Guide section 8.1 is not in this repository, so the
   entity diagram is built from the tables named in your brief and design rules
   (core records, `ai_suggestions`, `ai_executions`). Paste 8.1's list and I
   will regenerate it exactly, including any `estimates` or audit tables it
   names.
