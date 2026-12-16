# Forma: Use-case descriptions (R1)

This document describes, step by step, how actors interact with Forma for every use case in release R1.
Requirement IDs (e.g. `LOG-04`) refer to the [SRS](srs.md); rule IDs (e.g. `BR-LOG-02`) refer to the
[business rules catalog](business-rules.md).

Conventions:
- **Main flow** steps are numbered. **Alternate flows** are valid variations, numbered by the step they branch from
  (e.g. `4a`). **Exceptions** are failures.
- "The app" is the Android app. "The server" is the Forma backend. Unless a use case says otherwise, it works
  offline and its changes are synchronized later by UC-22.

## Use-case index

| ID | Use case | Primary actor | Works offline |
|---|---|---|---|
| UC-01 | Register account | Guest | No |
| UC-02 | Sign in | Guest | No |
| UC-03 | Reset password | Guest | No |
| UC-04 | Sign out | Lifter | Yes (with warning) |
| UC-05 | Change preferences | Lifter | Yes |
| UC-06 | Browse exercise library | Lifter | Yes |
| UC-07 | Manage custom exercise | Lifter | Yes |
| UC-08 | Edit personal exercise note | Lifter | Yes |
| UC-09 | Create program | Lifter | Yes |
| UC-10 | Edit program structure | Lifter | Yes |
| UC-11 | Activate program | Lifter | Yes |
| UC-12 | Start programmed workout | Lifter | Yes |
| UC-13 | Start empty workout | Lifter | Yes |
| UC-14 | Log a set | Lifter | Yes |
| UC-15 | Modify workout in progress | Lifter | Yes |
| UC-16 | Use rest timer | Lifter | Yes |
| UC-17 | Finish workout | Lifter | Yes |
| UC-18 | Discard workout | Lifter | Yes |
| UC-19 | Skip program workout | Lifter | Yes |
| UC-20 | Review and edit workout history | Lifter | Yes |
| UC-21 | View exercise records | Lifter | Yes |
| UC-22 | Synchronize changes | Sync service | n/a |
| UC-23 | Recover in-progress workout | Lifter | Yes |

Actor "Lifter" means any signed-in user; trainers and admins (R4) inherit every lifter use case.

---

## UC-01 Register account

| | |
|---|---|
| Primary actor | Guest |
| Goal | Create an account and start using the app |
| Requirements | ACC-01, ACC-02 |
| Rules | BR-ACC-01, BR-ACC-02, BR-ACC-07, BR-OWN-04 |
| Preconditions | App installed; device online |
| Trigger | Guest taps "Create account" |

**Main flow**
1. The app shows the registration form with email, password, weight unit, length unit and language. Units are
   preselected from the device region and language from the device language (BR-ACC-02).
2. The guest enters email and password and optionally changes the preselected values.
3. The guest accepts the terms of use and privacy policy and submits.
4. The app validates the input locally (BR-ACC-01).
5. The server creates an unverified account, stores the password hash and sends a verification email (BR-ACC-07).
6. The app shows "Check your email", with options to re-send the email or change the address.
7. The guest opens the link; the server marks the email as verified.
8. The app detects the verification (or the guest taps "I've verified"), receives a session, downloads the built-in
   exercise library and opens the home screen.

**Alternate flows**
- 7a. The link has expired: the page offers to send a new one.
- 8a. The library download is interrupted: the app opens the home screen and retries in the background (UC-22).

**Exceptions**
- 4a. Invalid email or password: the app highlights the field and explains the rule; nothing is sent.
- 5a. Email already registered: the server rejects; the app offers "Sign in" and "Reset password".
- 5b. Device offline or server unreachable: the app says a connection is required and keeps the form filled.

**Postconditions**: a verified account exists; the user is signed in on this device; preferences are saved.

---

## UC-02 Sign in

| | |
|---|---|
| Primary actor | Guest |
| Requirements | ACC-03, ACC-06 |
| Rules | BR-ACC-03, BR-ACC-04, BR-ACC-07 |
| Preconditions | Account exists; device online |
| Trigger | Guest taps "Sign in" |

**Main flow**
1. The guest enters email and password and submits.
2. The server verifies the credentials and returns a session.
3. The app downloads the user's data and opens the home screen.

