# Forma: Requirements Analysis (Phase 1), v0.2

| | |
|---|---|
| Status | Draft for review |
| Owner | Khalil |
| Date | 2026-12-16 |
| Supersedes | v0.1 (reviewed by senior PM, 7.5/10) |

**Change log v0.1 → v0.2:** defined the workout domain and glossary; added business rules for programs, logging,
PRs, ownership and sync; replaced last-write-wins with version-based conflict rules; split the MVP into
incremental releases; MoSCoW priorities and consistent IDs; measurable NFRs with verification methods;
acceptance criteria for critical stories; separated stakeholders from actors and product requirements from
technical decisions; added risks and a traceability matrix.

---

## 1. Purpose, scope and objectives

**Problem.** Lifters need a fast, reliable way to plan training programs and log workouts in the gym, often with no
signal, and to see their progress over time. Trainers need to program for their trainees and review what they
actually did.

**Vision.** Forma is an offline-first workout logging app for lifters, trainers and administrators, on Android
and the web.

**Objectives**

| ID | Objective | Measure of success |
|---|---|---|
| O1 | A lifter can plan a program and log a workout end to end with no network connection | Full workout logged in airplane mode, synced on reconnect with zero lost sets |
| O2 | Lifters can see progress | PRs, per-exercise charts, bodyweight and measurements visible |
| O3 | Trainers can program for and review trainees | Trainer sends a program and views trainee logs (R4) |
| O4 | Forma is a credible public portfolio project | Public repo with design docs, CI, tests, clean PR history |
| O5 | The product can later support a freemium model | Paid features can be added without changing the core model |

### 1.1 Release plan

| Release | Name | Contents |
|---|---|---|
| R1 | Core (Android alpha) | Accounts, exercise library, custom exercises, programs, workout logging, offline sync, workout history, rest timer, personal records, units, EN + ES |
| R2 | Progress | Progress charts, bodyweight and body measurements |
| R3 | Web + public launch | Web app, user-published public programs with likes, data export, account deletion, privacy policy. **No public launch before R3.** |
| R4 | Trainers and admin | Trainer applications, admin approval, trainer–trainee link, sending programs, viewing trainee logs, admin-published programs |
| R5 | Social | Follows, public/private profiles, follow requests |
| R6 | Business | Subscriptions, Google and Apple sign-in, iOS, more languages, automatic progression |

*R1 scope decided by Khalil on 2026-12-16: vertical slice + rest timer + PRs.*

**Out of scope:** nutrition, wearables, chat and messaging, in-app payments before R6.

### 1.2 Priorities

MoSCoW per release: **M** = must for that release, **S** = should, **C** = could, **W** = won't (this version).

---

## 2. Stakeholders and actors

### 2.1 Stakeholders (not system users)

| Stakeholder | Interest |
|---|---|
| Product owner / developer / operator (Khalil) | Builds, runs and maintains Forma; portfolio and future business |
| Recruiters and reviewers | Judge engineering quality through the public repo |
| Exercise data providers | License terms and attribution must be respected |

### 2.2 Actors

| Actor | Description | From |
|---|---|---|
| Guest | Not signed in | R1 |
| Lifter | Registered user who plans and logs training | R1 |
| Trainer | A lifter approved as trainer; has trainees | R4 |
| Admin | Manages trainers, public programs, built-in exercises | R3 (public programs), R4 (rest) |
| Sync service | Background actor that exchanges changes between device and server | R1 |

### 2.3 Permissions

| Capability | Guest | Lifter | Trainer | Admin |
|---|---|---|---|---|
| Sign up / sign in | ✓ | | | |
| View public programs (web) | ✓ | ✓ | ✓ | ✓ |
| Copy a public program | | ✓ | ✓ | ✓ |
| Manage own programs, workouts, custom exercises, body data | | ✓ | ✓ | ✓ |
| View a trainee's logs, stats and programs | | | ✓ (own trainees) | |
| Send programs to trainees | | | ✓ | |
| Approve or reject trainer applications | | | | ✓ |
| Publish own programs publicly, like public programs | | ✓ | ✓ | ✓ |
| Unpublish anyone's public program, edit built-in exercises | | | | ✓ |
| View an individual user's logs | | | | ✗ (aggregates only) |

