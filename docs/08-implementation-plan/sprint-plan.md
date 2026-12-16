# Forma: Sprint plan

The first three sprints are planned in detail; sprint 4 is outlined to close milestone M0. Later sprints follow the
rhythm in §3 and are planned at their own planning session from the top of the [backlog](backlog.md).

Capacity and the point scale are defined in [README §3](README.md#3-estimation-and-capacity): 20–24 available
hours per sprint, about 2 hours of ceremonies, a commitment of 8–11 points.

---

## 1. Sprint calendar for M0

| Sprint | Dates | Goal | Committed | Stretch |
|---|---|---|---|---|
| S1 | 2027-01-04 – 2027-01-17 | A protected, CI-checked monorepo that builds from a clean clone | 10 | FORMA-005 |
| S2 | 2027-01-18 – 2027-01-31 | The contract drives the build: linted, breaking-change checked, generating the TypeScript client; the server skeleton builds and tests in CI | 10 | FORMA-008 |
| S3 | 2027-02-01 – 2027-02-14 | The server answers `/health` and `/meta` through generated interfaces against a migrated PostgreSQL, locally and in CI | 8 | FORMA-011 |
| S4 | 2027-02-15 – 2027-02-28 | The app shows the server version through the generated client; shared rules run in both languages; security scans on every pull request | 10 | – |

## 2. Sprints 1–3 in detail

### Sprint 1 (2027-01-04 – 2027-01-17)

**Sprint goal.** A protected, CI-checked monorepo that anyone can clone and build.

| Item | Points | Done when |
|---|---|---|
| FORMA-001 Repository bootstrap | 2 | Folders `app/`, `server/`, `packages/`, `test-vectors/`, `infra/`, `docs/` exist with a README each; root README explains the project, the stack and how to run it; CONTRIBUTING describes branches, Conventional Commits and the Definition of Done; `.gitignore` and `.env.example` rules in place; licence file confirmed |
| FORMA-002 Protected `main`, PR template, labels, issue forms, Projects board | 2 | Branch protection: pull requests only, squash merge, required checks, linear history; PR-title check for Conventional Commits; labels and issue forms of §4 created; Projects board with the fields and views of §3.3; R1 backlog imported as issues with points, priority and milestone |
| FORMA-003 pnpm workspaces, Turborepo, shared config | 3 | `pnpm install` at the root sets up all packages; `packages/config` exports the strict TypeScript base, ESLint (including import rules) and Prettier configuration; `turbo run lint typecheck test` runs across packages; Node and pnpm versions pinned |
| FORMA-004 CI baseline for TypeScript packages | 3 | `clients` workflow runs on pull requests with path filters and the Turborepo cache; Actions pinned to commit SHAs with minimal `GITHUB_TOKEN` permissions; the `clients` and `pr-title` checks are required on `main` |

**Capacity check.**

| | Hours |
|---|---|
| Available | 20–24 |
| Planning (longer in sprint 1: board and field set-up is part of FORMA-002) | 1 |
| Review and retrospective | 1 |
| Committed work: 10 points | 17–20 |
| **Margin** | 0–2 |

The margin is thin because sprint 1 carries tool set-up; FORMA-005 is a stretch item only. Risk: GitHub Projects
and branch-protection set-up takes longer than expected. Response: import the backlog as issues in sprint 2.

**Review demo.** A pull request with a deliberately wrong title and a lint error is blocked; fixing both lets it
merge.

### Sprint 2 (2027-01-18 – 2027-01-31)

**Sprint goal.** The OpenAPI contract drives the build: it is linted and checked for breaking changes, it
generates the TypeScript client, and the server skeleton builds and tests in CI.

| Item | Points | Done when |
|---|---|---|
| FORMA-005 Contract package | 3 | The Phase 6 OpenAPI document is moved to `packages/api-contract/openapi.yaml` (the design folder keeps a link); a Spectral ruleset enforces the api-design rules (`operationId`, `security`, problem responses, examples, naming); Redocly lint passes; oasdiff compares with `main` and fails on breaking changes; `contract` workflow required |
| FORMA-006 `@forma/api-client` | 2 | `pnpm generate` produces types with openapi-typescript and a thin openapi-fetch client with the `Forma-App-Version` and `Forma-Platform` headers; generated files are git-ignored; CI regenerates and fails on drift; a typecheck test calls `getMeta` |
| FORMA-007 Server skeleton | 5 | Gradle Kotlin DSL with version catalog and Java 25 toolchain; Spring Boot 4.2 application `dev.forma`; empty module packages per [server design §1.1](../06-detailed-design/server-design.md#11-package-layout); Spring Modulith `verify()` test; ArchUnit rules (domain has no Spring or JPA imports, adapters not referenced by application code); JaCoCo report with the domain gate configured; `server` workflow required |

**Capacity check.**

| | Hours |
|---|---|
| Available | 20–24 |
| Ceremonies | 2 |
| Committed work: 10 points | 17–20 |
| **Margin** | 0–2 |

Risk: Spring Boot 4.2 and Gradle plugin versions for Java 25 need fiddling. Response: pin to the versions in the
tech stack and record any deviation as an ADR; FORMA-008 stays a stretch item.

**Review demo.** Removing a required property from a response schema in a pull request makes the contract check
fail with the oasdiff report; the server CI job shows the Modulith and ArchUnit tests.

### Sprint 3 (2027-02-01 – 2027-02-14)

**Sprint goal.** The server answers `/health` and `/meta` through generated interfaces against a migrated
PostgreSQL 18, locally through Docker Compose and in CI.

| Item | Points | Done when |
|---|---|---|
| FORMA-008 Server code generation, errors, logging, `/health` and `/meta` | 3 | openapi-generator (`interfaceOnly`) generates interfaces and DTOs with Bean Validation in the Gradle build; `MetaController` and `HealthController` implement them; unknown properties are rejected (SEC-03); a `ProblemDetail` mapper produces the api-design error model; ECS JSON logs with request ID; `MockMvcTester` tests validate responses against the contract |
| FORMA-009 Flyway baseline, roles, Testcontainers | 3 | V1 and V2 from the [database design](../05-database/migrations/) applied by Flyway with a dedicated migration role; the application role has no DDL rights; a Testcontainers PostgreSQL 18 base class is shared by integration tests; a migration test applies all migrations to an empty database and checks `flyway validate` |
| FORMA-010 Local stack | 2 | `infra/compose/compose.dev.yaml` runs PostgreSQL, the API and Mailpit; a task runner (`just` or `make`) provides `up`, `down`, `logs`, `test`, `generate`; `.env.example` documents every variable; the root README's quick start works from a clean clone |

**Capacity check.**

| | Hours |
|---|---|
| Available | 20–24 |
| Ceremonies | 2 |
| Committed work: 8 points | 14–17 |
| **Margin** | 1–8 |

The commitment is deliberately lower: the first two sprints usually spill over, and the first contact between the
Phase 5 baseline migration and Flyway may reveal fixes. If the margin is unused, FORMA-011 (`@forma/domain` and the
test-vector runners, 3 points) is pulled in.

**Review demo.** `docker compose up` from a clean clone, then `curl /api/v1/meta` returns the minimum app version;
an invalid request returns `application/problem+json`.

### Sprint 4 outline (2027-02-15 – 2027-02-28)

FORMA-012 App skeleton (5), FORMA-013 Walking skeleton (2), FORMA-014 Security workflows (3), plus FORMA-011 if it
was not pulled into sprint 3. The M0 milestone review at the end of sprint 4 checks the exit criteria in
[milestones.md](milestones.md#m0-foundations-s1s4-41-points) and replaces the planning velocity with the measured
average.

## 3. Sprint rhythm

### 3.1 Ceremonies adapted for one person

The ceremonies keep their purpose (commit to a goal, inspect the increment, improve the way of working) but drop
everything that only serves coordination between people. Total: about two hours per sprint.

| When | Ceremony | Time | What happens |
|---|---|---|---|
| Day 1 (Monday) | Planning | 30–45 min | Check the calendar and set the sprint's capacity; write the sprint goal first; pull Ready items from the top of the backlog until the capacity is reached; name one stretch item; create the sprint issue |
| Day 8 | Mid-sprint check | 10–15 min | Is the goal still reachable? If not, cut scope now (move the lowest item back) rather than on day 14 |
| Day 10 or 11 | Refinement | 20–30 min | Bring the next sprint's candidates to the Definition of Ready; split anything at 13 points; turn open questions into spikes |
| Day 14 (Sunday) | Review | 20–30 min | Demo the increment on a device or emulator and record a short clip or screenshots in the sprint issue; check the milestone exit criteria; record velocity; update the burn-up and forecast |
| Day 14 | Retrospective | 10–15 min | Keep, stop, try; choose one improvement and add it to the next sprint |
| Weekly, from M3 | Operations slot | 30 min | Alerts and heartbeats, Dependabot merges, disk and backup status; monthly restore drill in the first slot of each month |

**Sprint issue.** One issue per sprint (template in §4.3) holds the goal, capacity, committed items, the demo and
the retrospective's chosen improvement. It doubles as a public log of progress for the portfolio.

### 3.2 Metrics

| Metric | Source | Used for |
|---|---|---|
| Velocity (points done per sprint, rolling three-sprint average) | Projects "Estimate" field of Done items | Forecast ([milestones §5](milestones.md#5-forecast-and-re-planning)) |
| R1 burn-up (done vs total points) | Projects insights chart | Scope creep visibility |
| Cycle time per item | Projects "In progress" to "Done" dates | Spotting items that should have been split |
| Escaped defects (bugs found after Done) | `type/bug` issues linked to a closed item | Testing-strategy adjustments |
| Unplanned hours | Sprint issue | Capacity assumptions for operations |

### 3.3 GitHub Projects board

One project, "Forma", with these fields and views.

| Column (Status) | Meaning | Rule |
|---|---|---|
| Backlog | Ordered product backlog | Order = rank |
| Ready | Meets the Definition of Ready | The next one or two sprints' worth |
| Sprint | Committed to the current sprint | Filled at planning |
| In progress | Being worked on | At most 2 items |
| In review | Pull request open, CI running, self-check pending | Leaves when merged |
| Done | Merged and, for server work, in a release | Set automatically when the issue closes |

| Field | Type | Values |
|---|---|---|
| Status | Single select | As above |
| Sprint | Iteration | Two weeks, starting 2027-01-04, with a two-week break each year-end |
| Estimate | Number | Story points |
| Priority | Single select | Must, Should, Could |
| Type | Single select | Story, Enabler, Spike, Ops, Content, Bug, Chore |
| Area | Single select | server, app, shared-domain, contract, infra, docs, web (R3) |
| Milestone | GitHub milestone | M0–M8, R1 (due dates from [milestones.md](milestones.md)) |
| Parent | Sub-issues | Epic issues EP-00 … EP-9 as parents of their items |

Views: **Current sprint** (board filtered by the current iteration), **Backlog** (table ordered by rank, grouped by
milestone), **Roadmap** (milestones on the iteration timeline), **Bugs** (open `type/bug` by severity). Built-in
workflows move new issues to Backlog, opened pull requests to In review and closed issues to Done.

## 4. Labels and templates

### 4.1 Labels

| Group | Labels |
|---|---|
| Type | `type/story`, `type/enabler`, `type/spike`, `type/ops`, `type/content`, `type/bug`, `type/chore` |
| Area | `area/server`, `area/app`, `area/shared-domain`, `area/contract`, `area/infra`, `area/docs`, `area/i18n`, `area/web` |
| Priority | `prio/must`, `prio/should`, `prio/could` |
| Severity (bugs) | `sev/1`, `sev/2`, `sev/3` |
| Change flags | `contract-change`, `breaking-change` (requires a new API version), `db-migration`, `device-migration`, `snapshot-schema` |
| Status | `blocked`, `needs-decision` |
| Other | `dependencies` (Dependabot), `release:R1` … `release:R6`, `good first issue` (for outside contributors after R3) |

### 4.2 Issue forms (`.github/ISSUE_TEMPLATE/`)

| Form | Fields |
|---|---|
| `story.yml` | User story sentence; requirement, use-case, rule and screen IDs; acceptance criteria (AC IDs or Given/When/Then); design references; contract or schema changes; planned test levels and TC IDs; Definition of Ready checklist |
| `enabler.yml` | Capability enabled; items it unblocks; acceptance criteria; requirement or ADR links; test approach |
| `spike.yml` | Question; time box (points); options to compare; expected output (decision record, prototype, measurements) |
| `bug.yml` | Steps to reproduce; expected and actual; severity; app version and Android version; device model; sync status shown; server version from `/meta`; whether data was lost |
| `ops.yml` | Change to production; runbook affected; rollback plan; maintenance window if any |
| `sprint.yml` | Sprint number and dates; goal; capacity; committed items; stretch item; review notes and demo link; retrospective improvement |

Blank issues are disabled; security problems are reported privately through GitHub's private vulnerability
reporting, described in `SECURITY.md`.

Example (`story.yml`, abridged):

```yaml
name: Story
description: User-visible behaviour with acceptance criteria
labels: ["type/story"]
body:
  - type: textarea
    id: story
    attributes:
      label: Story
      placeholder: As a lifter, I want … so that …
    validations:
      required: true
  - type: input
    id: links
    attributes:
      label: Requirement, use-case, rule and screen IDs
      placeholder: LOG-04 · UC-14 · BR-LOG-07 · SCR-40
    validations:
      required: true
  - type: textarea
    id: acceptance
    attributes:
      label: Acceptance criteria
      placeholder: AC-LOG-04-1, AC-LOG-04-2, or Given / When / Then
    validations:
      required: true
  - type: checkboxes
    id: ready
    attributes:
      label: Definition of Ready
      options:
        - label: Design references identified
        - label: Contract and schema changes identified
        - label: Estimated at 8 points or less
        - label: Test levels and TC IDs planned
```

### 4.3 Pull-request template

Sections: summary; `Closes #…`; requirement, AC and BR IDs; tests added (`TC-` IDs); contract, database, device
or snapshot schema changes (with the change-flag labels); screenshots for UI; and a checklist that mirrors the
[Definition of Done](README.md#5-definition-of-done) (strings in EN and ES, accessibility labels, no sensitive data
in logs, docs or ADR updated, migration tested from the previous release).
