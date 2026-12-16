# Forma: Milestones and roadmap

R1 is delivered in nine milestones, from an empty repository to an Android beta, followed by a release-candidate
sprint. Each milestone ends with a working, tested increment on `main`; from M3 on, every server increment also runs
on the production host. Later releases (R2–R6) are planned at a coarser level and refined before each one starts.

Estimates use the planning assumptions in [README §3](README.md#3-estimation-and-capacity): two-week sprints, one
part-time developer, a planning velocity of 10 story points per sprint. Points per milestone come from the
[backlog](backlog.md).

---

## 1. Overview

| Milestone | Goal | Sprints | Points | Dates (planned) | Depends on |
|---|---|---|---|---|---|
| M0 Foundations | A monorepo where the contract, server, app and shared rules build and test in CI | S1–S4 (4) | 41 | 2027-01-04 – 2027-02-28 | – |
| M1 Accounts | A lifter can register, verify the email, sign in and reset the password against the local stack | S5–S10 (6) | 61 | 2027-03-01 – 2027-05-23 | M0 |
| M2 Sync core | Preferences sync end to end through the full protocol; settings, sync status and sign-out work | S11–S16 (6) | 63 | 2027-05-24 – 2027-08-15 | M1 |
| M3 Production environment | The API runs on the home server behind the tunnel with signed pull-based deploys, backups and monitoring | S17–S19 (3) | 28 | 2027-08-16 – 2027-09-26 | M1, M2 |
| M4 Exercise library | A licensed, bilingual built-in library plus custom exercises and notes, offline and synced | S20–S23 (4) | 42 | 2027-09-27 – 2027-11-21 | M2, M3 |
| M5 Programs | Programs can be built, activated and skipped offline; program conflicts produce conflict copies | S24–S28 (5) | 47 | 2027-11-22 – 2028-02-13 (incl. year-end break) | M4 |
| M6 Workout logging offline | A full workout is logged in airplane mode, survives kill and reboot, and syncs after finishing | S29–S34 (6) | 63 | 2028-02-14 – 2028-05-07 | M5 |
| M7 Rest timer, records and summary | Rest alerts with the screen locked, PR badges and the workout summary | S35–S37 (3) | 31 | 2028-05-08 – 2028-06-18 | M6, FORMA-601 |
| M8 Hardening, localization, accessibility and Android beta | R1 meets its non-functional thresholds and is in testers' hands on Google Play | S38–S43 (6) | 55 | 2028-06-19 – 2028-09-10 | M7 |
| Contingency | Absorbs forecast error before the release | S44 (1) | – | 2028-09-11 – 2028-09-24 | – |
| R1 release candidate | Beta fixes, release checklist, R1 tagged | S45 (1) | – | 2028-09-25 – 2028-10-08 | M8 |

**Planned R1 date: early October 2028** (45 sprints plus a two-week year-end break). The forecast range is
**July 2028 to February 2029**, for a sustained velocity between 12 and 8.5 points per sprint (see §5). The
developer starts using Forma for their own training on the production server at the end of M6 (May 2028), which
gives several months of real use before the beta.

### Why this order

- **Sync before features (RK-3).** The sync protocol is the riskiest part of R1. M2 builds the complete protocol
  (push, pull, idempotency, outbox, scheduler, status) with the smallest unit, `preferences`. Each later milestone
  only adds a unit handler and a device adapter, and its stories are tested offline and synced from day one.
- **Production early (RK-1, RK-2).** M3 puts the deploy pipeline, backups and monitoring in place more than a year
  before the beta, so restore drills and deploys are routine long before testers' data depends on them. Email
  links (App Links) also need the public domain.
- **Long-lead items as early spikes.** Exercise licensing (FORMA-301, RK-5) runs in M1 because import and Spanish
  translation depend on it; the rest-timer alert spike (FORMA-601, RK-4) runs in M2, a year before the timer is
  built, so a native-module surprise changes the plan early.
- **Value slice before polish.** Library, programs and logging come before timer and records; M8 finishes the
  non-functional work whose foundations (localization, accessibility tokens, durability tests) were laid earlier.

```mermaid
flowchart LR
    m0["M0 Foundations"] --> m1["M1 Accounts"]
    m1 --> m2["M2 Sync core"]
    m1 --> m3["M3 Production environment"]
    m2 --> m3
    m2 --> m4["M4 Exercise library"]
    m3 --> m4
    m4 --> m5["M5 Programs"]
    m5 --> m6["M6 Workout logging offline"]
    m6 --> m7["M7 Rest timer, records, summary"]
    spike["FORMA-601 timer spike (M2)"] -.-> m7
    lic["FORMA-301 licence spike (M1)"] -.-> m4
    m7 --> m8["M8 Hardening and Android beta"]
    m8 --> r1(["R1 release"])
```

## 2. R1 schedule

```mermaid
gantt
    title Forma R1 plan in 2-week sprints from 2027-01-04
    dateFormat YYYY-MM-DD
    axisFormat %b %Y
    section Platform
    M0 Foundations S1-S4                    :m0, 2027-01-04, 56d
    M1 Accounts S5-S10                      :m1, after m0, 84d
    M2 Sync core S11-S16                    :m2, after m1, 84d
    M3 Production environment S17-S19       :m3, after m2, 42d
    section Features
    M4 Exercise library S20-S23             :m4, after m3, 56d
    M5 Programs part 1 S24-S25              :m5a, after m4, 28d
    Year-end break                          :brk, after m5a, 14d
    M5 Programs part 2 S26-S28              :m5b, after brk, 42d
    M6 Workout logging offline S29-S34      :m6, after m5b, 84d
    M7 Rest timer and records S35-S37       :m7, after m6, 42d
    section Release
    M8 Hardening and Android beta S38-S43   :m8, after m7, 84d
    Contingency S44                         :cont, after m8, 14d
    R1 release candidate S45                :rc, after cont, 14d
    R1 release                              :milestone, r1, after rc, 0d
```

## 3. R1 milestones in detail

### M0 Foundations (S1–S4, 41 points)

**Goal.** A public monorepo where the OpenAPI contract, the server, the Android app and the shared business rules
build and test in CI, and a walking skeleton proves the chain from contract to app.

**Scope.** COM-02, COM-03 (contract pipeline, `/meta`), SEC-03 (validation from generated DTOs), SEC-05
(dependency scanning), NFR-12 (module and layering rules, coverage gate), NFR-13 (CI on every pull request,
test-vector runners), NFR-11 (reproducible local stack). Backlog FORMA-001 to FORMA-014.

**Exit criteria.**
- `main` is protected; every pull request runs the contract, TypeScript, server and security checks, and a failing
  check blocks merging.
- The contract lives in `packages/api-contract/openapi.yaml`, passes Spectral and Redocly lint, and the oasdiff
  check runs against `main`; the Java interfaces and the TypeScript client are generated in the build and CI fails
  on drift.
- The server implements `/health` and `/meta` through the generated interfaces; Flyway applies V1 and V2 in a
  Testcontainers PostgreSQL 18; Spring Modulith and ArchUnit rules pass; JaCoCo reports domain coverage with the
  80 % gate configured.
- The BR-OWN-04 unit vectors pass in both the TypeScript and the Java runner.
- From a clean clone, `docker compose up` plus one command starts the local stack, and a development build of the
  app shows the server version from `/meta`, following the README in under 30 minutes.

**Dependencies.** GitHub repository; Expo account (free) for development builds.

### M1 Accounts (S5–S10, 61 points)

**Goal.** A lifter can create an account, verify the email, sign in, stay signed in offline and reset the password,
against the local stack (Mailpit for email).

**Scope.** ACC-01, ACC-02, ACC-03, ACC-04, ACC-06; UC-01, UC-02, UC-03; BR-ACC-01..05, BR-ACC-07; SEC-01,
SEC-02; SW-03; NFR-05, NFR-06; UI-01..04 foundations (design tokens, localization). Also the exercise licence spike
(EXER-03, SW-04). Backlog FORMA-015 to FORMA-017, FORMA-101 to FORMA-111, FORMA-301.

**Exit criteria.**
- AC-ACC-01-1..6, AC-ACC-02-1..2, AC-ACC-03-1..3, AC-ACC-04-1..3 pass as automated tests (server integration and
  app screen tests).
- Refresh-token rotation, reuse detection, lockout (BR-ACC-04) and reset revocation are covered by the
  authentication suite; the per-endpoint authorization suite covers every R1 operation in the contract.
- Passwords are hashed with Argon2id; no token, password or full email address appears in logs (checked by a log
  assertion test).
- All screens use translation keys in EN and ES and design-system components with 48 dp targets.
- The licence spike has produced a recorded decision: chosen sources, licence per source, attribution text and the
  curated R1 subset.

**Dependencies.** M0. A transactional email account is not needed yet (Mailpit locally).

### M2 Sync core (S11–S16, 63 points)

**Goal.** The complete sync protocol works end to end with the `preferences` unit: outbox, batches, idempotent
push, pull with deletion markers, scheduler with backoff and the sync status UI. Settings and sign-out are done.

**Scope.** SYNC-02, SYNC-04 (status and retry), parts of SYNC-03 (last-arriving-wins, sync log); ACC-05, ACC-07;
UC-04, UC-05, UC-22; BR-SYNC-01, 02, 05, 06, 08; BR-OWN-04; BR-ACC-06; COM-03 (426 handling); UI-04, UI-06.
Also the Android E2E harness, the traceability report and the rest-timer spike. Backlog FORMA-201 to FORMA-211,
FORMA-018, FORMA-019, FORMA-601.

**Exit criteria.**
- AC-SYNC-02-1, AC-SYNC-02-2 (lost response, exactly one copy), AC-SYNC-04-1..2, AC-ACC-05-1..2 and
  AC-ACC-07-1..3 pass.
- A preferences change made on one device appears on a second device (scenario DSL) and conflicting changes are
  resolved by last arrival with the loser in the sync log.
- The Maestro smoke flow (sign up with the email link read from Mailpit, change units offline, reconnect, status
  "synced") runs nightly on an emulator against the Compose stack.
- The traceability report is published as a CI artifact and lists every AC of M1 and M2 as covered.
- The rest-timer spike has a recorded outcome on three vendors' phones (alert delay with and without exact alarms,
  screen locked, battery saver).