---

## 3. Glossary

| Term | Definition |
|---|---|
| Exercise | A library definition of a movement (built-in or custom): name, description, media, muscles, equipment, tracking type, unilateral flag |
| Built-in exercise | An exercise in the shared library, managed by admins |
| Custom exercise | An exercise private to one user |
| Tracking type | What a set of an exercise records: weight + reps, bodyweight + reps, duration, or distance + duration |
| Unilateral exercise | An exercise performed one side at a time; reps are logged per side |
| Program | A training plan: an ordered list of weeks; fixed length or repeating |
| Routine | Informal name for a program with one week |
| Week | An ordered group of program workouts inside a program |
| Program workout | One planned training session in a program (e.g. "Push A"). A position in a sequence, **not** a calendar day |
| Planned exercise | An exercise placed in a program workout, with its order, planned sets and a note |
| Planned set | One set in a planned exercise: set type and optional targets |
| Workout | One actual training session, started from a program workout or empty |
| Workout exercise | An exercise performed inside a workout, with its order and notes; optionally linked to the planned exercise it came from |
| Workout set | One performed set: set type, values, to-failure flag, RPE, completed state |
| Set type | Warm-up, working, or drop set |
| Active program | The one program whose next program workout is suggested |
| Next workout | The program workout the active program suggests next |
| Skip | Explicitly passing over the next workout; recorded in history |
| PR | Personal record for an exercise under one metric defined in BR-PR |
| e1RM | Estimated one-repetition maximum (Epley) |
| Volume | Sum of weight × reps over counted sets |
| Sync | Exchanging local changes with the server |
| Conflict copy | A saved copy of a program version that lost a sync conflict |
| Archived | Hidden from libraries and pickers, but kept for history |

---

## 4. Functional requirements

Format: **ID — requirement** (priority, release). "The system" is Forma as a whole; "app" is the Android app.

### 4.1 Accounts and settings (ACC)
- **ACC-01** — A guest can register with email and password. (M, R1)
- **ACC-02** — Registration sets weight units (kg/lb) and length units (cm/in), defaulted from device region, and language, defaulted from device language (EN or ES, else EN). (M, R1)
- **ACC-03** — A user can sign in and sign out. (M, R1)
- **ACC-04** — A user can reset a forgotten password through a link sent by email. (M, R1)
- **ACC-05** — A user can change units and language at any time. Changing units changes only how values are shown. (M, R1)
- **ACC-06** — Once signed in, the app remains usable offline indefinitely. An expired session blocks only syncing, and the user is asked to sign in again when online. (M, R1)
- **ACC-07** — On sign-out, the app warns if there are unsynced changes, then removes the user's local data from the device. (M, R1)
- **ACC-08** — A user can delete their account (see BR-OWN-05). (M, R3)
- **ACC-09** — A user can export their data (see BR-OWN-06). (M, R3)
- **ACC-10** — A user can sign in with Google or Apple. (W, R6)

### 4.2 Exercise library (EXER)
- **EXER-01** — A user can browse and search exercises by name, primary muscle, and equipment. (M, R1)
- **EXER-02** — An exercise shows its name, description, muscles, equipment, tracking type, and images or video when available. (M, R1)
- **EXER-03** — The built-in library is seeded only from sources whose license allows public and commercial use, with attribution shown where required. (M, R1)
- **EXER-04** — A user can create, edit and archive custom exercises, visible only to them. (M, R1)
- **EXER-05** — A user can keep a personal note on any exercise (built-in or custom), private to them, shown whenever they log it (BR-EX-04). (M, R1)
- **EXER-06** — When a trainer sends a program that uses the trainer's custom exercises, a copy of each is added to the trainee's custom exercises. (M, R4)
- **EXER-07** — An admin can add and edit built-in exercises. (M, R4)