**Alternate flows**
- 3a. The download is large or interrupted: the app shows progress, lets the user start using cached data, and
  completes in the background.

**Exceptions**
- 2a. Wrong email or password: a generic "email or password is incorrect" message (no hint which one).
- 2c. Email not verified yet: the app shows "Check your email" with a re-send option (BR-ACC-07).
- 2b. Too many failed attempts: sign-in for that account is blocked for 15 minutes (BR-ACC-04).
- 1a. Offline: the app says a connection is required.

**Postconditions**: the user is signed in; local data matches the server.

---

## UC-03 Reset password

| | |
|---|---|
| Primary actor | Guest |
| Requirements | ACC-04 |
| Rules | BR-ACC-01, BR-ACC-05 |
| Preconditions | Device online |
| Trigger | Guest taps "Forgot password?" |

**Main flow**
1. The guest enters an email address.
2. The server sends a reset link if an account exists; the app always shows the same confirmation message
   (BR-ACC-05).
3. The guest opens the link, which opens a reset page (app or web).
4. The guest enters a new password; the server validates it (BR-ACC-01) and saves it.
5. The server revokes every existing session of that account.
6. The guest is asked to sign in (UC-02).

**Exceptions**
- 3a. Link expired (older than 1 hour) or already used: the page explains it and offers to send a new link.

**Postconditions**: the password is changed; all previous sessions are invalid.

---

## UC-04 Sign out

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | ACC-07 |
| Rules | BR-ACC-06 |
| Preconditions | Signed in |
| Trigger | Lifter taps "Sign out" in settings |

**Main flow**
1. The app checks for unsynced changes and an in-progress workout. There are none.
2. The app asks for confirmation.
3. The app revokes the session on the server, deletes all of the user's local data and shows the welcome screen.

**Alternate flows**
- 1a. There are unsynced changes: the app warns that they will be lost and offers "Sync now" (online only),
  "Sign out anyway" and "Cancel".
- 1b. A workout is in progress: the app asks the user to finish or discard it first.
- 3a. Offline: the app deletes local data; the server session expires on its own (BR-ACC-03).

**Postconditions**: no user data remains on the device.

---

## UC-05 Change preferences

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | ACC-05 |
| Rules | BR-OWN-04 |
| Trigger | Lifter opens settings |

**Main flow**
1. The lifter changes weight unit, length unit or language.
2. The app saves the preference and immediately redisplays all values and text accordingly.

**Postconditions**: stored values are unchanged; only presentation changes.

---

## UC-06 Browse exercise library

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | EXER-01, EXER-02, EXER-03 |
| Rules | BR-EX-02 |
| Trigger | Lifter opens the library, or taps "Add exercise" in a program or workout |

**Main flow**
1. The app lists active built-in and custom exercises, custom ones marked as such, sorted by name.
2. The lifter searches by name and/or filters by primary muscle and equipment.
3. The lifter opens an exercise and sees its details, media (if available) and attribution.

**Alternate flows**
- 3a. Opened from "Add exercise": the lifter selects one or more exercises and they are added (UC-10, UC-15).
- 3b. Media is not cached and the device is offline: a placeholder is shown.
- 2a. No results: the app offers "Create custom exercise" with the search text as the name (UC-07).

---

## UC-07 Manage custom exercise

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | EXER-04 |
| Rules | BR-EX-01, BR-EX-02, BR-EX-03, BR-EX-05 |
| Trigger | Lifter taps "Create custom exercise", or opens one of their custom exercises |

**Main flow (create)**
1. The lifter enters name, tracking type, unilateral flag, primary muscle, optional secondary muscles, equipment
   and description.
2. The app validates (BR-EX-05) and saves the exercise as private to the lifter.

**Alternate flows**
- Edit: the lifter changes any field; tracking type and unilateral flag are locked if the exercise has been used
  in a workout (BR-EX-01). Changes apply everywhere, including history (BR-EX-03).
- Archive: the lifter archives the exercise; it disappears from the library and pickers but remains in
  programs and history (BR-EX-02). If it is used in a program, the app says so before archiving.
