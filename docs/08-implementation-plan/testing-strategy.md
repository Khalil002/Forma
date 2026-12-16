# Forma: Testing strategy

This strategy defines how Forma's requirements are verified: which tests exist at which level for each component,
how business rules are kept identical in TypeScript and Java, how sync and data durability are tested, how the
non-functional thresholds are measured, and how every test traces back to an acceptance criterion. It implements
NFR-12 (domain coverage), NFR-13 (every business rule tested, CI blocks merging) and the verification methods of
[SRS §7](../02-specification/srs.md#7-verification).

---

## 1. Principles

1. **Rules are tested where they live, once per language.** Business rules are pure functions in
   `@forma/domain` and in the server's domain packages; both run the same JSON test vectors (ADR-0011).
2. **Real infrastructure in integration tests.** PostgreSQL 18 in Testcontainers, SQLite with the real migrations,
   the real OpenAPI contract. No in-memory database substitutes on the server.
3. **The contract is a test oracle.** Server responses and the app's fake server are validated against
   `packages/api-contract/openapi.yaml`.
4. **Offline and failure are normal paths.** Sync, durability and recovery have dedicated suites with fault
   injection, process kills and reboots (NFR-01, RK-3).
5. **Few, valuable end-to-end tests.** Maestro covers the critical journeys on an emulator; everything else is
   tested lower in the pyramid, where tests are fast and precise.
6. **Every test is traceable.** Acceptance tests carry `TC-` IDs and declare the `AC-` and `BR-` IDs they verify
   (§9).

## 2. Test levels by component

```mermaid
flowchart TB
    e2e["End to end on Android (Maestro)<br/>critical journeys, durability, conflicts"]
    comp["Component and screen tests (React Native Testing Library)<br/>Slice and integration tests (Spring, Testcontainers)"]
    contract["Contract tests<br/>responses and fake server validated against OpenAPI"]
    unit["Unit and property tests<br/>domain rules, services, policies, sync engine"]
    vectors["Shared test vectors<br/>same JSON cases in TypeScript and Java"]
    e2e --- comp --- contract --- unit --- vectors
```

### 2.1 Server (Spring Boot)

| Level | Scope | Tools | Share of tests | Runs |
|---|---|---|---|---|
| Domain unit | Value objects, aggregates, conflict policies, rule classes (`SetValueRules`, `ProgramSequence`, `PositionRules`, `ConflictCopyFactory`) | JUnit 5, AssertJ, jqwik | ~50 % | Every pull request |
| Application | Use-case services against in-memory fakes of their ports (for example `PushBatchService` with fake repositories) | JUnit 5, AssertJ; Mockito only for ports without a fake | ~20 % | Every pull request |
| Web slice | Controllers through the generated interfaces: status codes, problem+json, validation (SEC-03), security filters; responses validated against the contract | `@WebMvcTest`, `MockMvcTester` | ~10 % | Every pull request |
| Persistence slice | JPA adapters, member diffing, constraints of the [schema](../05-database/schema.md) | `@DataJpaTest` with Testcontainers PostgreSQL 18 | ~10 % | Every pull request |
| Integration | Module tests, event publication, authentication flows with email capture, sync scenarios, Flyway migrations | `@SpringBootTest`, Spring Modulith `@ApplicationModuleTest`, Testcontainers, GreenMail | ~10 % | Every pull request |
| Architecture | Module boundaries; domain free of Spring and JPA; adapters not used by application code | Spring Modulith `verify()`, ArchUnit | A handful | Every pull request |

- One PostgreSQL container is shared per test JVM (singleton container); tests clean up by truncating the tables
  they touched, slice tests roll back.
- **Migration tests.** Every pull request applies all Flyway migrations to an empty database and runs
  `flyway validate`. From the first production release, a second test restores a schema-and-data fixture of the
  last released version and applies the new migrations to it (§10.3).
- **Contract validation.** Response bodies in web-slice and integration tests are validated against the contract's
  component schemas with a JSON Schema 2020-12 validator (OpenAPI 3.1 schemas are JSON Schema), so a field the
  contract does not declare fails the test.

### 2.2 Shared rules and test vectors

| Level | Scope | Tools | Runs |
|---|---|---|---|
| Vectors | Every file under `test-vectors/` whose `implementations` include the runner's language ([shared-domain §9](../06-detailed-design/shared-domain.md#9-cross-language-test-vectors)) | Jest runner `packages/domain/test/vectors.test.ts`; JUnit `TestVectorSuite` (`@TestFactory`) | Every pull request touching `packages/domain`, `server/` or `test-vectors/` |
| TypeScript properties | Invariants that examples miss: unit conversions round-trip exactly, e1RM monotonic in weight, position always valid after any edit | fast-check | Every pull request |
| Java properties | The same invariants for the Java side; conflict-copy determinism | jqwik | Every pull request |

Rules for vectors are those of [shared-domain §9.4](../06-detailed-design/shared-domain.md#94-rules-for-maintaining-vectors):
a rule change starts with a vector change in the same pull request as both implementations; each runner fails on a
vector whose function it does not know; case IDs (`BR-PR-05-001`) are never reused. The `records.*` vectors run in
TypeScript only until the server `records` module arrives in R3, and the Java runner reports them as skipped.

### 2.3 Android app (Expo, React Native)

| Level | Scope | Tools | Share of tests | Runs |
|---|---|---|---|---|
| Unit | Feature services, sync engine parts (`BatchBuilder`, `PushOutcomeApplier`, `BackoffPolicy`, `SyncScheduler`), `RestTimerService`, `SessionManager`, `PrTracker`, formatters | Jest (jest-expo preset), fake clock, fake `AlertScheduler`, fake API | ~50 % | Every pull request |
| Data integration | Repositories, unit of work, outbox writes and Drizzle migrations on SQLite in Node (Drizzle's better-sqlite3 driver with the same schema and SQL migrations as the app) | Jest | ~20 % | Every pull request |
| Sync integration | The sync engine against a fake server that validates every request and response against the contract | Jest, contract schemas | ~10 % | Every pull request |
| Component and screen | Design-system components and screens with real services, an in-memory database and the fake server: states (empty, loading, offline, error), accessibility props, one-tap completion | React Native Testing Library | ~15 % | Every pull request |
| End to end | Critical journeys on an emulator (§2.5) | Maestro | ~5 % | Nightly and before release |

Driver differences between Node's SQLite and expo-sqlite (PRAGMAs, transactions, live queries) are covered by
the end-to-end suite and the device-migration upgrade test that installs the previous release and upgrades it on
the emulator (§3.4).

### 2.4 Contract

| Check | Tool | Gate |
|---|---|---|
| Style and completeness (operation IDs, security, problem responses, examples, naming) | Spectral with the project ruleset; Redocly lint | Every pull request |
| Breaking changes against `main` | oasdiff | Every pull request; a breaking change needs a new API version (api-design §1.1) and the `breaking-change` label |
| Generated code in sync with the contract | `generate` task, then `git diff --exit-code` | Every pull request |
| Server conforms to the contract | Generated interfaces (compile time) and response validation in tests (§2.1) | Every pull request |
| Clients conform to the contract | Generated TypeScript types (compile time) and the contract-validating fake server (§2.3) | Every pull request |

Consumer-driven contract testing (Pact) is not used: the contract is designed first and both sides are generated
from it, so the contract itself is the shared agreement.

### 2.5 End to end on Android (Maestro)

- **Environment.** An e2e build of the app (release configuration with test hooks enabled, pointing to the CI
  host) on an Android emulator with hardware acceleration in GitHub Actions, against the Compose stack (API,
  PostgreSQL, Mailpit) started in the same job.
- **Devices.** API 36 (target SDK) nightly; API 29 (minimum SDK) weekly and before each release.
- **Helpers.** TypeScript scripts built on `@forma/api-client`: read verification and reset links from Mailpit's
  API, act as a second device of the same user (push and pull), stop and start the API container to simulate
  server outages.
- **Selectors.** Flows select elements by accessibility label, so a control without a label fails the flow.
- **R1 flows.** Sign up and verify; sign in on a second device; first program; log a programmed workout offline;
  finish and sync; skip; edit history; rest timer start and stop; program conflict; sync failure and retry; sign
  out with pending changes; change language; durability suite (§3.3).

### 2.6 Web app (R3)

The web app adds Playwright end-to-end tests, React Testing Library component tests and axe-core accessibility
checks, and reuses the contract-validating fake server. The server's authorization suite is extended to the
web resource endpoints and, in R4, to trainer and admin roles.

## 3. Sync and durability testing

### 3.1 Server scenario tests

A small test DSL (FORMA-211) drives several devices of one or more users against the real server and database:

```java
scenario()
    .device("A").push(program("PPL").edited("A1")).expect(APPLIED)
    .device("B").pushBasedOn(1, program("PPL").edited("B1")).expect(KEPT_SERVER_CREATED_COPY)
    .device("B").retryLastBatch().expectSameResponse()
    .server().hasProgram("PPL", edit("A1")).hasProgram("PPL (conflict copy)", edit("B1"))
    .syncLog().hasEntry(COPIED);
```

Every scenario of [sync-architecture §12](../04-architecture/sync-architecture.md#12-scenarios) and every
`AC-SYNC` criterion has a scenario test, plus the edit-versus-delete matrix of §6.3 for each unit type.

### 3.2 Convergence property tests

jqwik generates random histories for one user with two or three devices: edits, deletes and creates of every
R1 unit type, interleaved pushes and pulls, lost responses, retries and duplicate change IDs. After all devices
have synced, the test checks:

1. **Convergence.** Every device and the server hold the same units with the same versions.
2. **Nothing lost.** Every snapshot a device pushed is either the current server version, in the sync log, or a
   conflict copy (SYNC-03).
3. **No duplicates.** No unit exists twice; a workout is stored once however often it was sent (BR-SYNC-01).
4. **Monotonic versions.** The per-user sequence only increases, and pulls never return a change twice after its
   acknowledgement.

The device side of these tests is a small reference model of the outbox and outcome rules in Java, checked
against the TypeScript sync engine by shared scenario files in `test-vectors/sync/`.

### 3.3 Durability (NFR-01) and crash recovery

| Case | Method | Expected |
|---|---|---|
| App killed after a confirmed change | Maestro step, then `adb shell am force-stop`, relaunch | The change is present (AC-LOG-09-1) |
| Process killed by the system in the background | `adb shell am kill` with the app backgrounded | Same |
| Device reboot mid-workout | `adb reboot`, wait for boot completed, relaunch | Workout restored with every done set and the original start time (AC-LOG-09-2) |
| Crash inside sync | Fault-injection hooks in the e2e build: after the batch ID is persisted, after the response arrives but before it is applied, between pull pages | The retry produces exactly one server copy; no outbox entry is lost (AC-SYNC-02-2) |
| Crash during a local migration | Fault hook between migration steps | The pre-migration copy is restored; the app opens on the old schema with the outbox intact |
| Long offline period | Fake clock in app integration tests: 60 days offline, expired session | App fully usable; pending changes sync after sign-in (AC-ACC-06-1, AC-ACC-06-2) |

The suite runs one kill or reboot after each kind of change (set done, value edited, set added and reordered,
exercise replaced, note written, workout finished, program edited). Threshold: 0 lost confirmed changes. The
nightly run covers force-stop for every kind of change; the weekly and pre-release runs add reboots and fault
hooks.

### 3.4 Upgrades

- **Device migrations.** For every released local schema, a fixture database (representative data, a non-empty
  outbox, an in-progress workout) is upgraded to the current schema in Jest (FORMA-807); before each release, the
  previous release APK is installed on the emulator, used, and upgraded in place by `adb install -r`.
- **Snapshot schema versions.** Server tests push snapshots in the previous `schemaVersion` and check up-conversion
  and the preservation of newer fields (sync-architecture §10.2).

### 3.5 Sync latency (NFR-04)

On the emulator with pending changes, connectivity is turned off and on with `adb shell svc wifi` and
`svc data`; the second-device helper polls the server until the change is visible. Ten repetitions; every one
must be within 30 seconds with the app in the foreground.

## 4. Performance

### 4.1 API latency (NFR-03), k6

| Aspect | Design |
|---|---|
| Scripts | `perf/k6/` in the repository; scenarios use the generated contract examples for payload shapes |
| Load | 20 virtual users, constant arrival for 10 minutes after a 2-minute warm-up |
| Mix | Pull (incremental) 60 %, push batches of 1–5 units 20 %, catalog feed with `If-None-Match` 10 %, token refresh 5 %, `/me` and `/meta` 5 % |
| Data | Synthetic seed (§10.2): 200 users with one year of history each |
| Where | The rehearsal stack on the home server (same hardware as production), driven from the developer's machine on the local network |
| Measure | p95 of `http.server.requests` from the server's Micrometer histogram (NFR-03 is measured at the server); k6 thresholds as a second check |
| When | Before each release (gate), and a two-minute smoke run in the nightly pipeline on CI hardware for trends only |

### 4.2 Local responsiveness (NFR-02)

The e2e build records performance marks from the tap on Done to the committed transaction and the re-rendered
row (FORMA-504.11). On the reference device, Maestro completes 200 sets in a 40-set workout of a user with one
year of synthetic history (so PR baselines are realistic). The marks are read from the device log and the p95 must
be at most 100 ms. Frame-rate metrics may be collected with an Android performance profiler during the same run.
The result is recorded in the release checklist.

**Reference device.** A Samsung Galaxy A-series phone with 4 GB of RAM running Android 13 or later (a common
mid-range class in the target market), named in the test log once bought.

## 5. Security testing

| Area | Tests | When |
|---|---|---|
| Authentication (NFR-05) | Lockout after 10 failures in 15 minutes, refresh rotation and reuse detection, grace window, reset revocation, token expiry, email-link single use and expiry | Every pull request |
| Authorization (NFR-06) | Generated from the contract's operation list: no token gives 401; another user's IDs give 404 and are logged; a push containing another user's unit ID rejects the batch and logs a security event. Threshold: 0 cross-user data access | Every pull request |
| Input validation (SEC-03) | Unknown and invalid properties rejected for every request schema | Every pull request |
| Log hygiene | Integration tests capture logs during authentication and sync and fail on passwords, tokens, email-link tokens or full email addresses | Every pull request |
| Static analysis and supply chain (SEC-05) | CodeQL, dependency review, Dependabot alerts, gitleaks, licence report, Trivy image scan (fails on critical or high vulnerabilities with a fix available) | Every pull request; weekly |
| Dynamic scan | OWASP ZAP baseline against the Compose stack nightly; ZAP API scan using the OpenAPI document before each release; accepted findings documented in the rules file with a reason | Nightly, pre-release |
| Android release build | Clear-text traffic disabled, not debuggable, code shrinking on, no test hooks in the release variant (checked by a build-time assertion) | Each release build |

## 6. Accessibility checks (NFR-15, UI-01)

| Check | How | When |
|---|---|---|
| Colour contrast | A unit test computes the WCAG contrast ratio of every text and component token pair in light and dark themes (≥ 4.5:1 text, ≥ 3:1 large text and controls) | Every pull request |
| Touch targets | Component tests assert a minimum 48 × 48 dp hit area for every pressable design-system component | Every pull request |
| Labels and roles | ESLint accessibility rules for React Native; component tests assert `accessibilityRole` and label; Maestro flows select by label | Every pull request, nightly |
| Screen reader and scanner | Android Accessibility Scanner on every R1 screen; TalkBack walk-through of sign-in, logging a workout and finishing it; system font at 200 %; dark theme | Each milestone with new screens, and before release |

## 7. Localization checks (NFR-08, UI-03, UI-04)

| Check | How | When |
|---|---|---|
| Missing keys | Keys extracted from the source code must exist in EN and ES; ES must have every EN key; unused keys are reported | Every pull request |
| Hard-coded strings | ESLint rule forbidding literal strings in JSX outside an allowlist | Every pull request |
| Placeholders and plurals | EN and ES messages use the same interpolation variables; plural keys exist for both languages | Every pull request |
| Formatting | Unit tests for numbers and decimal separators (80.5 / 80,5), weights in kg and lb without drift (AC-ACC-05-1), dates and times in the workout's time zone (AC-LOG-11-1, AC-LOG-11-2) | Every pull request |
| Server emails | Each template rendered in EN and ES in tests; template keys identical | Every pull request |
| Text expansion | Pseudo-locale (accented, 40 % longer) screen pass to find truncation | Milestone with new screens, before release |
| Built-in exercises | The importer fails when a curated exercise lacks a Spanish name | Every import |

## 8. Coverage targets (NFR-12)

| Scope | Metric | Gate in CI | Target |
|---|---|---|---|
| Server domain packages (`..domain..`) and the shared kernel | Line and branch | ≥ 80 % | 90 % |
| Server `sync` module (domain and application) | Line and branch | ≥ 80 % | 90 % |
| `@forma/domain` (PR rules, program position, value rules, units) | Line and branch | ≥ 80 % | 95 % |
| App `core/sync` | Line and branch | ≥ 80 % | 85 % |
| App feature services and `core/timer` | Line | Reported | 70 % |
| Server overall | Line | Reported | 70 % |
| UI components and screens | – | No gate | Every design-system component has component tests |

Coverage is reported on each pull request as a comment with the change per scope. Coverage shows what is not
tested; it does not prove quality, so from M5 a monthly mutation-testing run (PIT on server domain packages,
StrykerJS on `@forma/domain`) reports surviving mutants as backlog items.

## 9. Traceability

### 9.1 Naming

- **Acceptance tests** are named `TC-<requirement ID>-<n>`, as the SRS requires. For `n` up to the number of
  acceptance criteria of that requirement, `TC-X-n` verifies `AC-X-n`; higher numbers are additional cases
  (edge cases, regressions). Requirements without acceptance criteria in the catalogue (UI-, SEC-, COM-, SW-,
  HW-, NFR-) use the same pattern, for example `TC-NFR-01-1`.
- **Declared links.** The test title starts with the TC ID followed by the AC and BR IDs it verifies in brackets:

  ```text
  TC-SYNC-03-1 [AC-SYNC-03-1, BR-SYNC-03] program conflict keeps the server version and saves a copy
  ```

  JUnit uses this as `@DisplayName`; Jest as the test title; Maestro flows carry the IDs in their `tags`.
- **Business rules** are covered by tests that declare them and by vector cases, whose IDs start with the rule
  ID (`BR-PR-05-001`).
- **Regression tests** for bugs use the ID of the requirement the bug violated and reference the bug issue.

### 9.2 Traceability report

A script in `tools/traceability` (FORMA-019) reads the JUnit XML reports of the server, Jest (through a JUnit
reporter) and Maestro, the IDs in the acceptance-criteria and business-rules catalogues, and the manual check log
for demonstration and inspection criteria. It produces a matrix (Markdown and JSON) as a CI artifact:
requirement → AC → TC → result, and BR → tests and vectors. Rules and criteria of later releases are excluded
until their release starts.

- **Per pull request:** the report is built and attached; it does not block.
- **Per milestone:** every AC in the milestone's scope is covered by a passing test or a logged check.
- **Per release:** 100 % of the release's acceptance criteria and business rules are covered (NFR-13); this is a
  release-checklist gate.

### 9.3 R1 mapping

| Requirement | Acceptance criteria | Planned tests | Main levels |
|---|---|---|---|
| ACC-01 | AC-ACC-01-1..6 | TC-ACC-01-1..6 | Server integration (GreenMail), screen tests, E2E sign-up with Mailpit |
| ACC-02 | AC-ACC-02-1..2 | TC-ACC-02-1..2 | Unit (BR-ACC-02 defaults), screen tests |
| ACC-03 | AC-ACC-03-1..3 | TC-ACC-03-1..3 | Server integration (lockout), screen tests, E2E |
| ACC-04 | AC-ACC-04-1..3 | TC-ACC-04-1..3 | Server integration, E2E reset with Mailpit |
| ACC-05 | AC-ACC-05-1..2 | TC-ACC-05-1..2 | Vectors (BR-OWN-04), screen test (runtime language switch) |
| ACC-06 | AC-ACC-06-1..2 | TC-ACC-06-1..2 | App integration with fake clock and fake server |
| ACC-07 | AC-ACC-07-1..3 | TC-ACC-07-1..3 | App integration (wipe), E2E |
| ACC-11 | (BR-ACC-07) | TC-ACC-11-1..2 | Server integration, screen test |
| EXER-01 | AC-EXER-01-1..3 | TC-EXER-01-1..3 | App data integration (search key), screen tests |
| EXER-02 | AC-EXER-02-1..2 | TC-EXER-02-1..2 | Screen tests (offline placeholder) |
| EXER-03 | AC-EXER-03-1 (inspection) | TC-EXER-03-1 | Importer test rejecting unlicensed records; release-checklist inspection |
| EXER-04 | AC-EXER-04-1..5 | TC-EXER-04-1..5 | Server handler and scenario tests (BR-EX-01, 05), app integration |
| EXER-05 | AC-EXER-05-1..2 | TC-EXER-05-1..2 | App integration |
| PROG-01..10 | AC-PROG-01-1 … AC-PROG-10-2 | TC-PROG-01-1 … TC-PROG-10-2 | Vectors (BR-PROG-03..10), app integration, screen tests; E2E first-program flow |
| LOG-01..03 | AC-LOG-01-1..2, AC-LOG-02-1, AC-LOG-03-1..2 | TC-LOG-01-1 … TC-LOG-03-2 | Vectors (BR-LOG-02, 03, 10), app integration, E2E |
| LOG-04, LOG-05 | AC-LOG-04-1..4, AC-LOG-05-1..2 | TC-LOG-04-1..4, TC-LOG-05-1..2 | Vectors (BR-LOG-06, 07 in TS and Java), service and component tests |
| LOG-06..08 | AC-LOG-06-1..4, AC-LOG-07-1..2, AC-LOG-08-1 | TC-LOG-06-1 … TC-LOG-08-1 | Vectors (BR-LOG-09), app integration |
| LOG-09 | AC-LOG-09-1..2 | TC-LOG-09-1..2 | Durability suite (§3.3) |
| LOG-10, LOG-11 | AC-LOG-10-1..3, AC-LOG-11-1..2 | TC-LOG-10-1..3, TC-LOG-11-1..2 | Vectors (BR-LOG-08), unit tests with time zones, E2E |
| LOG-12..14 | AC-LOG-12-1, AC-LOG-13-1..2, AC-LOG-14-1 | TC-LOG-12-1 … TC-LOG-14-1 | App integration, screen tests, E2E |
| LOG-15 | AC-LOG-15-1..4 | TC-LOG-15-1..4 | Unit with fake clock (BR-LOG-12), app integration |
| TIMER-01..03 | AC-TIMER-01-1 … AC-TIMER-03-2 | TC-TIMER-01-1 … TC-TIMER-03-2 | `RestTimerService` unit tests with fake clock and scheduler, E2E |
| TIMER-04 | AC-TIMER-04-1..3 | TC-TIMER-04-1..3 | Demonstration protocol on vendor phones (§12); unit tests for the explainer and the stop on finish |
| STAT-01, STAT-02 | AC-STAT-01-1..5, AC-STAT-02-1..3 | TC-STAT-01-1..8, TC-STAT-02-1..3 | Vectors (BR-PR-01..09), app integration |
| SYNC-01 | AC-SYNC-01-1 | TC-SYNC-01-1 | E2E in airplane mode |
| SYNC-02 | AC-SYNC-02-1..4 | TC-SYNC-02-1..5 | Server scenarios, sync engine integration, E2E, fault injection |
| SYNC-03 | AC-SYNC-03-1..3 | TC-SYNC-03-1..3 | Server scenarios, convergence properties, E2E with the second-device helper |
| SYNC-04 | AC-SYNC-04-1..2 | TC-SYNC-04-1..2 | Sync engine integration (backoff), E2E with the API stopped |
| UI-01..06, HW-01 | – | TC-UI-0n-n, TC-HW-01-1 | Component tests, accessibility checks (§6), demonstration |
| SEC-01..05, COM-01..03, SW-01..04 | – | TC-SEC-0n-n, TC-COM-0n-n, TC-SW-0n-n | Server integration, contract checks, inspection in the release checklist |
| NFR-01..16 | – | TC-NFR-nn-n | §3–§7 and §12 |

## 10. Test data

### 10.1 Builders and fixtures

- **Server.** Test-data builders per aggregate (`aProgram().withWeeks(2).withWorkout("Push A")`) and named
  scenarios (a push-pull-legs program, a bench-press history) shared by unit and integration tests.
- **App.** Factories in `app/src/test/factories` seed the in-memory database; a fake clock with fixed time zones
  (America/Bogota, Europe/Madrid, UTC) covers BR-LOG-11 and auto-finish.
- **Vectors.** Hand-written, readable values (weights in kg decimals), stable case IDs.
- **Catalog.** A small fixture of licensed exercises used by tests, so tests never depend on the full import.

### 10.2 Synthetic dataset

A deterministic generator (`tools/seed`, fixed random seed) creates users, programs, one year of workouts and
custom exercises. It feeds the k6 load test, the NFR-02 benchmark and the rehearsal stack. Generated accounts use
reserved example domains, and no real personal data is ever used in tests.

### 10.3 Production data

Production data is never copied into tests or CI. Restore drills and migration rehearsals restore a backup into
an isolated stack on the home server itself, check integrity and destroy the copy afterwards
([deployment-strategy §8](deployment-strategy.md#8-backups-and-restore-drills)). The released-schema fixture used
by migration tests (§2.1) is built from synthetic data.

## 11. CI gates

| Stage | Checks | Blocking |
|---|---|---|
| Every pull request | PR title (Conventional Commits); contract lint, breaking-change and drift checks; TypeScript lint, typecheck, unit, data, sync and component tests, TS vectors, localization checks, device-migration upgrade tests; server unit, slice, integration, Modulith and ArchUnit tests, Java vectors, migration test; coverage gates (§8); CodeQL, dependency review, gitleaks, licence report | Yes: required checks on `main` |
| Nightly on `main` | Maestro suite on API 36 with the force-stop durability set; OWASP ZAP baseline; Trivy scan of the latest image; k6 smoke for trends | A failure opens an issue automatically; a green nightly run less than 24 hours old is required to release |
| Weekly | Maestro on API 29; full durability matrix with reboots and fault hooks; dependency audit | Same as nightly |
| Before each release | k6 on the home server (NFR-03); NFR-02 benchmark on the reference device; NFR-04 latency runs; ZAP API scan; accessibility pass; vendor rest-alert protocol; migration rehearsal on a restored backup; traceability at 100 % | Release checklist |

## 12. Manual testing

| Activity | Purpose | When |
|---|---|---|
| Exploratory session (one hour, with a charter such as "lose signal while editing a program") | Find what scripted tests miss | Each milestone review |
| Rest-alert protocol (TIMER-04, BR-TIMER-03) | On a Samsung, a Xiaomi or Redmi and a Pixel or Motorola phone: screen locked, app in background, battery saver on, Do Not Disturb on, exact alarms allowed and denied. The alert must fire in every run with notification permission granted; the delay is recorded | M2 spike, M7, before each release |
| Usability test (NFR-16) | Three lifters complete set logging, rest timer and finishing tasks; one tap completes a pre-filled set | M8 |
| Release smoke on a physical phone | Install from the Play internal track, sign in, sync, log a short workout | Each release |

Results are recorded in a test log in `docs/test-log/` with date, build, device and outcome; the traceability
report reads it for demonstration criteria.

## 13. Defects

Every fixed bug gets a regression test at the lowest level that reproduces it, named after the requirement it
violated and linked to the bug issue. Escaped defects (bugs found after an item was Done) are reviewed at the
retrospective to decide whether a test level is missing.