### 4.3 Programs (PROG)
- **PROG-01** — A user can create a program made of ordered weeks, each with ordered program workouts, each with ordered planned exercises, each with ordered planned sets. (M, R1)
- **PROG-02** — A program is either fixed length (N weeks) or repeating. (M, R1)
- **PROG-03** — A planned set has a set type and optional targets: reps or rep range, weight, RPE, duration, or distance, depending on tracking type. (M, R1)
- **PROG-04** — A planned exercise can have a note, shown under that exercise during the workout. (M, R1)
- **PROG-05** — A user can add, edit, reorder and delete weeks, program workouts, planned exercises and planned sets. (M, R1)
- **PROG-06** — A user can duplicate a selected week or program workout. (M, R1)
- **PROG-07** — A program has a default rest time (on/off plus seconds), which each planned exercise can override. (M, R1)
- **PROG-08** — The first time a user creates a program, a guide explains the program structure and rest-time settings. The guide can be reopened later. (S, R1)
- **PROG-09** — A user can activate a program, and sees its next workout (BR-PROG-02..05). (M, R1)
- **PROG-10** — A user can skip the next workout (BR-PROG-04). (M, R1)
- **PROG-11** — Guests and users can browse public programs on the web; users can copy one into their own programs. (M, R3)
- **PROG-15** — Any user can publish one of their programs publicly, and unpublish it. Copies already made are unaffected (BR-OWN-02). (M, R3)
- **PROG-16** — A signed-in user can like and unlike a public program. (M, R3)
- **PROG-17** — Public programs can be searched and filtered by name, number of program workouts per week, length and tracking focus. They are sorted by default with BR-PUB-01, with "most liked", "most copied" and "newest" as alternatives. (M, R3)
- **PROG-18** — A user can report a public program. An admin can unpublish reported programs. (S, R3 report; R4 admin tools)
- **PROG-12** — An admin can publish, edit and unpublish public programs. (M, R4)
- **PROG-13** — A trainer can send a program to a trainee. (M, R4)
- **PROG-14** — Automatic progression rules. (W, R6)

### 4.4 Workout logging (LOG), Android only
- **LOG-01** — A user can start the next workout, or any program workout of the active program. (M, R1)
- **LOG-02** — A user can start an empty workout. (M, R1)
- **LOG-03** — Starting from a program workout pre-fills planned exercises, sets, targets and notes (BR-LOG-02). (M, R1)
- **LOG-04** — A user can log each set with the values for the exercise's tracking type, set type, to-failure flag and optional RPE, and mark it completed. (M, R1)
- **LOG-05** — For unilateral exercises, reps are logged per side, with auto-fill of the other side (BR-LOG-06). (M, R1)
- **LOG-06** — During a workout, a user can add, remove, reorder and replace exercises, and add, remove, reorder and edit sets, including completed sets. (M, R1)
- **LOG-07** — While logging, the app shows the user's previous performance for that exercise. (M, R1)
- **LOG-08** — A user can add notes to a workout and to a workout exercise. (M, R1)
- **LOG-09** — Every change during a workout is saved locally at once. After an app restart or device reboot, the in-progress workout is restored. (M, R1)
- **LOG-10** — A user can finish a workout, or discard it (BR-LOG-04, 05). (M, R1)
- **LOG-11** — A workout records start time, finish time and duration. (M, R1)
- **LOG-12** — A user can view workout history, including skipped program workouts. (M, R1)
- **LOG-13** — A user can edit and delete finished workouts. (M, R1)
- **LOG-14** — After finishing, the app shows a summary: duration, total volume, completed sets and PRs hit. (M, R1)

