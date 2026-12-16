# Forma: Software Requirements Specification (SRS)

| | |
|---|---|
| Version | 1.0 draft |
| Date | 2026-12-16 |
| Scope of detail | Release R1 fully specified; R2–R6 summarized |
| Structure | Based on ISO/IEC/IEEE 29148 |

## 1. Introduction

### 1.1 Purpose
This SRS defines what Forma must do and the qualities it must have. It is the reference for design (phases 3–6),
implementation and testing. Every requirement has an ID, a priority, a release and a verification method.

### 1.2 Product scope
Forma is an offline-first workout logging application for lifters, trainers and administrators. Lifters plan
multi-week programs, log workouts on Android with or without a network connection, and follow their personal
records and progress. The release plan is in §2.6.

### 1.3 Definitions
Domain terms (program, program workout, planned exercise, workout exercise, set types, PR, e1RM, etc.) are defined
in the glossary of the [requirements analysis](../01-requirements/requirements.md#3-glossary). In addition:

| Term | Definition |
|---|---|
| Done set | A set the user has marked as completed |
| Sync unit | A group of records versioned together (BR-SYNC-09) |
| Session | The credentials that keep a user signed in on a device |
| Reference device | Mid-range Android phone used for performance tests: 4 GB RAM, Android 13 or later (model named in the test plan) |

### 1.4 Related documents
- [Requirements analysis](../01-requirements/requirements.md): objectives, stakeholders, glossary, risks
- [Use-case descriptions](use-cases.md)
- [Business rules catalog](business-rules.md)
- [Acceptance criteria](acceptance-criteria.md)

### 1.5 Requirement notation
- "Shall" marks a mandatory requirement; "should" a recommended one.
- Priority: **M** must, **S** should, **C** could, **W** won't (in that release).
- Verification: **T** automated test, **D** demonstration, **I** inspection, **A** analysis.

## 2. Overall description

### 2.1 Product perspective
Forma is a new, self-contained product made of three parts:
- **Android app**: the full experience, including live workout logging; works offline.
- **Web app** (R3): history, statistics and program editing; requires a connection.
- **Server**: accounts, synchronization, public programs, built-in exercise library.

The Android app keeps a complete local copy of the user's data and exchanges changes with the server. The web app
talks to the server directly.

### 2.2 Product functions (R1)
- Account registration, sign-in, password reset, preferences (units, language)
- Exercise library with built-in and custom exercises and personal notes
- Program builder with weeks, program workouts, planned exercises and sets, duplication, rest times
- Active program with next-workout tracking and skipping
- Workout logging from a program or empty, with live editing, unilateral support and crash recovery
- Rest timer with background alerts
- Personal records with in-workout PR badges and a workout summary
- Workout history with editing
- Offline operation and automatic synchronization

### 2.3 User classes

| Class | Description | Technical skill | Frequency |
|---|---|---|---|
| Lifter | Trains 2–6 times a week, logs at the gym on a phone, often one-handed between sets | Basic | Several times a week |
| Trainer (R4) | Plans programs and reviews trainees, mostly on the web | Basic to medium | Daily |
| Admin (R3–R4) | Moderates public programs and approves trainers | Medium | Weekly |

### 2.4 Operating environment
- **Android app:** built for and tested on Android 16 (API 36, the target SDK); minimum supported version Android 10 (API 29); phones only (tablets not optimized in R1).
- **Web app (R3):** current and previous major versions of Chrome, Firefox, Safari and Edge; desktop and mobile widths.
- **Server (R1–R3):** a single Linux machine on a home network, reachable through a secure tunnel; must also run
  unchanged on a small cloud VM (NFR-11).

### 2.5 Design and implementation constraints
- Technology (to be justified in Phase 4): Java LTS with Spring Boot and PostgreSQL on the server; React Native
  (Expo) for Android; React / Next.js for the web; an OpenAPI description of the API.
- The repository is public: no secrets in source control; all dependencies and data must be licensed for
  commercial use.
- Exercise data and media must come from sources whose license allows public and commercial use, with attribution
  where required.
- Personal data of users in Colombia is subject to Law 1581 of 2012; a privacy policy is required before public
  launch (R3).

### 2.6 Release plan

| Release | Content |
|---|---|
| R1 | Everything in §2.2, Android only, English and Spanish |
| R2 | Progress charts, workout calendar, bodyweight and body measurements, on-device progress photos |
| R3 | Web app, public programs with likes, data export, account deletion, privacy policy. Public launch. |
| R4 | Trainers and admin |
| R5 | Social: follows, private profiles |
| R6 | Subscriptions, Google and Apple sign-in, iOS, more languages, automatic progression |

### 2.7 Assumptions and dependencies
- Users sign in online at least once before using the app offline.
- Program edits can happen on both web and Android, so conflicts are expected and handled (BR-SYNC-03).
- Live workout logging happens only on Android.
- Early usage is in the tens to hundreds of users.
- The server depends on an email delivery service for email verification and password reset (to be chosen in Phase 4).

## 3. External interface requirements

### 3.1 User interfaces
- **UI-01** — The Android app shall follow Material Design accessibility guidance: touch targets of at least
  48 dp and text contrast meeting WCAG 2.2 AA (NFR-15). (M, R1, I)
- **UI-02** — The app shall support light and dark themes, following the system setting by default. (S, R1, D)
- **UI-03** — All user-visible text shall come from translation files; English and Spanish shall be complete
  (NFR-08). (M, R1, T)
- **UI-04** — Numbers, dates and units shall be formatted for the user's language and unit preferences. (M, R1, T)
- **UI-05** — The workout screen shall allow completing a pre-filled set with one tap (NFR-16). (M, R1, D)
- **UI-06** — Destructive actions (discard, delete, sign out with pending changes) shall require confirmation. (M, R1, D)

### 3.2 Hardware interfaces
- **HW-01** — The app shall use the device's vibration and notification sound for rest-timer alerts when allowed
  by the user's settings. (M, R1, D)

### 3.3 Software interfaces
- **SW-01** — The app shall store data in an on-device database that survives app restarts and device reboots. (M, R1, T)
- **SW-02** — The app shall use the Android notification system for the ongoing rest-timer notification and the
  end-of-rest alert. (M, R1, D)
- **SW-03** — The server shall send transactional email (email verification, password reset) through an external email provider. (M, R1, D)
- **SW-04** — The built-in exercise library shall be imported from the selected open data sources by a repeatable
  import process that records source and license for each exercise. (M, R1, I)

### 3.4 Communication interfaces
- **COM-01** — All communication between clients and the server shall use HTTPS (TLS 1.2 or later). (M, R1, T)
- **COM-02** — The server API shall be a JSON over HTTP API described by an OpenAPI document that is kept in the
  repository and validated in CI. (M, R1, I)
- **COM-03** — The API shall be versioned so that older app versions keep working during a rollout. (S, R1, I)

## 4. Functional requirements

Each requirement lists priority, release, verification and the use cases (UC) and business rules (BR) that
detail it. Acceptance criteria are in [acceptance-criteria.md](acceptance-criteria.md).

### 4.1 Accounts and preferences

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| ACC-01 | The system shall let a guest register with email and password; the account becomes usable after the email is verified. | M | R1 | T | UC-01 · BR-ACC-01, 07 |
| ACC-02 | Registration shall set weight unit, length unit and language, preselected from the device. | M | R1 | T | UC-01 · BR-ACC-02 |
| ACC-03 | The system shall let a user sign in and sign out. | M | R1 | T | UC-02, UC-04 · BR-ACC-03, 04 |
| ACC-04 | The system shall let a user reset a forgotten password through an emailed link. | M | R1 | T | UC-03 · BR-ACC-05 |
| ACC-05 | The user shall be able to change units and language at any time; stored values shall not change. | M | R1 | T | UC-05 · BR-OWN-04 |
| ACC-06 | After one successful sign-in, the app shall remain fully usable offline; an expired session shall block only syncing. | M | R1 | T | UC-22 · BR-ACC-03 |
| ACC-07 | Sign-out shall warn about unsynced changes and remove the user's local data. | M | R1 | T | UC-04 · BR-ACC-06 |
| ACC-11 | The user shall be able to change their email address, which must be verified again. | S | R1 | T | BR-ACC-07 |
| ACC-08 | Account deletion | M | R3 | T | BR-OWN-05 |
| ACC-09 | Data export | M | R3 | T | BR-OWN-06 |
| ACC-10 | Google and Apple sign-in | W | R6 | – | – |

### 4.2 Exercise library

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| EXER-01 | The user shall be able to search exercises by name and filter by primary muscle and equipment, offline. | M | R1 | T | UC-06 |
| EXER-02 | An exercise shall show name, description, muscles, equipment, tracking type, unilateral flag, media when available, and source attribution. | M | R1 | D | UC-06 |
| EXER-03 | The built-in library shall contain only exercises whose data and media are licensed for public and commercial use. | M | R1 | I | SW-04 |
| EXER-04 | The user shall be able to create, edit, archive and restore private custom exercises. | M | R1 | T | UC-07 · BR-EX-01, 02, 03, 05 |
| EXER-05 | The user shall be able to keep a private personal note on any exercise. | M | R1 | T | UC-08 · BR-EX-04 |
| EXER-06 | Custom exercises in programs sent by a trainer are copied to the trainee | M | R4 | T | BR-OWN-02 |
| EXER-07 | Admin management of built-in exercises | M | R4 | T | BR-OWN-03 |

### 4.3 Programs

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| PROG-01 | The user shall be able to create programs made of ordered weeks, program workouts, planned exercises and planned sets. | M | R1 | T | UC-09, UC-10 |
| PROG-02 | A program shall be either fixed length or repeating. | M | R1 | T | UC-09 · BR-PROG-06 |
| PROG-03 | A planned set shall have a set type and optional targets matching the exercise's tracking type, including an optional RPE. | M | R1 | T | UC-10 · BR-LOG-07 |
| PROG-04 | A planned exercise shall have an optional program note shown during the workout. | M | R1 | T | UC-10 · BR-EX-04 |
| PROG-05 | The user shall be able to add, edit, reorder and delete weeks, program workouts, planned exercises and planned sets, and delete programs. | M | R1 | T | UC-10 · BR-PROG-08, 09 |
| PROG-06 | The user shall be able to duplicate a week or a program workout. | M | R1 | T | UC-10 |
| PROG-07 | A program shall have a default rest time that planned exercises can override. | M | R1 | T | UC-09 · BR-PROG-07 |
| PROG-08 | A guide shall be shown when the user creates their first program, and be available afterwards on demand. | S | R1 | D | UC-09 |
| PROG-09 | The user shall be able to activate one program and see its next workout. | M | R1 | T | UC-11 · BR-PROG-02, 03, 10 |
| PROG-10 | The user shall be able to skip the next workout, which is recorded in history. | M | R1 | T | UC-19 · BR-PROG-04 |
| PROG-11 | Browse and copy public programs | M | R3 | T | BR-OWN-02 |
| PROG-12 | Admins publish and unpublish public programs | M | R4 | T | – |
| PROG-13 | Trainers send programs to trainees | M | R4 | T | BR-OWN-02 |
| PROG-14 | Automatic progression | W | R6 | – | – |
| PROG-15 | Users publish their programs publicly | M | R3 | T | BR-PUB-03, 04 |
| PROG-16 | Like public programs | M | R3 | T | BR-PUB-02 |
| PROG-17 | Search, filter and rank public programs | M | R3 | T | BR-PUB-01 |
| PROG-18 | Report public programs | S | R3 | T | – |

### 4.4 Workout logging (Android)

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| LOG-01 | The user shall be able to start the next workout or any program workout of the active program. | M | R1 | T | UC-12 · BR-LOG-01, BR-PROG-05 |
| LOG-02 | The user shall be able to start an empty workout. | M | R1 | T | UC-13 · BR-LOG-10 |
| LOG-03 | A programmed workout shall start with copies of the planned exercises, sets, targets, rest times and notes. | M | R1 | T | UC-12 · BR-LOG-02, 03 |
| LOG-04 | The user shall be able to log each set's values, set type, to-failure flag and RPE, and mark it done. | M | R1 | T | UC-14 · BR-LOG-07 |
| LOG-05 | Unilateral exercises shall be logged per side with auto-fill. | M | R1 | T | UC-14 · BR-LOG-06 |
| LOG-06 | The user shall be able to add, remove, reorder and replace exercises and add, remove, reorder and edit sets during a workout without changing the program. | M | R1 | T | UC-15 · BR-PROG-01 |
| LOG-07 | The app shall show previous performance for each exercise. | M | R1 | T | UC-12 · BR-LOG-09 |
| LOG-08 | The user shall be able to write a workout note and per-exercise workout notes. | M | R1 | T | UC-15 |
| LOG-09 | Every change during a workout shall be saved locally immediately, and an interrupted workout shall be restored. | M | R1 | T | UC-23 · NFR-01 |
| LOG-10 | The user shall be able to finish or discard a workout. | M | R1 | T | UC-17, UC-18 · BR-LOG-04, 05, 08 |
| LOG-11 | A workout shall record start time, finish time and duration. | M | R1 | T | UC-17 · BR-LOG-11 |
| LOG-12 | The user shall be able to view workout history, including skipped entries. | M | R1 | T | UC-20 |
| LOG-13 | The user shall be able to edit and delete finished workouts. | M | R1 | T | UC-20 · BR-PR-08 |
| LOG-15 | A workout left in progress longer than a configurable period (default 12 hours, can be turned off) shall be finished automatically. | M | R1 | T | UC-23 · BR-LOG-12 |
| LOG-14 | After finishing, the app shall show a summary with duration, total volume, done sets and PRs hit. | M | R1 | D | UC-17 |

### 4.5 Rest timer

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| TIMER-01 | The rest timer shall start automatically when a set is done and a rest time applies. | M | R1 | T | UC-16 · BR-PROG-07, BR-TIMER-01 |
| TIMER-02 | The user shall be able to start a timer with a custom duration at any time during a workout. | M | R1 | T | UC-16 |
| TIMER-03 | The user shall be able to pause, resume, adjust by ±15 s and skip the timer. | M | R1 | T | UC-16 · BR-TIMER-02 |
| TIMER-04 | The app shall alert when the timer ends, including in the background and with the screen locked, under supported conditions. | M | R1 | D | UC-16 · BR-TIMER-03 |

### 4.6 Records and statistics

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| STAT-01 | The app shall show each exercise's max weight, rep PRs (1–12), e1RM and best session volume. | M | R1 | T | UC-21 · BR-PR-01..08 |
| STAT-02 | A set that sets a new PR shall be marked during the workout. | M | R1 | T | UC-14 · BR-PR-09 |
| STAT-03 | Per-exercise progress charts | M | R2 | T | – |
| STAT-04 | Workout calendar | S | R2 | D | – |

### 4.7 Body tracking (R2)
BODY-01 bodyweight, BODY-02 body measurements, BODY-03 charts, BODY-04 on-device progress photos. Specified in R2.

### 4.8 Synchronization

| ID | Requirement | Pri | Rel | Ver | UC / BR |
|---|---|---|---|---|---|
| SYNC-01 | All R1 features except registration, sign-in and password reset shall work without a network connection. | M | R1 | T | all UCs |
| SYNC-02 | Local changes shall be sent and server changes received automatically when online. | M | R1 | T | UC-22 · BR-SYNC-01, 06, 08, 09 |
| SYNC-03 | Conflicts shall be resolved by the conflict rules without silently losing user data. | M | R1 | T | UC-22 · BR-SYNC-02..05 |
| SYNC-04 | The app shall show sync status (synced, pending, failed) and allow a manual retry. | M | R1 | D | UC-22 |

### 4.9 Web, trainers, admin, social
WEB-01..03 (R3), TRN-01..04 and ADM-01 (R4), SOC-01..02 (R5) are defined in the requirements analysis and will be
specified in detail before their release.

## 5. Non-functional requirements

| ID | Requirement | Threshold | Verification |
|---|---|---|---|
| NFR-01 Data durability | A change the app has confirmed as saved survives app termination, device reboot and loss of connectivity. An in-progress workout is restored to its last saved state. | 0 lost confirmed changes in the test suite | Automated tests that kill the app and reboot the emulator mid-workout |
| NFR-02 Local responsiveness | Completing or editing a set is saved and shown in the UI quickly. | ≤ 100 ms at p95 on the reference device (a mid-range Android phone with 4 GB RAM, to be named) | Instrumented UI benchmark |
| NFR-03 API latency | Standard read and write requests respond quickly, measured at the server. | p95 ≤ 300 ms with 20 concurrent users on the R1 home server | Load test (k6) before each release |
| NFR-04 Sync latency | Once online, pending changes reach the server promptly. | ≤ 30 s after connectivity returns, app in foreground | Automated test |
| NFR-05 Authentication security | Passwords are never stored or logged in plain text. Sessions can be revoked. Login attempts are rate-limited. All traffic is encrypted in transit. | Lockout after 10 failed attempts in 15 min; TLS only | Security tests, OWASP ZAP baseline scan |
| NFR-06 Authorization | Every API request is checked against the actor's permissions (§2.3) and data ownership. | 0 cross-user data access in tests | Automated authorization tests per endpoint |
| NFR-07 Privacy | Stats are private by default. Data collection is limited to what features need. A privacy policy is published before public launch and reviewed against Colombian Law 1581 of 2012. | Policy published at R3 | Release checklist |
| NFR-08 Localization | All user-facing text is externalized. Dates, numbers and units are formatted by locale. Adding a language means adding translation files plus a release. | 100% of strings in EN and ES | Lint for hard-coded strings, CI check for missing keys |
| NFR-09 Availability (R1–R3) | The server runs on a home machine. The app keeps working offline during downtime. | Target ≥ 95% monthly uptime | External uptime monitor |
| NFR-10 Backup and recovery | Automatic encrypted backups are stored off the server. | Daily; 7 daily + 4 weekly kept; RPO ≤ 24 h; RTO ≤ 48 h; restore tested monthly | Restore drill log |
| NFR-11 Portability | The server environment is reproducible on another host without code changes. This covers configuration, secrets outside the repo, database migrations and persistent storage. | Move to a new host in ≤ 2 h by following the runbook | Documented dry run |
| NFR-12 Maintainability | Domain logic is independent of frameworks and the UI. The API is described by a machine-readable contract. | Coverage ≥ 80% for domain logic (PR rules, sync, program position) | CI coverage gate |
| NFR-13 Test automation | Every business rule in §5 has at least one automated test. CI runs on every pull request, and failing checks block merging. | 100% of BR covered (traceability §9) | CI, traceability review |
| NFR-14 Observability | The server records structured logs for errors, authentication events and sync batches, and exposes health status. | Alert sent when the health check fails for 5 min | Monitor configuration |
| NFR-15 Accessibility | Text contrast and touch targets meet accessibility guidelines. | WCAG 2.2 AA contrast; touch targets ≥ 48 dp | Accessibility scanner |
| NFR-16 Usability | Core logging works one-handed. | Completing a set with pre-filled values takes 1 tap | Usability test with 3 lifters |
| NFR-17 Extensibility for paid features | Which features a user can access is decided by their plan, and adding a paid feature doesn't change existing data. | n/a until R6 | Architecture review |

Additional security requirements:
- **SEC-01** — Passwords shall be stored only as salted hashes produced by a slow password-hashing function
  (e.g. Argon2id or bcrypt). (M, R1, I)
- **SEC-02** — Session credentials on the device shall be kept in the platform's secure storage. (M, R1, I)
- **SEC-03** — The server shall validate every request body against the API contract and reject unknown or
  invalid fields. (M, R1, T)
- **SEC-04** — Secrets (database passwords, signing keys, email credentials) shall be provided through the
  environment, never committed. (M, R1, I)
- **SEC-05** — Dependencies shall be scanned for known vulnerabilities in CI. (S, R1, T)

## 6. Data requirements

### 6.1 Main data entities (R1)
User, Preferences, Exercise (built-in or custom), PersonalExerciseNote, Program, Week, ProgramWorkout,
PlannedExercise, PlannedSet, ActiveProgramState, Workout, WorkoutExercise, WorkoutSet, SkippedEntry, SyncLog.
Their attributes and relationships are modeled in Phase 3 (domain model) and Phase 5 (database).

### 6.2 Data retention
- User data is kept until the user deletes it or deletes their account (R3).
- Deletion markers are kept per BR-SYNC-05.
- The sync log keeps losing versions for 90 days.
- Backups follow NFR-10 and expire within 30 days.

### 6.3 Data quality
- All quantities are stored in canonical units (BR-OWN-04) with the ranges in BR-LOG-07.
- All timestamps are stored in UTC with the original time-zone offset (BR-LOG-11).

## 7. Verification
Every requirement is verified by its method (T, D, I, A). Automated tests are named `TC-<requirement ID>-<n>` and
trace back to the acceptance criteria. A release is accepted when all its M requirements pass, and no S requirement
is left without a recorded decision.