**Dependencies.** M1 (sessions, device registration).

### M3 Production environment (S17–S19, 28 points)

**Goal.** The API runs on the home server behind Cloudflare Tunnel, is deployed by a pull-based agent from signed
release images, is backed up off-site every night and is monitored.

**Scope.** NFR-09, NFR-10, NFR-11, NFR-14, COM-01, SEC-04; RK-1, RK-2; production email links for ACC-01 and
ACC-04. Backlog FORMA-051 to FORMA-058. Details in [deployment-strategy.md](deployment-strategy.md).

**Exit criteria.**
- A release created by release-please produces a signed image on GHCR; the deploy agent on the host verifies the
  signature, takes a pre-deploy dump, deploys, waits for readiness and rolls back automatically when readiness
  fails (demonstrated with a deliberately broken release).
- The router has no port forwarding; the API answers only through the tunnel; Cloudflare WAF and rate-limit rules
  are active.
- The nightly backup runs, its heartbeat is monitored, and the first restore drill restored a snapshot into a
  scratch stack within the RTO (≤ 48 h, target under 1 h) and is recorded in the drill log.
- The uptime probe alerts after 5 minutes of failed health checks (tested by stopping the API).
- Registration and password reset work from a real phone against production, with App Links verified.

**Dependencies.** M1 (email flows), M2 (sync endpoints to exercise on the real host). Costs: domain name
(about $10 a year).