### 4.5 Rest timer (TIMER)
- **TIMER-01** — When a set is completed and a rest time applies, the rest timer starts automatically. (M, R1)
- **TIMER-02** — A user can start a rest timer with a custom duration at any time during a workout. (M, R1)
- **TIMER-03** — A user can pause, resume, add or subtract 15 s, and skip the timer. (M, R1)
- **TIMER-04** — When the timer ends, the app alerts with sound and/or vibration, including when it is in the background or the screen is locked, under supported conditions (BR-TIMER-03). (M, R1)

### 4.6 Records and statistics (STAT)
- **STAT-01** — The system shows each exercise's PRs: max weight, rep PRs, e1RM, session volume (BR-PR). (M, R1)
- **STAT-02** — When a completed set sets a new PR, the app marks it during the workout. (M, R1)
- **STAT-03** — The system shows per-exercise charts over time for max weight, e1RM and session volume. (M, R2)
- **STAT-04** — The system shows a workout calendar. (S, R2)

### 4.7 Body tracking (BODY)
- **BODY-01** — A user can log bodyweight with a date. (M, R2)
- **BODY-02** — A user can log any of these optional body measurements with a date: body fat %, neck, shoulders, chest, waist, hips, arms (L/R), forearms (L/R), thighs (L/R), calves (L/R). (M, R2)
- **BODY-03** — The system charts bodyweight and each measurement over time. (M, R2)
- **BODY-04** — A user can take or attach progress photos. Photos stay on the device and are never uploaded to the server; device backup is left to the phone's own cloud provider. Photos are not included in sync or export. (S, R2)

### 4.8 Synchronization (SYNC)
- **SYNC-01** — All R1 features except registration, sign-in and password reset work without a network connection. (M, R1)
- **SYNC-02** — Local changes are sent to the server automatically when a connection is available, and server changes are received. (M, R1)
- **SYNC-03** — Conflicts are resolved by BR-SYNC rules, and no user data is silently lost. (M, R1)
- **SYNC-04** — The app shows sync status: synced, pending, or failed, and lets the user retry. (M, R1)

### 4.9 Web app (WEB)
- **WEB-01** — A user can view workout history, PRs and charts on the web. (M, R3)
- **WEB-02** — A user can create and edit programs on the web. (M, R3)
- **WEB-03** — The web app does not support logging a live workout. (W)

### 4.10 Trainers and admin (TRN, ADM), R4
- **TRN-01** — A lifter can apply to become a trainer; an admin approves or rejects with a reason. (M)
- **TRN-02** — A trainer can invite a lifter, or a lifter can request a trainer; the other party accepts or declines. (M)
- **TRN-03** — A lifter has at most one trainer at a time; either party can end the link. (M)
- **TRN-04** — A trainer can view a trainee's workouts, PRs, charts and programs, on mobile and web. (M)
- **ADM-01** — An admin sees aggregate usage counts only. (S)

### 4.11 Social (SOC), R5
- **SOC-01** — A user can follow another user. Profiles are public by default; stats are never public. (M)
- **SOC-02** — A user can make their profile private; new follows then need their approval. (M)

---

## 5. Business rules

### Exercises
- **BR-EX-01** — An exercise's tracking type and unilateral flag cannot be changed once it has been used in a workout. Otherwise history and PRs would mix values that can't be compared.
- **BR-EX-02** — Archiving a custom exercise hides it from the library and pickers. History, programs and PRs that use it still show it.
- **BR-EX-03** — Renaming or editing an exercise's details updates it everywhere, including history. No snapshots are kept.
- **BR-EX-04** — During a workout, an exercise's note is shown as the user's personal exercise note, followed by the program note for that planned exercise, if any. Either can be empty.

