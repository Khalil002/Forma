# Phase 8: Implementation planning

This folder turns the requirements and design of phases 1–7 into a delivery plan for one part-time developer:
milestones from an empty repository to the R1 Android release, an ordered backlog, the first sprints in detail,
the testing and deployment strategies, and the main delivery risks. R1 is planned in detail; R2–R6 at release and
epic level.

| Document | Contents |
|---|---|
| [Milestones and roadmap](milestones.md) | Milestones M0–M8 and the R1 release with goals, scope, exit criteria, estimates and dependencies; R1 Gantt chart; R2–R6 roadmap; forecast range and re-planning rules |
| [Product backlog](backlog.md) | Epics and 114 ordered R1 backlog items (stories, enablers, spikes, operations, content) with requirement, use-case and rule links, story points, priority and milestone; requirement coverage; later epics |
| [Sprint plan](sprint-plan.md) | Sprints 1–3 in detail (goal, items, capacity check), the outline of sprint 4, and the sprint rhythm: ceremonies for a solo developer, GitHub Projects board, labels, issue forms |
| [Task breakdown](task-breakdown.md) | Two representative stories broken into tasks across server, app, shared rules and tests: logging a set offline, and a program conflict during sync push |
| [Testing strategy](testing-strategy.md) | Test pyramid per component, shared test vectors, contract tests, sync and durability tests, performance, security, accessibility and localization checks, coverage targets, test naming and traceability, test data, CI gates |
| [Deployment strategy](deployment-strategy.md) | Environments, versioning, CI/CD pipelines, pull-based deployment to the home server, database and device migrations, Android release tracks, backups and restore drills, monitoring, rollback, host migration, release checklist |
| [Delivery risks](delivery-risks.md) | Top delivery risks with indicators, mitigations and responses |

---

## 1. Plan at a glance

| Item | Value |
|---|---|
| Team | One developer who is also product owner and operator |
| Capacity | 10–12 hours a week (20–24 hours per sprint) |
| Sprint length | 2 weeks, Monday to Sunday; sprint 1 starts on 2027-01-04 |
| Planning velocity | 10 story points per sprint until measured (re-forecast after sprint 3) |
| R1 size | 114 backlog items, 431 story points, 9 milestones |
| R1 forecast | 45 sprints plus a year-end break: **early October 2028** (range July 2028 – February 2029) |
| First personal use in the gym | End of M6, May 2028 |
| Beta | Google Play internal testing track during M8 (summer 2028) |

## 2. Planning assumptions

- **Capacity is part-time and uneven.** 10–12 hours a week, typically a few weekday evenings and a longer weekend
  block. Weeks with less time are absorbed by velocity averaging, not by working more the next week.
- **Two-week sprints.** One week is too short to finish a meaningful slice in 10–12 hours, and the planning
  overhead would be a larger share of the time; four weeks delays feedback and makes the forecast coarse. Two
  weeks gives 20–24 hours per sprint, enough for one or two stories plus an enabler.