### M4 Exercise library (S20–S23, 42 points)

**Goal.** Lifters can browse, search and filter a licensed, bilingual built-in library offline, create custom
exercises and keep personal notes, all synced.

**Scope.** EXER-01..05, SW-04; UC-06, UC-07, UC-08; BR-EX-01..05; the `custom_exercise` and `exercise_note`
units; the public catalog change feed. Backlog FORMA-302 to FORMA-312.

**Exit criteria.**
- AC-EXER-01-1..3, AC-EXER-02-1..2, AC-EXER-04-1..5, AC-EXER-05-1 pass; AC-EXER-03-1 passes by inspection: the
  importer refuses any record without an approved source and licence, and the About screen shows attribution.
- Every built-in exercise has EN and ES names (the importer fails otherwise).
- Two devices creating the same custom exercise name offline end with "Name" and "Name (2)" (scenario test).
- Exercise images are served from object storage through the edge cache, never from the home uplink.

**Dependencies.** M2 (sync core), M3 (object storage, edge caching), FORMA-301 decision.

### M5 Programs (S24–S28, 47 points)

**Goal.** Lifters build multi-week programs offline, activate one and see the next workout, skip workouts, and a
program edited on two devices ends in a conflict copy instead of lost work.

**Scope.** PROG-01..07, PROG-09, PROG-10; UC-09, UC-10, UC-11, UC-19; BR-PROG-02..10; BR-SYNC-03 and BR-SYNC-04
for programs; the `program`, `training_state` and `skipped_entry` units. Backlog FORMA-401 to FORMA-410.