### Programs
- **BR-PROG-01** — Changes made during a workout never change the program. The workout stays linked to its program workout and counts in the program's history.
- **BR-PROG-02** — Only one program can be active. Activating another deactivates the current one, and its position is kept if it is reactivated.
- **BR-PROG-03** — The next workout is the program workout after the last finished or skipped one, in sequence order. It does not depend on calendar dates: however many days pass, the next workout stays the same.
- **BR-PROG-04** — Skipping records a "skipped" entry for that program workout in history and advances to the next one.
- **BR-PROG-05** — Starting any program workout other than the next one moves the position to that program workout once it is finished.
- **BR-PROG-06** — A fixed-length program is complete after its last program workout is finished or skipped. A repeating program goes back to week 1.
- **BR-PROG-07** — Rest time: if the planned exercise sets an override, that value is used. Otherwise the program default is used when it is on. Otherwise no automatic timer runs.

### Logging
- **BR-LOG-01** — A user can have at most one in-progress workout.
- **BR-LOG-02** — Starting from a program workout copies its planned exercises, sets, targets and notes into the workout. Later program edits never change a started or finished workout.
- **BR-LOG-03** — Each workout exercise keeps a link to the planned exercise it came from. The link is empty for exercises added during the workout.
- **BR-LOG-04** — Finishing asks for confirmation. If no set is completed, the app offers to discard instead.
- **BR-LOG-05** — Discarding permanently deletes the in-progress workout, after confirmation, with no undo.
- **BR-LOG-06** — Unilateral auto-fill: when both side fields of a set are empty and the user enters one, the other is filled with the same value. The user can overwrite it.
- **BR-LOG-07** — Value rules: reps are whole numbers from 0 to 999. Weight is 0 to 1000 kg, stored in kg. Weight can be negative only for bodyweight + reps exercises, meaning assisted. Duration is in seconds and distance in metres. Values for the exercise's tracking type are required to complete a set.

### Rest timer
- **BR-TIMER-01** — Only one rest timer runs at a time. Starting a new one, automatically or manually, replaces it.
- **BR-TIMER-02** — A paused timer doesn't count down.
- **BR-TIMER-03** — The end-of-rest alert is guaranteed when notification permission is granted and the app hasn't been force-stopped. The app asks for permission on first use and explains the limits of battery optimization and Do Not Disturb.

### Personal records (PR)
- **BR-PR-01** — Only completed working sets and drop sets count. Warm-up sets never count.
- **BR-PR-02** — PRs exist only for weight + reps exercises, and for bodyweight + reps exercises logged with added weight above 0.
- **BR-PR-03** — Max weight is the highest weight in a counted set.
- **BR-PR-04** — A rep PR is the highest weight for each rep count from 1 to 12.
- **BR-PR-05** — e1RM = weight × (1 + reps / 30) (Epley), from counted sets of 1 to 10 reps. A 1-rep set uses the weight itself.
- **BR-PR-06** — Session volume is the sum of weight × reps over counted sets of that exercise in one workout.
- **BR-PR-07** — Unilateral: volume uses left reps + right reps. Rep PRs and e1RM use the lower of the two.
- **BR-PR-08** — PRs are always derived from current history, so editing or deleting a workout can change them.

### Public programs (PUB)
- **BR-PUB-01** — Default ranking: likes received in the last 90 days, then copies. This keeps new good programs from being buried under old ones.
- **BR-PUB-02** — A user can like a program once. Liking one's own program is not allowed.
- **BR-PUB-03** — A public program shows the author's display name only. It never shows the author's training data.
- **BR-PUB-04** — A program that uses custom exercises can be published. The custom exercises are copied to whoever copies the program (BR-OWN-02).