- Restore: the lifter opens "Archived exercises" and restores one.

**Exceptions**
- 2a. The lifter already has an active custom exercise with the same name: the app asks for a different name.

---

## UC-08 Edit personal exercise note

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | EXER-05 |
| Rules | BR-EX-04 |
| Trigger | Lifter opens an exercise's details, or the note area during a workout |

**Main flow**
1. The lifter writes or edits their personal note for the exercise (built-in or custom).
2. The app saves it; it is private to the lifter.
3. In every workout, the note is shown for that exercise, followed by the program note if there is one.

---

## UC-09 Create program

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | PROG-01, PROG-02, PROG-07, PROG-08 |
| Rules | BR-PROG-07 |
| Trigger | Lifter taps "Create program" |

**Main flow**
1. If this is the lifter's first program, the app shows the guide explaining weeks, program workouts and rest
   times (PROG-08); otherwise it is available behind a "Show guide" button.
2. The lifter enters a name, optional description, and chooses fixed length (number of weeks) or repeating.
3. The lifter sets the default rest time on or off, and its duration.
4. The app creates the program with its weeks (one week for a repeating program, N for a fixed length of N weeks),
   each with one empty program workout.
5. The lifter builds the program (UC-10) and saves.

**Alternate flows**
- 5a. The lifter leaves the editor: the program is kept as saved so far (drafts are ordinary programs).
- 2a. A program with this name already exists: allowed; programs are identified internally, names need not be unique.

---

## UC-10 Edit program structure

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | PROG-03, PROG-04, PROG-05, PROG-06 |
| Rules | BR-PROG-01, BR-PROG-08, BR-PROG-09 |
| Trigger | Lifter opens a program in the editor |

**Main flow**
1. The lifter adds, renames, reorders or deletes weeks and program workouts.
2. The lifter adds exercises to a program workout from the library (UC-06), and reorders or removes them.
3. For each planned exercise, the lifter adds planned sets with a set type and optional targets, optionally
   overrides the rest time, and writes an optional program note.
4. The app saves each change immediately.

**Alternate flows**
- 1a. Duplicate: the lifter selects a week or program workout and taps "Duplicate"; a full copy (exercises, sets,
  targets, notes, rest times) is inserted right after it (PROG-06).
- 1b. The program is active and the lifter deletes the program workout that is next: the next workout moves to
  the following one (BR-PROG-09).
- 1c. Delete program: the program is removed from the program list; finished workouts keep their data and show
  the program's name (BR-PROG-08).

---

## UC-11 Activate program

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | PROG-09 |
| Rules | BR-PROG-02, BR-PROG-03, BR-PROG-10 |
| Trigger | Lifter taps "Activate" on a program |

**Main flow**
1. If another program is active, the app says it will be deactivated (its position is kept).
2. The app asks where to start: the first program workout (default), or a chosen one (BR-PROG-10).
3. The program becomes active and the home screen shows its next workout.

**Alternate flows**
- 2a. The program was active before: the app offers to continue from its saved position or restart.

---

## UC-12 Start programmed workout

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-01, LOG-03, LOG-07, LOG-11 |
| Rules | BR-LOG-01, BR-LOG-02, BR-LOG-03, BR-PROG-05, BR-EX-04 |
| Preconditions | An active program exists |
| Trigger | Lifter taps "Start" on the next workout, or picks another program workout of the active program |

**Main flow**
1. The app checks that no workout is in progress (BR-LOG-01).
2. The app creates a workout, records the start time, and copies the program workout's exercises, planned sets,
   targets, rest times and notes into it (BR-LOG-02, BR-LOG-03).
3. Each set is pre-filled with its targets. Each exercise shows the lifter's previous performance (BR-LOG-09) and
   its notes (BR-EX-04).
4. The workout screen opens; the lifter continues with UC-14.

**Alternate flows**
- 1a. A workout is already in progress: the app offers "Resume it" or "Discard it and start this one" (UC-18).

---

## UC-13 Start empty workout

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-02, LOG-11 |
| Rules | BR-LOG-01, BR-LOG-10 |
| Trigger | Lifter taps "Start empty workout" |