**Exit criteria.**
- AC-PROG-01-1 to AC-PROG-10-2 (except PROG-08) and AC-SYNC-03-1, AC-SYNC-03-3 pass.
- The BR-PROG vectors pass in TypeScript and Java; the conflict-policy vectors pass in Java.
- A retried push after a lost response never creates a second conflict copy.
- The program editor supports drag reordering with TalkBack alternatives (move up and down actions).

**Dependencies.** M4 (exercise picker, exercise references).

### M6 Workout logging offline (S29–S34, 63 points)

**Goal.** A full workout, programmed or empty, is logged in airplane mode, survives force-stop and reboot, is
finished or discarded, appears in history and syncs.

**Scope.** LOG-01..13, LOG-15, SYNC-01, UI-05; UC-12 to UC-15, UC-17, UC-18, UC-20, UC-23; BR-LOG-01..12;
BR-PROG-01, 05, 06; BR-SYNC-07, 09; NFR-01, NFR-16 (one-tap completion). Backlog FORMA-501 to FORMA-516.

**Exit criteria.**
- All AC-LOG criteria except LOG-14, and AC-SYNC-01-1, AC-SYNC-02-3, AC-SYNC-02-4, AC-SYNC-03-2 pass.
- The durability suite (force-stop and emulator reboot after every kind of change) passes with 0 lost confirmed
  changes (NFR-01).
- A pre-filled set is completed with one tap (UI-05), verified in the component and E2E tests.
- The developer has logged at least two weeks of their own training on the production server (dogfooding).

**Dependencies.** M5 (programmed workouts and positions), M4 (exercise picker).

### M7 Rest timer, records and summary (S35–S37, 31 points)

**Goal.** The rest timer starts automatically and alerts with the screen locked; PR badges appear during the
workout; the summary shows duration, volume, done sets and PRs.

**Scope.** TIMER-01..04, STAT-01, STAT-02, LOG-14, HW-01, SW-02; UC-16, UC-17, UC-21; BR-TIMER-01..04,
BR-PR-01..09, BR-PROG-07. Backlog FORMA-602 to FORMA-605, FORMA-701 to FORMA-704.