### Ownership and data lifecycle (OWN)
- **BR-OWN-01** — Every program, workout, custom exercise and body entry belongs to exactly one user.
- **BR-OWN-02** — Sharing creates an independent copy owned by the recipient. This covers trainer programs, copied public programs, and the custom exercises they use. Changes to, or deletion of, the original or the sender's account never affect copies.
- **BR-OWN-03** — Built-in exercises belong to the system and are never deleted while referenced. They can only be archived.
- **BR-OWN-04** — Unit preferences are display settings. Stored values are always kg, cm, seconds and metres.
- **BR-OWN-05** — Account deletion: it needs a connection and the password. It takes effect immediately and revokes all sessions. It deletes all the user's server data at once and wipes local data on the device. Data in backups expires within 30 days. Unsynced changes are lost, and the user is warned first. Copies held by others (BR-OWN-02) remain. The user's public programs stay published with the author reference removed, shown as "Deleted user", and keep their likes.
- **BR-OWN-06** — Export needs a connection. It produces one complete JSON file with relations preserved, plus a CSV of all workout sets. Media files are not included.
- **BR-OWN-07** — Admins cannot view an individual user's training data.

### Synchronization (SYNC)
- **BR-SYNC-01** — Every record has an ID generated on the device where it is created. Uploading the same record twice never creates a duplicate.
- **BR-SYNC-02** — Every record has a server-assigned version. A change is accepted only if it was based on the current version. Device clocks are never used to decide conflicts.
- **BR-SYNC-03** — Conflicting changes to the same record:
  - **Programs:** the server keeps the version it already has. The device's out-of-date version is saved as a new program named "<name> (conflict copy)", so the user can compare and keep either one.
  - **Workouts and body entries:** the version that reaches the server last wins. The losing version is kept in a server-side sync log for recovery (not shown in the app in R1). No duplicate workouts are created, so PRs are never double-counted.
- **BR-SYNC-04** — Edit vs delete: the edit wins and the record is restored.
- **BR-SYNC-05** — Deletions are kept as deletion markers until every device of the user has synced them.
- **BR-SYNC-06** — Changes are sent in batches. A batch is applied entirely or not at all. Failed batches are retried automatically with increasing delays.
- **BR-SYNC-07** — Workouts are created only on Android, so a workout can only conflict when the same finished workout is edited in two places.


---

## 6. Non-functional requirements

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

---

## 7. User stories and acceptance criteria

Critical stories have full Given/When/Then criteria. The rest are listed for traceability.

**US-01 Register** (ACC-01, ACC-02): As a lifter, I want to sign up with email and pick my units and language, so the app speaks my language and my units.
- Given I'm on the sign-up screen, when I enter a valid email and a password of at least 8 characters, then my account is created and I'm signed in.
- Given my phone region is the US, then lb is preselected. Otherwise kg is preselected.
- Given the email is already registered, then I see an error and no account is created.

**US-02 Log offline** (SYNC-01, LOG-04, LOG-09, NFR-01): As a lifter, I want logging to work with no signal, so the gym basement isn't a problem.
- Given I've signed in before, and my device has no connection, when I start a workout and complete sets, then each set is saved on the device and sync status shows "pending".
- Given I force-close the app mid-workout, when I reopen it, then the workout is restored with every completed set.

**US-03 Sync later** (SYNC-02, SYNC-04, BR-SYNC-01): As a lifter, I want my offline workouts to reach the server on their own.
- Given I have pending changes, when the connection returns, then they're uploaded within 30 s and status shows "synced".
- Given an upload was interrupted and retried, then the server holds exactly one copy of each workout.

**US-04 Start next workout** (LOG-01, LOG-03, BR-PROG-03, BR-LOG-02): As a lifter, I want to start my next programmed workout with everything pre-filled.
- Given I have an active program and I finished "Push A" last, when I open the app 5 days later, then "Next: Pull A" is suggested.
- When I start it, then its exercises, planned sets, targets and notes appear in the workout.
- Given I then edit "Pull A" in the program, then the workout I already started doesn't change.

**US-05 Skip** (PROG-10, BR-PROG-04): As a lifter, I want to skip a workout I can't do.
- When I skip "Pull A", then history shows "Skipped: Pull A" and the next workout becomes "Legs A".