**Main flow**
1. The app checks that no workout is in progress (BR-LOG-01; same alternate flow as UC-12 1a).
2. The app creates a workout named by BR-LOG-10, records the start time and opens it with no exercises.
3. The lifter adds exercises (UC-15) and logs sets (UC-14).

**Postconditions**: the workout is not linked to any program.

---

## UC-14 Log a set

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-04, LOG-05, STAT-02, TIMER-01 |
| Rules | BR-LOG-06, BR-LOG-07, BR-PR-01..08, BR-PROG-07 |
| Preconditions | A workout is in progress |
| Trigger | Lifter edits a set's values or taps its "done" checkbox |

**Main flow**
1. The lifter enters or adjusts the values required by the exercise's tracking type, and optionally the set type,
   to-failure flag and RPE.
2. The lifter marks the set done.
3. The app validates the values (BR-LOG-07) and saves the set locally (NFR-02).
4. The app checks whether the set is a new PR (BR-PR) and, if so, marks it with a PR badge.
5. If a rest time applies (BR-PROG-07), the rest timer starts (UC-16).

**Alternate flows**
- 1a. Unilateral exercise: when both side fields are empty and the lifter fills one, the other gets the same value
  (BR-LOG-06).
- 2a. The lifter unmarks a done set: it returns to not done; any PR badge from it is recalculated.

**Exceptions**
- 3a. A required value is missing or out of range: the set is not marked done and the field is highlighted.

---

## UC-15 Modify workout in progress

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-06, LOG-08 |
| Rules | BR-PROG-01, BR-LOG-03 |
| Preconditions | A workout is in progress |
| Trigger | Lifter uses the workout editing controls |

**Main flow**
1. The lifter does any of: add exercises (UC-06), remove an exercise, reorder exercises, replace an exercise,
   add/remove/reorder sets, edit completed sets, write a workout note or an exercise note.
2. The app saves each change immediately.

**Alternate flows**
- Replace exercise: the replaced exercise's completed sets are kept only if the new exercise has the same tracking
  type; otherwise the app warns that they will be removed.
- Remove an exercise that has completed sets: the app asks for confirmation.

**Postconditions**: the program is never changed by these edits (BR-PROG-01).

---

## UC-16 Use rest timer

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | TIMER-01..04 |
| Rules | BR-TIMER-01..04, BR-PROG-07 |
| Preconditions | A workout is in progress |
| Trigger | A set is marked done with a rest time applying, or the lifter taps the rest timer button |

**Main flow**
1. The timer starts with the applicable duration and is visible on the workout screen and as an ongoing
   notification.
2. The lifter may pause, resume, add or subtract 15 seconds, or skip.
3. When the timer reaches zero, the app alerts with sound and/or vibration according to device settings, also
   when the app is in the background or the screen is locked (BR-TIMER-03).

**Alternate flows**
- 1a. Manual start: the lifter taps the rest timer button and picks a duration (presets 30 s to 5 min, or custom).
- 1b. Another timer is running: the new one replaces it (BR-TIMER-01).
- 3a. Notification permission not granted: the timer still runs on screen; the app explains that alerts in the
  background need the permission.

---

## UC-17 Finish workout

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-10, LOG-11, LOG-14 |
| Rules | BR-LOG-04, BR-LOG-08, BR-PROG-03, BR-PROG-05, BR-PROG-06 |
| Preconditions | A workout is in progress with at least one completed set |
| Trigger | Lifter taps "Finish" |

**Main flow**
1. The app asks for confirmation and says how many sets are not done.
2. The lifter confirms.
3. The app records the finish time and duration and removes sets that are not done (BR-LOG-08).
4. If the workout came from a program, the program position advances (BR-PROG-03, BR-PROG-05, BR-PROG-06).
5. The app shows the summary: duration, total volume, completed sets and PRs hit (LOG-14).
6. Rest timer stops and its notification is removed.

**Alternate flows**
- 1a. No set is done: the app offers "Discard workout" (UC-18) instead of finishing (BR-LOG-04).
- 2a. The lifter cancels: the workout stays in progress.

**Postconditions**: the workout appears in history and is queued for sync.

---

## UC-18 Discard workout

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-10 |
| Rules | BR-LOG-05 |
| Preconditions | A workout is in progress |
| Trigger | Lifter taps "Discard" |