**Exit criteria.**
- AC-TIMER-01-1 to AC-TIMER-04-3, AC-STAT-01-1..5, AC-STAT-02-1..3 and AC-LOG-14-1 pass (TIMER-04 by the
  demonstration protocol on three vendors' phones, recorded in the test log).
- The BR-PR vectors pass (TypeScript; the Java runner reports them as skipped until the server `records` module arrives in R3, as described in [shared-domain §9.2](../06-detailed-design/shared-domain.md#92-file-format)).
- Completing a set with PR evaluation stays within the NFR-02 budget on the development phone (formal benchmark in
  M8).

**Dependencies.** M6; outcome of FORMA-601.

### M8 Hardening, localization, accessibility and Android beta (S38–S43, 55 points)

**Goal.** R1 meets every non-functional threshold, the sync recovery paths are complete, the Spanish UI is
complete, and the app is in testers' hands through Google Play internal testing.

**Scope.** NFR-01..05, NFR-07 (tester notice), NFR-08, NFR-10 (recovery), NFR-11 (dry run), NFR-15, NFR-16;
SYNC-03 recovery; BR-SYNC-05 retention; the cut-line items ACC-11 and PROG-08. Backlog FORMA-801 to FORMA-811,
FORMA-112, FORMA-411, FORMA-901 to FORMA-905.

**Exit criteria.**
- NFR thresholds measured and recorded: NFR-02 p95 ≤ 100 ms on the reference device; NFR-03 p95 ≤ 300 ms with 20
  virtual users on the home server; NFR-04 ≤ 30 s; ZAP baseline with no high or medium findings open.
- Convergence property tests and every AC-SYNC scenario pass; a server restore with epoch change loses no device
  change (recovery re-push).
- Accessibility pass and Spanish language check complete with no open blocking findings; usability test with three
  lifters recorded (NFR-16).
- Host migration dry run completed in ≤ 2 h following the runbook (NFR-11).
- The app is on the Play internal testing track; at least five testers have used it for two weeks; all severity 1
  and 2 bugs are fixed.

**Dependencies.** M7; Google Play developer account (one-time fee of $25); a reference device for NFR-02.

### R1 release candidate (S45)

**Goal.** Fix remaining beta findings, run the [release checklist](deployment-strategy.md#12-release-checklist),
tag server and app releases and declare R1.

**Exit criteria.** All R1 must requirements pass their verification (SRS §7); every S requirement is done or has a
recorded decision; the traceability report shows 100 % of R1 acceptance criteria and business rules covered; the
latest restore drill is less than 30 days old.

## 4. Later releases (R2–R6)

Later releases are estimated at epic level ([backlog §6](backlog.md#6-later-releases-epic-level)) and re-planned
in detail during the last milestone of the release before. Each includes one or two buffer sprints and the
year-end breaks.

| Release | Goal | Scope | Estimate | Planned window | Key dependencies |
|---|---|---|---|---|---|
| R2 Progress | Lifters see their progress | STAT-03, STAT-04, BODY-01..04; `body` module and `body_entry` unit; PostgreSQL 19 upgrade | ~100 points, 11 sprints | 2028-10 – 2029-03 | R1; chart library licence check |
| R3 Web and public launch | Web app, public programs, export and deletion; public launch on Google Play production | WEB-01, WEB-02, PROG-11, PROG-15..18, ACC-08, ACC-09, NFR-07, BR-LIM-01, BR-PUB-01..04 | ~240 points, 26 sprints | 2029-03 – 2030-04 | R2; privacy policy reviewed against Law 1581 of 2012; closed test required for Play production access |
| R4 Trainers and admin | Trainers program for trainees; admins moderate | TRN-01..04, ADM-01, EXER-06, EXER-07, PROG-12, PROG-13, PROG-18 (admin) | ~160 points, 17 sprints | 2030-04 – 2030-12 | R3 (web, public programs) |
| R5 Social | Follows and profile visibility | SOC-01, SOC-02 | ~70 points, 8 sprints | 2030-12 – 2031-04 | R4 |
| R6 Business | Paid plans, social sign-in, iOS, more languages, progression | ACC-10, PROG-14, NFR-17, CB-4 | ~250 points, 27 sprints | 2031-04 – 2032-05 | R5; Apple developer account; payment provider |

**Release exit criteria (each release).** All must requirements of the release pass; traceability complete for the
release; the release checklist is done; NFR-03 load test and ZAP scan repeated; the migration from the previous
release has been rehearsed on a restored backup.

**R3-specific gates.** The privacy policy is published and linked in the app and store listing before the public
launch (NFR-07). Account deletion (ACC-08) ships early in R3, before the closed test that precedes production
access on Google Play. BR-LIM-01 size limits are set from the R1/R2 performance data. Moving from the home laptop
to a VPS is decided at the start of R3 against the triggers in
[deployment-strategy.md §11](deployment-strategy.md#11-host-migration).

```mermaid
gantt
    title Forma release roadmap (coarse after R1)
    dateFormat YYYY-MM-DD
    axisFormat %Y
    section Detailed
    R1 Android core                 :r1, 2027-01-04, 2028-10-09
    section Coarse
    R2 Progress                     :r2, 2028-10-09, 168d
    R3 Web and public launch        :r3, after r2, 378d
    R4 Trainers and admin           :r4, after r3, 238d
    R5 Social                       :r5, after r4, 126d
    R6 Business                     :r6, after r5, 392d
```

At the stated capacity the public launch (R3) lands about three and a quarter years after the first sprint. The
levers that shorten it are listed in [delivery-risks.md](delivery-risks.md) (DR-01): more weekly hours in focused
periods, trimming R2 to charts only, or an R3 web app limited to history and program editing at launch.

## 5. Forecast and re-planning

| Sustained velocity | Sprints to R1 (incl. contingency and release sprint) | R1 date |
|---|---|---|
| 12 points per sprint (optimistic) | 38 | July 2028 |
| 10 points per sprint (planning value) | 45 | October 2028 |
| 8.5 points per sprint (pessimistic) | 53 | February 2029 |

- **Measured, not assumed.** After S3 the planning velocity is replaced by the rolling average of the last three
  sprints, and the forecast table is updated at every milestone review.
- **Re-plan triggers.** A milestone running more than one sprint over its estimate; velocity below 8 for three
  sprints; a spike invalidating a design decision. The response, in order: use the contingency sprint, move the
  cut-line items to R2, then re-scope with a recorded decision. Must requirements are never dropped silently.
- **Burn-up.** The GitHub Projects insights chart tracks completed points against the R1 total; scope added to R1
  is visible as a rising total line.