**US-06 Change things mid-workout** (LOG-06, BR-PROG-01): As a lifter, I want to swap exercises and add sets during a workout without changing my program.
- When I replace an exercise and add a set, then the workout reflects it, and the program is unchanged.

**US-07 Unilateral auto-fill** (LOG-05, BR-LOG-06): As a lifter, I want the other side filled in for me.
- Given both sides are empty, when I enter 10 for left, then right shows 10. When I change right to 8, then the set saves L10/R8.

**US-08 Rest timer** (TIMER-01..04, BR-PROG-07): As a lifter, I want the rest timer to start by itself and alert me with the screen locked.
- Given the exercise has a 90 s rest time, when I complete a set, then a 90 s timer starts.
- Given the screen is locked and notification permission was granted, when the timer ends, then the phone alerts.
- Given no rest time applies, when I tap the rest button and pick 60 s, then a 60 s timer starts.

**US-09 PR badge** (STAT-01, STAT-02, BR-PR-01..05): As a lifter, I want to know when I hit a PR.
- Given my best bench press is 100 kg × 5, when I complete a working set of 100 kg × 6, then the set is marked as a rep PR for 6 reps, and as an e1RM PR.
- Given I complete a warm-up set heavier than my best, then no PR is shown.

**US-10 Finish or discard** (LOG-10, BR-LOG-04, BR-LOG-05): As a lifter, I want to finish or throw away a workout safely.
- When I tap Finish, then I'm asked to confirm. If no sets are completed, I'm offered Discard.
- When I confirm Discard, then the workout is removed for good.

**US-11 Archive custom exercise** (EXER-04, BR-EX-02): As a lifter, I want to remove an exercise without breaking my history.
- When I archive "Cable Y-raise", then it no longer appears in the library, and past workouts still show it.

**US-12 Program with weeks** (PROG-01, PROG-06): As a lifter, I want to build a multi-week program and duplicate weeks.
- When I duplicate week 1, then week 2 has identical program workouts, exercises, sets and notes.

**US-13 Delete account** (ACC-08, BR-OWN-05): As a user, I want to delete my account and data.
- Given I'm online, when I confirm with my password, then my account and server data are deleted, all sessions end, and local data is wiped.
- Given I'm offline, then the delete option says a connection is required.

Further stories, criteria to be written in Phase 2:
- US-14: password reset (ACC-04)
- US-15: change units and language (ACC-05)
- US-16: sign out with pending changes (ACC-07)
- US-17: browse the library (EXER-01..03)
- US-18: create a custom exercise (EXER-04)
- US-19: activate a program (PROG-09)
- US-20: create-program guide (PROG-08)
- US-21: empty workout (LOG-02)
- US-22: previous performance (LOG-07)
- US-23: history (LOG-12)
- US-24: edit a past workout (LOG-13)
- US-25: sync failure and retry (SYNC-04)
- US-26: progress charts (STAT-03)
- US-27: body tracking (BODY-01..03)
- US-28: web view (WEB-01, 02)
- US-29: copy a public program (PROG-11)
- US-30: export (ACC-09)
- US-31: Spanish UI (NFR-08)
- US-32: personal exercise note shown with the program note (EXER-05, BR-EX-04)
- Trainer, admin and social stories (R4–R5)

---

## 8. Constraints, assumptions and risks

### 8.1 Constraints

| Type | ID | Constraint |
|---|---|---|
| Business | CB-1 | Solo, part-time developer; no deadline |
| Business | CB-2 | Budget about $0 until there are paying users, then $5–15/month |
| Business | CB-3 | Exercise data and media must be licensed for public and commercial use |
| Business | CB-4 | Android and web first. iOS needs an Apple developer account ($99/year), so it comes later |
| Technical | CT-1 | Technology choices (recorded here, justified in Phase 4): Spring Boot (Java LTS) + PostgreSQL; React Native (Expo); React / Next.js; OpenAPI contract |
| Infrastructure | CI-1 | R1–R3 server is a home laptop: residential connection, possibly dynamic IP, no UPS |
| Development | CD-1 | Public repository: no secrets in git; dependencies must allow commercial use |
| Development | CD-2 | Git workflow: feature branches, PRs into protected main, squash merge, Conventional Commits |