**Main flow**
1. The app asks for confirmation, stating that this cannot be undone.
2. The lifter confirms; the workout and all its sets are deleted; the program position does not change.

---

## UC-19 Skip program workout

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | PROG-10, LOG-12 |
| Rules | BR-PROG-04, BR-PROG-06 |
| Preconditions | An active program exists; no workout is in progress from that program workout |
| Trigger | Lifter taps "Skip" on the next workout |

**Main flow**
1. The app asks for confirmation.
2. The app records a "skipped" history entry with the program workout and date.
3. The next workout advances to the following program workout.

**Alternate flows**
- The lifter deletes a "skipped" entry from history: the entry is removed; the program position does not move back.

---

## UC-20 Review and edit workout history

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-12, LOG-13 |
| Rules | BR-PR-08, BR-SYNC-03 |
| Trigger | Lifter opens History |

**Main flow**
1. The app lists finished workouts and skipped entries, newest first, with date, name, duration, volume and PR count.
2. The lifter opens a workout and sees every exercise and set.
3. The lifter edits values, sets, exercises, notes, start time or duration, or deletes the workout.
4. The app saves the change and recalculates affected PRs (BR-PR-08).

**Alternate flows**
- 3a. Delete: the app asks for confirmation; the workout is deleted; program position does not change.

---

## UC-21 View exercise records

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | STAT-01 |
| Rules | BR-PR-01..08 |
| Trigger | Lifter opens an exercise's "Records" tab |

**Main flow**
1. The app shows max weight, e1RM and best session volume with the date and workout of each, and a table of rep
   PRs for 1 to 12 reps.
2. The lifter taps a record to open the workout where it was set.

**Alternate flows**
- 1a. The exercise has no counted sets or its tracking type has no PRs (BR-PR-02): the app explains why no records
  exist.

---

## UC-22 Synchronize changes

| | |
|---|---|
| Primary actor | Sync service |
| Requirements | SYNC-01..04 |
| Rules | BR-SYNC-01..08 |
| Preconditions | Signed in with a valid session |
| Trigger | Any of: app comes to the foreground, connectivity returns, a workout is finished, 15 minutes pass while the app is open, the user taps "Sync now" (BR-SYNC-08) |

**Main flow**
1. The app sends its pending changes to the server in a batch, each with its record ID and base version.
2. The server applies the batch in one transaction, resolving conflicts by BR-SYNC-03/04, and returns new versions.
3. The app requests server changes made since its last successful sync and applies them locally.
4. Sync status becomes "synced".

**Alternate flows**
- 2a. Conflict on a program: the server keeps its version, creates "<name> (conflict copy)" from the device
  version and returns both; the app shows a notice.
- 2b. Conflict on a workout or body entry: the later-arriving version wins; the losing one is written to the
  sync log.
- 1a. A batch was already applied (retry after a lost response): the server recognizes the record IDs and
  versions and does not apply them twice (BR-SYNC-01).

**Exceptions**
- 1b. No connection: status stays "pending"; retry on the next trigger.
- 2c. Server error or timeout: nothing from the batch is applied; status "failed"; automatic retries with
  increasing delays (30 s, 1 min, 2 min ... up to 15 min).
- 2d. Session expired: syncing stops; the app asks the lifter to sign in again; local use continues (ACC-06).

---

## UC-23 Recover in-progress workout

| | |
|---|---|
| Primary actor | Lifter |
| Requirements | LOG-09, LOG-15 |
| Rules | NFR-01, BR-LOG-12 |
| Preconditions | A workout was in progress when the app was closed, killed or the device restarted |
| Trigger | Lifter opens the app |

**Main flow**
1. The app detects the in-progress workout and opens it in the state of the last saved change.
2. Elapsed time continues from the original start time.

**Alternate flows**
- 1a. The workout has been in progress longer than the auto-finish period (default 12 hours): it has already been
  finished automatically, or discarded if it had no done sets (BR-LOG-12). The app shows a notice and the workout
  summary instead of the workout screen.
- 1b. Auto-finish is turned off: the workout opens as in the main flow, however long ago it started.