- **No deadline, but a forecast.** Dates are a forecast from measured velocity, not commitments. Scope is the
  variable: must requirements are kept, should items have a cut line ([backlog](backlog.md#cut-line)).
- **Breaks are planned.** A two-week break at the end of each year is in the schedule; other holidays reduce the
  capacity of the sprint they fall in.
- **Everything runs on free tiers or one-off costs.** Public repository (free GitHub Actions minutes), GHCR, EAS
  Build free tier, Cloudflare free plan, Resend, R2, UptimeRobot, Healthchecks.io, Sentry developer plan. Expected
  costs before R3: a domain name (about $10 a year) and the Google Play registration fee ($25 once). A reference
  phone for NFR-02 may be bought second-hand if the developer's own phone does not qualify.
- **Design is done.** Phases 1–7 settle requirements, architecture, schemas, contract and screens. Gaps found
  while building are resolved in the pull request that finds them and recorded as an ADR when they are
  significant.
- **Tools.** GitHub (repository, Issues, Projects, Actions, Releases), Docker, Android Studio emulator, a physical
  Android phone, Expo development builds.

## 3. Estimation and capacity

Story points measure size and uncertainty together. The scale is calibrated to focused hours for a single
developer so that the first forecast is usable before velocity is measured; after three sprints, measured velocity
replaces the calibration.

| Points | Meaning | Typical effort |
|---|---|---|
| 1 | Trivial, fully understood change | up to 2 h |
| 2 | Small change in one area | 2–4 h |
| 3 | A few files in one or two areas, known approach | 4–7 h |
| 5 | Crosses layers (for example server, contract and app) or has some unknowns | 8–12 h |
| 8 | Several layers and real unknowns; the largest size allowed in a sprint | 13–20 h |
| 13 | Too big: split before planning | – |

**Capacity per sprint.**

| Use | Hours |
|---|---|
| Available (2 weeks × 10–12 h) | 20–24 |
| Planning, refinement, review and retrospective | about 2 |
| Operations and maintenance (Dependabot merges, monitoring, monthly restore drill), from M3 | about 1.5 |
| Backlog work | about 17–20, i.e. **10 points** at the calibration above |

Sprints commit 8–11 points. Spikes are time-boxed: when the box is spent, the spike ends with the best decision
available and any follow-up becomes a new backlog item.

## 4. Definition of Ready

A backlog item can enter a sprint when:

1. It states the user value (stories) or the enabled capability (enablers), and links its requirement, use-case,
   business-rule and screen IDs.
2. Its acceptance criteria exist: the `AC-…` criteria from the
   [acceptance criteria](../02-specification/acceptance-criteria.md), or new Given/When/Then criteria for enablers
   and gaps. A spike states its question, time box and expected output.
3. The design it relies on is identified (document and section); open product questions are answered or split
   into a spike.
4. API changes are known and, if any, the contract change is written; database or device schema changes are
   identified.
5. Dependencies are done or scheduled earlier in the same sprint.
6. It is estimated at 8 points or less, and the test approach is noted (levels and planned `TC-` IDs).
7. For UI stories: the strings, the accessibility behaviour (labels, focus order, touch targets) and the empty,
   loading, offline and error states are known from the UI design.

## 5. Definition of Done

### 5.1 Backlog item

1. **Acceptance.** Every acceptance criterion is met. Each automated one has at least one test named
   `TC-<requirement>-<n>` that declares the `AC-` and `BR-` IDs it verifies
   ([testing-strategy §9](testing-strategy.md#9-traceability)); demonstration and inspection criteria have an
   entry in the release checklist.
2. **Tests.** Tests exist at the levels the [testing strategy](testing-strategy.md) prescribes. A business-rule
   change starts with a test-vector change and both implementations pass it.
3. **CI.** All required checks are green: lint, typecheck, unit and integration tests, ArchUnit and Spring Modulith
   checks, test vectors, coverage gates, contract lint, breaking-change and drift checks, localization checks,
   security scans and the commit-title check.
4. **Contract first.** API changes are made in `packages/api-contract/openapi.yaml` in the same or an earlier pull
   request; generated code is not committed.
5. **Migrations.** Server schema changes come as a new Flyway migration that follows the expand-and-contract rule;
   local schema changes come with a Drizzle migration, an upgrade fixture and, if a snapshot shape changes, a
   snapshot schema version bump ([deployment-strategy §5–6](deployment-strategy.md#5-database-migrations)).
6. **UI quality.** Strings exist in EN and ES, interactive elements have accessibility labels and roles and meet
   48 dp, light and dark themes are checked, and screenshots are attached to the pull request.
7. **Security and privacy.** No secrets in code; no passwords, tokens, email addresses or training data in logs;
   new endpoints are in the authorization suite.
8. **Documentation.** Design documents are updated when the implementation deviates from them; significant
   decisions get an ADR; operational changes update the runbooks in `infra/runbooks/`.
9. **Traceability.** The pull request links its issue and lists the requirement, AC and BR IDs; the traceability
   report shows the new tests.
10. **Merged.** Squash-merged into protected `main` with a Conventional Commits title; the issue is closed and the
    board item is in Done. Server changes reach production with the next server release.

Checks apply from the backlog item that introduces them: for example, localization checks from FORMA-016 (M1) and
the traceability report from FORMA-019 (M2). Until a check exists, the pull request states the equivalent
manually (for example, the list of new `TC-` IDs).

### 5.2 Sprint

The sprint goal is met or explicitly re-planned at the review; the increment on `main` is green and, from M3,
deployed; a short demo (recording or screenshots) is attached to the sprint review issue; velocity is recorded;
one improvement from the retrospective is added to the next sprint.

### 5.3 Milestone

All exit criteria in [milestones.md](milestones.md) are met; every must item of the milestone is Done; the
traceability report covers the milestone's acceptance criteria; no open severity 1 or 2 bugs; the forecast is
updated.

### 5.4 Release

The [release checklist](deployment-strategy.md#12-release-checklist) is complete: all must requirements of the
release pass their verification method (SRS §7), 100 % of the release's acceptance criteria and business rules
are covered by passing tests, non-functional measurements are recorded, and release notes are published.

## 6. Bugs and unplanned work

| Severity | Definition | Handling |
|---|---|---|
| 1 | Data loss or corruption, security or privacy breach, sync stuck for users, production down | Stop current work, fix and release as soon as possible; a regression test is mandatory; incident note in the runbook log |
| 2 | A must requirement broken with no workaround | Planned into the current or next sprint |
| 3 | Workaround exists or cosmetic | Ordered in the backlog like any other item |

Bugs are estimated like stories, except severity 1, which is tracked by time spent. Any lost or overwritten user
data counts as severity 1, even if the sync log allows recovery.

## 7. Working agreements

- **Work in progress.** At most two items in progress (one main item and one small or blocked one).
- **Small pull requests.** One backlog item per pull request where possible; large items land behind incomplete
  screens that are not reachable from navigation, never behind long-lived branches.
- **Branches and commits.** `type/FORMA-nnn-short-name` branches; Conventional Commits pull-request titles with the
  area as scope (for example `feat(app): log a set offline (FORMA-504)`).
- **Self-check before merging.** The pull-request template's checklist mirrors the Definition of Done; the
  developer reads the full diff on GitHub before merging, a day later for changes to sync, authentication or
  migrations.
- **Protect the energy.** No more than one sprint in a row above 11 points; a sprint after a milestone may be
  lighter to clear technical debt.