### 8.2 Assumptions

- **A1** — Users sign in online at least once before using the app offline.
- **A2** — Conflicts *will* happen, because programs can be edited on both web and mobile, so they need explicit rules (§5 SYNC). *(Replaces v0.1's "conflicts are rare".)*
- **A3** — Live workout logging happens only on Android, so the web app needs no offline mode.
- **A4** — Early usage is tens to hundreds of users, so a single database instance is enough.
- **A5** — Paid features are undefined; R1–R5 are free.

### 8.3 Risks

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| RK-1 | Home server hardware, power or network failure | Downtime, data loss | Offline-first app, off-site backups (NFR-10), portability runbook (NFR-11) |
| RK-2 | Exposing a home machine to the internet | Security breach | Tunnel instead of open ports, plus authentication, patching, monitoring, least-privilege OS user. The tunnel alone is not enough. |
| RK-3 | Sync complexity underestimated | Delays, data bugs | Sync rules fixed in requirements; heavy automated tests; sync built in the R1 vertical slice first |
| RK-4 | Android background limits delay timer alerts | Poor UX | BR-TIMER-03; test on several vendors' phones |
| RK-5 | Exercise media license misread | Takedown, legal exposure | License review recorded per source before import |
| RK-6 | Scope creep for a solo developer | Never shipping | Incremental releases, MoSCoW, R1 kept to the vertical slice |

---

## 9. Traceability (R1, initial)

Tests are named **TC-<requirement ID>-n** and defined in Phase 8. Each row must have at least one passing test before its release.

| Requirement | Business rules | Story | Test |
|---|---|---|---|
| ACC-01, ACC-02 | BR-OWN-04 | US-01 | TC-ACC-01-1..3 |
| ACC-06, ACC-07 | — | US-16 | TC-ACC-06-1, TC-ACC-07-1 |
| EXER-04 | BR-EX-01, BR-EX-02, BR-EX-03 | US-11, US-18 | TC-EXER-04-1..3 |
| EXER-05, PROG-04 | BR-EX-04 | US-32 | TC-EXER-05-1 |
| PROG-01, PROG-06 | — | US-12 | TC-PROG-01-1, TC-PROG-06-1 |
| PROG-07 | BR-PROG-07 | US-08 | TC-PROG-07-1 |
| PROG-09, PROG-10 | BR-PROG-02..06 | US-04, US-05, US-19 | TC-PROG-09-1..4, TC-PROG-10-1 |
| LOG-01, LOG-03 | BR-LOG-02, BR-LOG-03 | US-04 | TC-LOG-03-1..2 |
| LOG-05 | BR-LOG-06, BR-PR-07 | US-07 | TC-LOG-05-1 |
| LOG-06 | BR-PROG-01 | US-06 | TC-LOG-06-1 |
| LOG-09 | NFR-01 | US-02 | TC-LOG-09-1..2 |
| LOG-10 | BR-LOG-04, BR-LOG-05 | US-10 | TC-LOG-10-1..2 |
| TIMER-01..04 | BR-TIMER-01..03 | US-08 | TC-TIMER-01..04 |
| STAT-01, STAT-02 | BR-PR-01..08 | US-09 | TC-STAT-01-1..8 |
| SYNC-01..04 | BR-SYNC-01..07 | US-02, US-03, US-25 | TC-SYNC-01..07 |

---

## 10. Open questions

- **Q4** — Which features go in the paid tier (R6)? Deferred by Khalil; candidates: unlimited programs, advanced analytics, trainer seats.
