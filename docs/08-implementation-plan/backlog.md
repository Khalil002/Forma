# Forma: Product backlog (R1)

This is the ordered product backlog for release R1 (Android core), from repository bootstrap to the Android beta.
Each item traces to the requirements in the [SRS](../02-specification/srs.md), the
[use cases](../02-specification/use-cases.md), the [business rules](../02-specification/business-rules.md) and the
screens of the [information architecture](../07-ui-ux/information-architecture.md). Milestones are described in
[milestones.md](milestones.md); the first sprints are planned in [sprint-plan.md](sprint-plan.md).

## 1. Conventions

| Field | Values |
|---|---|
| ID | `FORMA-nnn`. The hundreds digit groups items by area: `0xx` foundations (`001–049`) and operations (`050–099`), `1xx` accounts, `2xx` sync, `3xx` exercise library, `4xx` programs, `5xx` logging, `6xx` rest timer, `7xx` records, `8xx` hardening, `9xx` beta and release. A few cross-cutting items carry the number of the area where they were first planned; the Epic column is authoritative. IDs are never reused; an item that moves to another milestone keeps its ID. |
| Type | **Story**: user-visible behaviour with acceptance criteria. **Enabler**: technical work that stories depend on (tooling, infrastructure, test suites). **Spike**: time-boxed research that ends in a recorded decision. **Ops**: operating the production environment. **Content**: data or text (exercise data, translations, legal notices). |
| Links | Requirement IDs first, then use cases (`UC-`), business rules (`BR-`), screens (`SCR-`), risks (`RK-`) or ADRs. |
| SP | Story points on the Fibonacci scale, calibrated in [README §3](README.md#3-estimation-and-capacity). Items of 13 points or more are split before they enter a sprint. |
| Pri | MoSCoW priority inherited from the requirement (enablers needed by a must requirement are **M**). |
| Rank | Global order: rank 1 is worked first; the order respects dependencies. |

**Ordering rules.** The backlog is ordered by, in turn: (1) dependencies, (2) risk reduction (sync, rest-timer
alerts and exercise licensing are de-risked early, RK-3, RK-4, RK-5), (3) value for an end-to-end slice, and (4)
priority. Each feature milestone adds its own sync unit to the sync core built in M2, so every feature is synced
and tested offline from the start rather than at the end.

## 2. Epics

| Epic | Name | Scope | Items | Story points |
|---|---|---|---|---|
| EP-00 | Foundations and tooling | Monorepo, contract pipeline, server and app skeletons, CI, test-vector runners, localization and design-system foundations | 19 | 60 |
| EP-01 | Operations and environments | Domain, home server, production stack, image release, deploy agent, backups, monitoring, host migration dry run | 9 | 31 |
| EP-1 | Accounts and preferences | Registration, email verification, sessions, password reset, settings, sign-out | 14 | 58 |
| EP-2 | Synchronization | Push, pull, outbox, scheduler, status, recovery, retention, scenario and convergence tests | 12 | 57 |
| EP-3 | Exercise library | Licensed import, catalog feed, library screens, custom exercises, personal notes | 12 | 45 |
| EP-4 | Programs | Program rules, editor, program unit with conflict copies, activation, next workout, skip | 11 | 49 |
| EP-5 | Workout logging | Start, log, modify, finish or discard, recover, history, durability | 16 | 63 |
| EP-6 | Rest timer | Timer service, native countdown notification, alerts, vendor verification | 5 | 18 |
| EP-7 | Records and summary | PR rules, in-workout badges, records tab, workout summary | 4 | 16 |
| EP-8 | Quality, localization and accessibility | Performance, security scans, migrations, accessibility, Spanish, usability | 7 | 22 |
| EP-9 | Android beta and release | Play Console, release pipeline, tester privacy notice, release checklist, beta round | 5 | 12 |
| **Total** | | | **114** | **431** |

## 3. Ordered backlog

Totals: **114 items, 431 story points** for R1. Milestone point totals are used for the forecast in [milestones.md](milestones.md).

### M0 Foundations (41 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 1 | FORMA-001 | Repository bootstrap: folder layout, README, CONTRIBUTING, licence file check, `.env.example` policy | Enabler | EP-00 | O4 · CD-1 | 2 | M |
| 2 | FORMA-002 | Protected `main`, PR template with traceability section, Conventional Commits check, labels, issue forms, Projects board | Enabler | EP-00 | CD-2 · NFR-13 | 2 | M |
| 3 | FORMA-003 | pnpm workspaces, Turborepo and shared TypeScript, ESLint and Prettier configuration (`packages/config`) | Enabler | EP-00 | ADR-0009 | 3 | M |
| 4 | FORMA-004 | CI baseline for TypeScript packages: lint, typecheck, test with Turborepo cache and path filters; required checks | Enabler | EP-00 | NFR-13 | 3 | M |
| 5 | FORMA-005 | Contract package: OpenAPI document moved to `packages/api-contract`, Spectral rules, Redocly lint, oasdiff breaking-change gate | Enabler | EP-00 | COM-02, COM-03 · ADR-0008 | 3 | M |
| 6 | FORMA-006 | `@forma/api-client` generated with openapi-typescript and openapi-fetch; codegen drift check | Enabler | EP-00 | COM-02 | 2 | M |
| 7 | FORMA-007 | Server skeleton: Gradle Kotlin DSL, Java 25, Spring Boot 4.2, module packages, Spring Modulith and ArchUnit rules, JaCoCo domain gate, server CI job | Enabler | EP-00 | NFR-12 · ADR-0001, ADR-0012 | 5 | M |
| 8 | FORMA-008 | Server code generation from the contract, problem+json error mapping, structured JSON logging, `/health` and `/meta` | Enabler | EP-00 | COM-02, COM-03, SEC-03, NFR-14 | 3 | M |
| 9 | FORMA-009 | Flyway baseline (V1, V2), application and migration database roles, Testcontainers PostgreSQL 18 base class, migration test | Enabler | EP-00 | NFR-11 · ADR-0004 | 3 | M |
| 10 | FORMA-010 | Local stack: Docker Compose (PostgreSQL, API, Mailpit) and task-runner commands | Enabler | EP-00 | NFR-11 | 2 | M |
| 11 | FORMA-011 | `@forma/domain` package and cross-language test-vector runners (TypeScript and Java) with BR-OWN-04 unit vectors | Enabler | EP-00 | NFR-12, NFR-13 · BR-OWN-04 · ADR-0011 | 3 | M |
| 12 | FORMA-012 | App skeleton: Expo SDK 58, Expo Router groups, composition root, import-boundary lint rules, Jest and React Native Testing Library, development build | Enabler | EP-00 | ADR-0006 | 5 | M |
| 13 | FORMA-013 | Walking skeleton: the app shows the server version from `/meta` through the generated client against the local stack | Enabler | EP-00 | COM-02, COM-03 | 2 | M |
| 14 | FORMA-014 | Security workflows: CodeQL, dependency review, gitleaks, licence report, Trivy; grouped Dependabot updates; actions pinned to SHAs | Enabler | EP-00 | SEC-05 · CD-1 | 3 | M |

### M1 Accounts (61 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 15 | FORMA-015 | Device database foundation: Drizzle on expo-sqlite, WAL and `synchronous=FULL`, unit of work, safe migration runner with pre-migration copy | Enabler | EP-00 | SW-01, NFR-01 · ADR-0007 | 3 | M |
| 16 | FORMA-016 | Localization foundation: `@forma/i18n` (EN, ES), runtime language switch, locale formatters, missing-key and hard-coded-string checks | Enabler | EP-00 | UI-03, UI-04, NFR-08 | 3 | M |
| 17 | FORMA-017 | Design tokens package and base components (buttons, fields, cards, sheets, dialogs, chips), light and dark themes, Inter and Material Design Icons | Enabler | EP-00 | UI-01, UI-02, UI-06, NFR-15 | 5 | M |
| 18 | FORMA-301 | Spike: exercise data sources and licence review (data and media), attribution requirements, curated R1 subset | Spike | EP-3 | EXER-03, SW-04 · RK-5 | 3 | M |
| 19 | FORMA-101 | Registration API: credential rules with breached-password list, Argon2id hashing, unverified account | Story | EP-1 | ACC-01, SEC-01 · UC-01 · BR-ACC-01 | 5 | M |
| 20 | FORMA-102 | Transactional email: notification module, EN and ES templates, SMTP adapter, durable event publication | Enabler | EP-1 | SW-03 · BR-ACC-05, BR-ACC-07 | 5 | M |
| 21 | FORMA-103 | Email verification: single-use links, POST confirm page, re-send limit, registration ticket exchange | Story | EP-1 | ACC-01 · UC-01 · BR-ACC-07 | 5 | M |
| 22 | FORMA-104 | Sessions: sign-in, ES256 access tokens, rotating refresh tokens with reuse detection, sign-out, revocation | Story | EP-1 | ACC-03, ACC-06, NFR-05 · UC-02, UC-04 · BR-ACC-03 | 8 | M |
| 23 | FORMA-105 | Sign-in lockout and per-IP rate limiting | Story | EP-1 | ACC-03, NFR-05 · UC-02 · BR-ACC-04 | 3 | M |
| 24 | FORMA-106 | Password reset with revocation of all sessions | Story | EP-1 | ACC-04 · UC-03 · BR-ACC-05 | 3 | M |
| 25 | FORMA-107 | App: Welcome and Create account with unit and language defaults | Story | EP-1 | ACC-01, ACC-02 · UC-01 · BR-ACC-01, BR-ACC-02 · SCR-01, SCR-02 | 5 | M |
| 26 | FORMA-108 | App: Verify email screen, App Links, registration ticket exchange | Story | EP-1 | ACC-01 · UC-01 · BR-ACC-07 · SCR-03 | 3 | M |
| 27 | FORMA-109 | App: Sign in and Forgot password, session manager with secure token storage and refresh | Story | EP-1 | ACC-03, ACC-04, ACC-06, SEC-02 · UC-02, UC-03 · SCR-04, SCR-05 | 5 | M |
| 28 | FORMA-110 | `/me` and device registration | Story | EP-1 | ACC-03 · UC-02 | 2 | M |
| 29 | FORMA-111 | Authentication and per-endpoint authorization test suites generated from the contract | Enabler | EP-1 | NFR-05, NFR-06 | 3 | M |

### M2 Sync core (63 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 30 | FORMA-201 | Server push: per-user lock and sequence, `sync_change`, batch and change idempotency, handler registry, last-arriving-wins policy, sync log, owner check | Enabler | EP-2 | SYNC-02, SYNC-03 · UC-22 · BR-SYNC-01, BR-SYNC-02, BR-SYNC-06 | 8 | M |
| 31 | FORMA-202 | Server pull: change-feed pages with deletion markers and device acknowledgements | Enabler | EP-2 | SYNC-02 · UC-22 · BR-SYNC-05 | 5 | M |
| 32 | FORMA-203 | Device outbox, `sync_unit_meta`, batch builder (push rank, 100 units, 1 MB), push client and outcome applier | Enabler | EP-2 | SYNC-02, NFR-01 · BR-SYNC-01, BR-SYNC-06 | 8 | M |
| 33 | FORMA-204 | Device pull applier with echo suppression and protection of units with pending changes | Enabler | EP-2 | SYNC-02 · UC-22 | 5 | M |
| 34 | FORMA-205 | Preferences sync unit end to end with deterministic ID | Story | EP-2 | ACC-05, SYNC-02 · UC-05 · BR-OWN-04, BR-SYNC-01 | 3 | M |
| 35 | FORMA-206 | Sync scheduler: triggers, single flight, backoff with jitter, Retry-After, 401 and 426 handling | Story | EP-2 | SYNC-02, SYNC-04, COM-03, NFR-04 · BR-SYNC-06, BR-SYNC-08 | 5 | M |
| 36 | FORMA-207 | Sync status: Today chip, Profile sync card with Sync now, blocked-changes list | Story | EP-2 | SYNC-04 · UC-22 | 3 | M |
| 37 | FORMA-208 | First sync screen and initial download after sign-in | Story | EP-2 | ACC-03, SYNC-02 · UC-01, UC-02 · SCR-06 | 2 | M |
| 38 | FORMA-209 | Units and language settings with lossless display conversion and runtime language switch | Story | EP-1 | ACC-05, UI-04 · UC-05 · BR-OWN-04 · SCR-60, SCR-61, SCR-62 | 5 | M |
| 39 | FORMA-210 | Sign out: pending-changes warning, in-progress guard, local data wipe | Story | EP-1 | ACC-07, UI-06 · UC-04 · BR-ACC-06 | 3 | M |
| 40 | FORMA-211 | Sync scenario test kit: multi-device scenario DSL on Testcontainers and a contract-validating fake server for the app | Enabler | EP-2 | SYNC-02, SYNC-03, NFR-13 | 5 | M |
| 41 | FORMA-018 | Android E2E harness: e2e APK built in CI, emulator job, Maestro smoke flow with Mailpit, nightly workflow | Enabler | EP-00 | NFR-01, NFR-13 | 5 | M |
| 42 | FORMA-019 | Traceability report: TC, AC and BR extraction from test reports, coverage matrix published as a CI artifact | Enabler | EP-00 | NFR-13 | 3 | M |
| 43 | FORMA-601 | Spike: background rest-timer alert (scheduled notification, exact alarm, chronometer) on three vendors' phones | Spike | EP-6 | TIMER-04 · BR-TIMER-03 · RK-4 | 3 | M |

### M3 Production environment (28 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 44 | FORMA-051 | Domain, Cloudflare DNS and email domain authentication (SPF, DKIM, DMARC) | Ops | EP-01 | SW-03, COM-01 · ADR-0010, ADR-0014 | 2 | M |
| 45 | FORMA-052 | Home server provisioning and hardening (Ubuntu LTS, LUKS with TPM, ufw, SSH keys, unattended upgrades, Docker) as a runbook | Ops | EP-01 | NFR-09, NFR-11 · RK-1, RK-2 | 5 | M |
| 46 | FORMA-053 | Production Compose stack: hardened containers, secret files, Cloudflare Tunnel, WAF and rate-limit rules | Ops | EP-01 | COM-01, SEC-04, NFR-05 | 3 | M |
| 47 | FORMA-054 | API release pipeline: release-please, image build, SBOM, Trivy, keyless cosign signature, GHCR | Ops | EP-01 | NFR-11, SEC-05 | 3 | M |
| 48 | FORMA-055 | Pull-based deploy agent: signed-release check, pre-deploy dump, readiness wait, automatic rollback, heartbeat | Ops | EP-01 | NFR-09, NFR-11, NFR-14 | 5 | M |
| 49 | FORMA-056 | Backups: pg_dump and restic to object storage, retention, heartbeat, restore script and first restore drill | Ops | EP-01 | NFR-10 | 5 | M |
| 50 | FORMA-057 | Monitoring and alerting: uptime probe, job heartbeats, disk check, security-event summary, Sentry for server and app with scrubbing | Ops | EP-01 | NFR-09, NFR-14 | 3 | M |
| 51 | FORMA-058 | Production email links: App Links verification (`assetlinks.json`), confirm and reset pages on the public domain | Ops | EP-01 | ACC-01, ACC-04 · BR-ACC-05, BR-ACC-07 | 2 | M |

### M4 Exercise library (42 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 52 | FORMA-302 | Exercise import pipeline: repeatable importer recording source and licence per exercise, curated R1 subset, unlicensed entries rejected | Enabler | EP-3 | EXER-03, SW-04 | 5 | M |
| 53 | FORMA-303 | Spanish names and descriptions for the curated built-in library | Content | EP-3 | EXER-02, NFR-08 | 5 | M |
| 54 | FORMA-304 | Exercise media in object storage with attribution metadata and cache headers | Enabler | EP-3 | EXER-02, EXER-03 | 3 | M |
| 55 | FORMA-305 | Catalog change feed with ETag, 304 and public edge caching | Story | EP-3 | EXER-01 · UC-06 | 3 | M |
| 56 | FORMA-306 | Device catalog sync and normalized search key | Story | EP-3 | EXER-01, SYNC-01 · UC-06 | 3 | M |
| 57 | FORMA-307 | Exercises screen: search, muscle and equipment filters, picker mode, offline | Story | EP-3 | EXER-01 · UC-06 · SCR-30 | 5 | M |
| 58 | FORMA-308 | Exercise detail with offline media placeholder and attribution; About and licences screen | Story | EP-3 | EXER-02, EXER-03 · UC-06 · SCR-31, SCR-65 | 3 | M |
| 59 | FORMA-309 | Create and edit custom exercises with name and locked-field rules | Story | EP-3 | EXER-04 · UC-07 · BR-EX-01, BR-EX-03, BR-EX-05 · SCR-32 | 5 | M |
| 60 | FORMA-310 | Archive and restore custom exercises | Story | EP-3 | EXER-04 · UC-07 · BR-EX-02 · SCR-33 | 2 | M |
| 61 | FORMA-311 | Custom exercise sync unit: handler, name-collision suffix, locked-field rejection; device adapter | Story | EP-3 | EXER-04, SYNC-03 · UC-22 · BR-EX-01, BR-EX-05, BR-SYNC-03 | 5 | M |
| 62 | FORMA-312 | Personal exercise note with the `exercise_note` sync unit | Story | EP-3 | EXER-05 · UC-08 · BR-EX-04 | 3 | M |

### M5 Programs (47 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 63 | FORMA-401 | Program rules in `@forma/domain` and Java: sequence, position, completion, deleted next, start choice, rest resolution; vectors | Enabler | EP-4 | PROG-02, PROG-07, PROG-09 · BR-PROG-03, BR-PROG-05, BR-PROG-06, BR-PROG-07, BR-PROG-09, BR-PROG-10 | 5 | M |
| 64 | FORMA-402 | Program sync unit: validator, persistence with member diff, handler; device adapter | Story | EP-4 | PROG-01, SYNC-02 · UC-22 · BR-SYNC-09 | 5 | M |
| 65 | FORMA-403 | Program conflict on push: server keeps its version, deterministic conflict copy, device notice and badge | Story | EP-4 | SYNC-03 · UC-22 · BR-SYNC-03, BR-SYNC-04 | 8 | M |
| 66 | FORMA-404 | Programs list and program settings: create, length type, default rest | Story | EP-4 | PROG-01, PROG-02, PROG-07 · UC-09 · SCR-20, SCR-21 | 3 | M |
| 67 | FORMA-405 | Program editor: weeks and program workouts (add, rename, reorder, delete, duplicate) | Story | EP-4 | PROG-01, PROG-05, PROG-06 · UC-10 · SCR-23 | 8 | M |
| 68 | FORMA-406 | Planned exercise: planned sets with tracking-type targets, program note, rest override | Story | EP-4 | PROG-03, PROG-04, PROG-07 · UC-10 · BR-LOG-07 · SCR-24 | 5 | M |
| 69 | FORMA-407 | Delete a program, keeping history names and clearing the active program | Story | EP-4 | PROG-05 · UC-10 · BR-PROG-08, BR-PROG-09 | 2 | M |
| 70 | FORMA-408 | Training state unit and Activate program with start choice | Story | EP-4 | PROG-09 · UC-11 · BR-PROG-02, BR-PROG-10 · SCR-11 | 5 | M |
| 71 | FORMA-409 | Today: next-workout card and Program complete state | Story | EP-4 | PROG-09 · UC-11 · BR-PROG-03, BR-PROG-06 · SCR-10 | 3 | M |
| 72 | FORMA-410 | Skip the next workout with the `skipped_entry` unit | Story | EP-4 | PROG-10 · UC-19 · BR-PROG-04 | 3 | M |

### M6 Workout logging offline (63 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 73 | FORMA-501 | Workout rules in `@forma/domain`: set values, unilateral auto-fill, workout factory, finish pruning, naming, previous performance, auto-finish; vectors | Enabler | EP-5 | LOG-03, LOG-04, LOG-05, LOG-07 · BR-LOG-02, BR-LOG-03, BR-LOG-06, BR-LOG-07, BR-LOG-08, BR-LOG-09, BR-LOG-10, BR-LOG-12 | 5 | M |
| 74 | FORMA-502 | Start a programmed workout (next or chosen) into the active workout screen, with in-progress guard | Story | EP-5 | LOG-01, LOG-03 · UC-12 · BR-LOG-01, BR-LOG-02, BR-LOG-03 · SCR-12, SCR-40 | 5 | M |
| 75 | FORMA-503 | Start an empty workout | Story | EP-5 | LOG-02 · UC-13 · BR-LOG-10 | 2 | M |
| 76 | FORMA-504 | Log a set offline: set row, one-tap done, validation feedback | Story | EP-5 | LOG-04, LOG-09, SYNC-01, UI-05, NFR-02, NFR-16 · UC-14 · BR-LOG-07 · SCR-40 | 5 | M |
| 77 | FORMA-505 | Number keypad with locale decimal separator and steppers | Story | EP-5 | LOG-04, UI-04, NFR-16 | 5 | M |
| 78 | FORMA-506 | Set options: set type, to failure, RPE, delete | Story | EP-5 | LOG-04, LOG-06 · UC-14 · SCR-42 | 3 | M |
| 79 | FORMA-507 | Unilateral sets with auto-fill | Story | EP-5 | LOG-05 · UC-14 · BR-LOG-06 | 2 | M |
| 80 | FORMA-508 | Modify a workout in progress: add, remove, reorder, replace exercises; add, remove, reorder sets | Story | EP-5 | LOG-06 · UC-15 · BR-PROG-01, BR-LOG-03 · SCR-44 | 5 | M |
| 81 | FORMA-509 | Previous performance with tap-to-copy | Story | EP-5 | LOG-07 · UC-12 · BR-LOG-09 | 3 | M |
| 82 | FORMA-510 | Workout and exercise notes; personal and program notes shown together | Story | EP-5 | LOG-08, EXER-05, PROG-04 · UC-15 · BR-EX-04 · SCR-45 | 2 | M |
| 83 | FORMA-511 | Finish and discard: confirmation, pruning, timing, position advance | Story | EP-5 | LOG-10, LOG-11 · UC-17, UC-18 · BR-LOG-04, BR-LOG-05, BR-LOG-08, BR-LOG-11, BR-PROG-05, BR-PROG-06 | 5 | M |
| 84 | FORMA-512 | Workout sync unit: server handler with set-shape validation; device adapter; record-cache invalidation hook | Story | EP-5 | SYNC-02, SYNC-03 · UC-22 · BR-SYNC-03, BR-SYNC-07, BR-SYNC-09 | 5 | M |
| 85 | FORMA-513 | Recover the in-progress workout and auto-finish on open, with the auto-finish setting | Story | EP-5 | LOG-09, LOG-15 · UC-23 · BR-LOG-12 · SCR-63 | 3 | M |
| 86 | FORMA-514 | History list with skipped entries | Story | EP-5 | LOG-12 · UC-20 · SCR-50 | 3 | M |
| 87 | FORMA-515 | Workout detail, edit mode and delete for finished workouts | Story | EP-5 | LOG-13 · UC-20 · BR-PR-08 · SCR-51 | 5 | M |
| 88 | FORMA-516 | Durability suite: force-stop and emulator reboot mid-workout | Enabler | EP-5 | NFR-01, LOG-09 | 5 | M |

### M7 Rest timer, records and summary (31 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 89 | FORMA-602 | `forma-countdown` local Expo module (Kotlin): chronometer notification and exact-alarm check | Enabler | EP-6 | TIMER-04, SW-02 · BR-TIMER-03 | 5 | M |
| 90 | FORMA-603 | Rest timer service: automatic and manual start, pause, resume, ±15 s, skip, persisted state, stop on finish | Story | EP-6 | TIMER-01, TIMER-02, TIMER-03 · UC-16 · BR-PROG-07, BR-TIMER-01, BR-TIMER-02, BR-TIMER-04 | 5 | M |
| 91 | FORMA-604 | Rest timer bar and sheet; alerts permission explainer | Story | EP-6 | TIMER-02, TIMER-03, TIMER-04, HW-01 · UC-16 · SCR-41, SCR-66 | 3 | M |
| 92 | FORMA-605 | Rest-alert verification protocol on vendor phones | Enabler | EP-6 | TIMER-04 · BR-TIMER-03 · RK-4 | 2 | M |
| 93 | FORMA-701 | Records rules in `@forma/domain`: counted sets, e1RM, volume, bests, set badges, exercise records; vectors | Enabler | EP-7 | STAT-01, STAT-02 · BR-PR-01..09 | 5 | M |
| 94 | FORMA-702 | PR badges during the workout with baseline cache and invalidation | Story | EP-7 | STAT-02, NFR-02 · UC-14 · BR-PR-08, BR-PR-09 | 5 | M |
| 95 | FORMA-703 | Records tab in exercise detail | Story | EP-7 | STAT-01 · UC-21 · SCR-31 | 3 | M |
| 96 | FORMA-704 | Workout summary | Story | EP-7 | LOG-14 · UC-17 · SCR-43 | 3 | M |

### M8 Hardening, localization, accessibility and Android beta (55 points)

| Rank | ID | Title | Type | Epic | Links (requirements · use cases · rules · screens) | SP | Pri |
|---|---|---|---|---|---|---|---|
| 97 | FORMA-801 | Sync recovery: epoch change, full resync, recovery re-push, local tombstones | Story | EP-2 | SYNC-03, NFR-10 · BR-SYNC-05 | 5 | M |
| 98 | FORMA-802 | Multi-device convergence property tests and the full AC-SYNC scenario suite | Enabler | EP-2 | SYNC-02, SYNC-03 · BR-SYNC-01..09 · RK-3 | 5 | M |
| 99 | FORMA-803 | Retention jobs: tombstone purge, sync log after 90 days, batch records, expired tokens and sessions | Enabler | EP-2 | SYNC-03 · BR-SYNC-05 | 3 | M |
| 100 | FORMA-804 | Sync latency test (NFR-04) and on-device set-completion benchmark (NFR-02) | Enabler | EP-8 | NFR-02, NFR-04 | 5 | M |
| 101 | FORMA-805 | k6 load suite and baseline run on the home server | Enabler | EP-8 | NFR-03 | 3 | M |
| 102 | FORMA-806 | OWASP ZAP baseline and API scans in the nightly pipeline; findings fixed | Enabler | EP-8 | NFR-05, COM-01 | 3 | M |
| 103 | FORMA-807 | Device migration upgrade tests with fixture databases | Enabler | EP-8 | NFR-01, SW-01 | 3 | M |
| 104 | FORMA-808 | Accessibility pass: scanner, TalkBack, contrast, touch targets, font scaling | Enabler | EP-8 | UI-01, NFR-15 | 3 | M |
| 105 | FORMA-809 | Spanish UI completion, language check and pseudo-localization pass | Content | EP-8 | UI-03, NFR-08 | 3 | M |
| 106 | FORMA-810 | Usability test with three lifters | Enabler | EP-8 | UI-05, NFR-16 | 2 | M |
| 107 | FORMA-811 | Host migration dry run following the VPS runbook | Ops | EP-01 | NFR-11 | 3 | M |
| 108 | FORMA-112 | Change email address | Story | EP-1 | ACC-11 · BR-ACC-07 · SCR-64 | 3 | S |
| 109 | FORMA-411 | Program guide on first program and on demand | Story | EP-4 | PROG-08 · UC-09 · SCR-22 | 2 | S |
| 110 | FORMA-901 | Google Play developer account, store listing and internal testing track | Ops | EP-9 | O4 | 2 | M |
| 111 | FORMA-902 | Android release pipeline: EAS Build and Submit, versionCode, Play App Signing, release hardening flags | Ops | EP-9 | COM-01, SEC-02 | 3 | M |
| 112 | FORMA-903 | Beta tester privacy notice and consent, linked in the app and the store listing | Content | EP-9 | NFR-07 | 2 | M |
| 113 | FORMA-904 | Release checklist and generated release notes in the release workflow | Ops | EP-9 | NFR-13 | 2 | M |
| 114 | FORMA-905 | Beta round: tester onboarding, feedback form, triage | Enabler | EP-9 | NFR-16 · O1 | 3 | M |

### Cut line

Everything above is planned for R1. The two **should** items in M8 (FORMA-112 change email, FORMA-411 program
guide) form the cut line: if the forecast slips by more than two sprints at the start of M8, they move to R2 and
the decision is recorded against ACC-11 and PROG-08, as SRS §7 requires for unmet S requirements.

## 4. Recurring work (not in the point totals)

Recurring work is planned as capacity, not as backlog points (see [README §3](README.md#3-estimation-and-capacity)).

| Work | Cadence | Handling |
|---|---|---|
| Dependabot pull requests (Gradle, pnpm, Actions, base images) | Weekly, grouped | Merged during the weekly operations slot when CI is green; majors become backlog items |
| Expo SDK upgrade | About three times a year | Created as an enabler (typically 3–5 points) in the sprint after the SDK's first patch release |
| Spring Boot minor upgrade | Twice a year | Enabler (2–3 points) |
| Restore drill (NFR-10) | Monthly, from M3 | Operations slot, logged in the restore-drill log |
| Bugs | As found | Severity rules in [README §6](README.md#6-bugs-and-unplanned-work) |

## 5. Requirement coverage

Every R1 requirement in the SRS (functional, interface, security and non-functional) is covered by at least one
backlog item. NFR-17 is verified by architecture inspection and has no R1 work. Acceptance tests for each
requirement are mapped in [testing-strategy.md §9](testing-strategy.md#9-traceability).

| Requirement | Backlog items |
|---|---|
| ACC-01 | FORMA-101, FORMA-103, FORMA-107, FORMA-108, FORMA-058 |
| ACC-02 | FORMA-107 |
| ACC-03 | FORMA-104, FORMA-105, FORMA-109, FORMA-110, FORMA-208 |
| ACC-04 | FORMA-106, FORMA-109, FORMA-058 |
| ACC-05 | FORMA-205, FORMA-209 |
| ACC-06 | FORMA-104, FORMA-109 |
| ACC-07 | FORMA-210 |
| ACC-11 | FORMA-112 |
| EXER-01 | FORMA-305, FORMA-306, FORMA-307 |
| EXER-02 | FORMA-303, FORMA-304, FORMA-308 |
| EXER-03 | FORMA-301, FORMA-302, FORMA-304, FORMA-308 |
| EXER-04 | FORMA-309, FORMA-310, FORMA-311 |
| EXER-05 | FORMA-312, FORMA-510 |
| PROG-01 | FORMA-402, FORMA-404, FORMA-405 |
| PROG-02 | FORMA-401, FORMA-404 |
| PROG-03 | FORMA-406 |
| PROG-04 | FORMA-406, FORMA-510 |
| PROG-05 | FORMA-405, FORMA-407 |
| PROG-06 | FORMA-405 |
| PROG-07 | FORMA-401, FORMA-404, FORMA-406 |
| PROG-08 | FORMA-411 |
| PROG-09 | FORMA-401, FORMA-408, FORMA-409 |
| PROG-10 | FORMA-410 |
| LOG-01 | FORMA-502 |
| LOG-02 | FORMA-503 |
| LOG-03 | FORMA-501, FORMA-502 |
| LOG-04 | FORMA-501, FORMA-504, FORMA-505, FORMA-506 |
| LOG-05 | FORMA-501, FORMA-507 |
| LOG-06 | FORMA-506, FORMA-508 |
| LOG-07 | FORMA-501, FORMA-509 |
| LOG-08 | FORMA-510 |
| LOG-09 | FORMA-504, FORMA-513, FORMA-516 |
| LOG-10 | FORMA-511 |
| LOG-11 | FORMA-511 |
| LOG-12 | FORMA-514 |
| LOG-13 | FORMA-515 |
| LOG-14 | FORMA-704 |
| LOG-15 | FORMA-513 |
| TIMER-01 | FORMA-603 |
| TIMER-02 | FORMA-603, FORMA-604 |
| TIMER-03 | FORMA-603, FORMA-604 |
| TIMER-04 | FORMA-601, FORMA-602, FORMA-604, FORMA-605 |
| STAT-01 | FORMA-701, FORMA-703 |
| STAT-02 | FORMA-701, FORMA-702 |
| SYNC-01 | FORMA-306, FORMA-504 |
| SYNC-02 | FORMA-201, FORMA-202, FORMA-203, FORMA-204, FORMA-205, FORMA-206, FORMA-208, FORMA-211, FORMA-402, FORMA-512, FORMA-802 |
| SYNC-03 | FORMA-201, FORMA-211, FORMA-311, FORMA-403, FORMA-512, FORMA-801, FORMA-802, FORMA-803 |
| SYNC-04 | FORMA-206, FORMA-207 |
| UI-01 | FORMA-017, FORMA-808 |
| UI-02 | FORMA-017 |
| UI-03 | FORMA-016, FORMA-809 |
| UI-04 | FORMA-016, FORMA-209, FORMA-505 |
| UI-05 | FORMA-504, FORMA-810 |
| UI-06 | FORMA-017, FORMA-210 |
| HW-01 | FORMA-604 |
| SW-01 | FORMA-015, FORMA-807 |
| SW-02 | FORMA-602 |
| SW-03 | FORMA-102, FORMA-051 |
| SW-04 | FORMA-301, FORMA-302 |
| COM-01 | FORMA-051, FORMA-053, FORMA-806, FORMA-902 |
| COM-02 | FORMA-005, FORMA-006, FORMA-008, FORMA-013 |
| COM-03 | FORMA-005, FORMA-008, FORMA-013, FORMA-206 |
| SEC-01 | FORMA-101 |
| SEC-02 | FORMA-109, FORMA-902 |
| SEC-03 | FORMA-008 |
| SEC-04 | FORMA-053 |
| SEC-05 | FORMA-014, FORMA-054 |
| NFR-01 | FORMA-015, FORMA-203, FORMA-018, FORMA-516, FORMA-807 |
| NFR-02 | FORMA-504, FORMA-702, FORMA-804 |
| NFR-03 | FORMA-805 |
| NFR-04 | FORMA-206, FORMA-804 |
| NFR-05 | FORMA-104, FORMA-105, FORMA-111, FORMA-053, FORMA-806 |
| NFR-06 | FORMA-111 |
| NFR-07 | FORMA-903 |
| NFR-08 | FORMA-016, FORMA-303, FORMA-809 |
| NFR-09 | FORMA-052, FORMA-055, FORMA-057 |
| NFR-10 | FORMA-056, FORMA-801 |
| NFR-11 | FORMA-009, FORMA-010, FORMA-052, FORMA-054, FORMA-055, FORMA-811 |
| NFR-12 | FORMA-007, FORMA-011 |
| NFR-13 | FORMA-004, FORMA-011, FORMA-211, FORMA-018, FORMA-019, FORMA-904 |
| NFR-14 | FORMA-008, FORMA-055, FORMA-057 |
| NFR-15 | FORMA-017, FORMA-808 |
| NFR-16 | FORMA-504, FORMA-505, FORMA-810, FORMA-905 |

## 6. Later releases (epic level)

Later releases are kept at epic level and broken into stories during the last milestone of the previous release.
Point figures are order-of-magnitude estimates used for the long-range forecast in
[milestones.md §4](milestones.md#4-later-releases-r2r6).

| Release | Epic | Requirements | Estimate (points) |
|---|---|---|---|
| R2 | Progress charts and workout calendar | STAT-03, STAT-04 | 35 |
| R2 | Body tracking: `body` module, `body_entry` unit, entry screens, charts | BODY-01, BODY-02, BODY-03 | 40 |
| R2 | On-device progress photos with sign-out warning | BODY-04 | 15 |
| R2 | Platform upkeep: PostgreSQL 19 upgrade, on-device encryption review | NFR-11, security-architecture §5 | 10 |
| R3 | Web foundation: Next.js app, backend-for-frontend sessions, shared tokens | WEB-01, WEB-02 · ADR-0015 | 40 |
| R3 | Resource endpoints for the web (programs, workouts, history, exercises, preferences) and Java records | WEB-01, WEB-02 · BR-PR | 50 |
| R3 | Web screens: history, records, charts, program editor | WEB-01, WEB-02 | 50 |
| R3 | Public programs: publish, browse, search and rank, like, copy, report | PROG-11, PROG-15..18 · BR-PUB-01..04 | 50 |
| R3 | Data export and account deletion | ACC-08, ACC-09 · BR-OWN-05, BR-OWN-06 | 20 |
| R3 | Public launch readiness: privacy policy, size limits, closed test, production track | NFR-07 · BR-LIM-01 | 30 |
| R4 | Trainer applications, admin approval, trainer–trainee links | TRN-01..03, ADM-01 | 60 |
| R4 | Sending programs, trainee data views on mobile and web | TRN-04, PROG-13, EXER-06 | 60 |
| R4 | Admin tools: public programs, built-in exercises, reports | PROG-12, PROG-18, EXER-07 | 40 |
| R5 | Follows, profile visibility, follow requests | SOC-01, SOC-02 | 70 |
| R6 | Google and Apple sign-in | ACC-10 | 30 |
| R6 | iOS build and App Store release | CB-4 | 50 |
| R6 | Plans, subscriptions and entitlements | NFR-17 | 90 |
| R6 | More languages and automatic progression | NFR-08, PROG-14 | 80 |
