# Forma: Business rules catalog

This catalog is the authoritative list of Forma's business rules. It supersedes §5 of the
[requirements analysis](../01-requirements/requirements.md), whose rules are carried over here unchanged unless
marked **(refined)**, and extends them with rules found while writing the use cases, marked **(new)**.

Each rule lists the requirements and use cases it applies to. Every rule must be covered by at least one
automated test (NFR-13).

## Accounts (ACC)

- **BR-ACC-01 (new)** — Credentials: the email must be a syntactically valid address, at most 254 characters, and
  is compared case-insensitively. The password must be 8 to 128 characters and must not appear in a list of
  commonly used or breached passwords. No other composition rules (following NIST SP 800-63B).
  *Applies to:* ACC-01, ACC-04 · UC-01, UC-03
- **BR-ACC-02 (new)** — Defaults at registration: weight unit is lb if the device region is US, LR or MM, otherwise
  kg; length unit is in for those regions, otherwise cm. Language is Spanish if the device language is Spanish,
  otherwise English. *Applies to:* ACC-02 · UC-01
- **BR-ACC-03 (new)** — Sessions: a short-lived access credential (15 minutes) and a refresh credential valid
  for 30 days, renewed on every successful refresh. A session that is not refreshed for 30 days expires. An expired
  session only stops syncing; local use continues (ACC-06). *Applies to:* ACC-03, ACC-06 · UC-02, UC-04, UC-22
- **BR-ACC-04 (new)** — After 10 failed sign-in attempts for one account within 15 minutes, sign-in for that
  account is blocked for 15 minutes. *Applies to:* ACC-03, NFR-05 · UC-02
- **BR-ACC-05 (new)** — Password reset never reveals whether an email is registered. Reset links are single-use and
  expire after 1 hour. A successful reset revokes all sessions. *Applies to:* ACC-04 · UC-03
- **BR-ACC-06 (new)** — Signing out deletes all of the user's local data. It is blocked while a workout is in
  progress and warns when unsynced changes exist. *Applies to:* ACC-07 · UC-04
- **BR-ACC-07 (new)** — Email verification: after registering, the user must confirm their email address through
  a link before the account can be used. Verification links expire after 24 hours and can be re-sent (at most once
  per minute). Changing the email address requires verifying the new one. *Applies to:* ACC-01, ACC-11 · UC-01, UC-02

## Exercises (EX)

- **BR-EX-01** — An exercise's tracking type and unilateral flag cannot be changed once it has been used in a
  workout. *Applies to:* EXER-04 · UC-07
- **BR-EX-02** — Archiving a custom exercise hides it from the library and pickers. History, programs and PRs that
  use it still show it. Archived exercises can be restored. *(refined: restore)* *Applies to:* EXER-04 · UC-06, UC-07
- **BR-EX-03** — Renaming or editing an exercise's details updates it everywhere, including history. No snapshots.
  *Applies to:* EXER-04, EXER-07 · UC-07
- **BR-EX-04** — During a workout, an exercise shows the user's personal exercise note followed by the program note
  of its planned exercise, if any. Either can be empty. *Applies to:* EXER-05, PROG-04 · UC-08, UC-12
- **BR-EX-05 (new)** — A custom exercise name is 1 to 80 characters and unique (case-insensitive) among the user's
  active custom exercises. It may match a built-in exercise's name. If two offline devices create the same name,
  the one that reaches the server later is renamed "Name (2)". *Applies to:* EXER-04 · UC-07

## Programs (PROG)

- **BR-PROG-01** — Changes made during a workout never change the program. The workout stays linked to its
  program workout and counts in the program's history. *Applies to:* LOG-06 · UC-15
- **BR-PROG-02** — Only one program can be active. Activating another deactivates the current one, and its position
  is kept if it is reactivated. *Applies to:* PROG-09 · UC-11
- **BR-PROG-03** — The next workout is the program workout after the last finished or skipped one, in sequence
  order (week by week, then program workout order). It does not depend on calendar dates.
  *Applies to:* PROG-09 · UC-11, UC-12, UC-17
- **BR-PROG-04** — Skipping records a "skipped" history entry for that program workout and advances to the next one.
  Deleting a skipped entry does not move the position back. *(refined)* *Applies to:* PROG-10 · UC-19
- **BR-PROG-05** — Finishing a program workout other than the next one moves the position to right after that
  program workout. *(refined wording)* *Applies to:* LOG-01 · UC-12, UC-17
- **BR-PROG-06** — A fixed-length program is complete after its last program workout is finished or skipped; it
  stays active, showing "Program complete", until the user activates another program or restarts it. A repeating
  program goes back to week 1. *(refined)* *Applies to:* PROG-02 · UC-17, UC-19
- **BR-PROG-07** — Rest time: the planned exercise's override if set; otherwise the program default when it is on;
  otherwise no automatic timer. Exercises added during a workout use the program default (programmed workouts) or
  no automatic timer (empty workouts). *(refined)* *Applies to:* PROG-07, TIMER-01 · UC-14, UC-16
- **BR-PROG-08 (new)** — Deleting a program removes it from the program list and stops it being active. Workouts
  already done keep all their data and still show the program and program workout names.
  *Applies to:* PROG-05 · UC-10
- **BR-PROG-09 (new)** — If the next program workout is deleted, the next workout becomes the one that followed it
  (or the program completes, BR-PROG-06). *Applies to:* PROG-05 · UC-10
- **BR-PROG-10 (new)** — When activating, the user chooses the starting program workout; the default is the first
  one of week 1. *Applies to:* PROG-09 · UC-11

## Logging (LOG)

- **BR-LOG-01** — A user can have at most one in-progress workout. *Applies to:* LOG-01, LOG-02 · UC-12, UC-13
- **BR-LOG-02** — Starting from a program workout copies its planned exercises, sets, targets, rest times and notes
  into the workout. Later program edits never change a started or finished workout. *Applies to:* LOG-03 · UC-12
- **BR-LOG-03** — Each workout exercise keeps a link to the planned exercise it came from; the link is empty for
  exercises added during the workout. *Applies to:* LOG-03, LOG-06 · UC-12, UC-15
- **BR-LOG-04** — Finishing asks for confirmation. If no set is done, the app offers to discard instead.
  *Applies to:* LOG-10 · UC-17
- **BR-LOG-05** — Discarding permanently deletes the in-progress workout, after confirmation, with no undo. The
  program position does not change. *Applies to:* LOG-10 · UC-18
- **BR-LOG-06** — Unilateral auto-fill: when both side fields of a set are empty and the user enters one, the other
  gets the same value. The user can overwrite it. *Applies to:* LOG-05 · UC-14
- **BR-LOG-07** — Value rules (stored units): reps are whole numbers 1 to 999 for a done set; weight is −500 to
  1000 kg, stored to the gram, and must lie on the 0.25 kg grid or the 0.5 lb grid (so a value entered in lb
  shows back exactly as entered), negative only for bodyweight + reps (assisted);
  duration is 1 s to 24 h; distance is 1 m to 1000 km; RPE is 1 to 10 in steps of 0.5. Values required by the
  tracking type must be present to mark a set done. *(refined: ranges and steps)* *Applies to:* LOG-04 · UC-14
- **BR-LOG-08 (new)** — When a workout is finished, sets that are not done are removed. Exercises left with no sets
  are removed too. *Applies to:* LOG-10 · UC-17
- **BR-LOG-09 (new)** — "Previous performance" for an exercise shows the done sets of that exercise from the most
  recent finished workout that contains it, matched by set position. *Applies to:* LOG-07 · UC-12
- **BR-LOG-10 (new)** — An empty workout is named "Workout" followed by the local date; the user can rename it.
  A programmed workout is named after its program workout. *Applies to:* LOG-02 · UC-13
- **BR-LOG-11 (new)** — Workout times are stored in UTC together with the device's time-zone offset at the time,
  and shown in the time zone where the workout happened. *Applies to:* LOG-11
- **BR-LOG-12 (new)** — Auto-finish: a workout in progress for longer than the auto-finish period (default 12 hours,
  changeable in settings, or turned off) is finished automatically, as in BR-LOG-08 and BR-PROG-05. Its finish time
  is the time of its last change, not the moment it was auto-finished. If it has no done sets, it is discarded
  instead (BR-LOG-04). The user is told the next time they open the app. *Applies to:* LOG-15 · UC-23

## Rest timer (TIMER)

- **BR-TIMER-01** — Only one rest timer runs at a time; starting a new one replaces it. *Applies to:* TIMER-01,
  TIMER-02 · UC-16
- **BR-TIMER-02** — A paused timer doesn't count down. *Applies to:* TIMER-03 · UC-16
- **BR-TIMER-03** — The end-of-rest alert is guaranteed when notification permission is granted and the app hasn't
  been force-stopped. The app asks for permission on first use and explains battery-optimization and Do Not
  Disturb limits. *Applies to:* TIMER-04 · UC-16
- **BR-TIMER-04 (new)** — Finishing or discarding the workout stops the timer and removes its notification.
  *Applies to:* TIMER-01 · UC-17, UC-18

## Personal records (PR)

- **BR-PR-01** — Only done working sets and drop sets count. Warm-up sets never count.
- **BR-PR-02** — PRs exist only for weight + reps exercises, and bodyweight + reps exercises logged with added
  weight above 0 (the added weight is used).
- **BR-PR-03** — Max weight is the highest weight in a counted set.
- **BR-PR-04** — A rep PR is the highest weight for each rep count from 1 to 12.
- **BR-PR-05** — e1RM = weight × (1 + reps / 30) (Epley), from counted sets of 2 to 10 reps; a 1-rep set uses the
  weight itself. *(refined wording)*
- **BR-PR-06** — Session volume is the sum of weight × reps over counted sets of that exercise in one workout.
- **BR-PR-07** — Unilateral: volume uses left + right reps; rep PRs and e1RM use the lower of the two.
- **BR-PR-08** — PRs are derived from current history; editing or deleting a workout can change them.
- **BR-PR-09 (new)** — A set is marked as a PR during a workout when it beats the best value from all *other*
  finished workouts and earlier sets of the current one. Ties are not PRs.

*Applies to:* STAT-01, STAT-02 · UC-14, UC-17, UC-20, UC-21

## Public programs (PUB), R3

- **BR-PUB-01** — Default ranking: likes received in the last 90 days, then copies.
- **BR-PUB-02** — A user can like a program once; liking one's own program is not allowed.
- **BR-PUB-03** — A public program shows the author's display name only, never their training data.
- **BR-PUB-04** — Programs using custom exercises can be published; those exercises are copied to whoever copies
  the program (BR-OWN-02).

## Ownership and data lifecycle (OWN)

- **BR-OWN-01** — Every program, workout, custom exercise, personal note and body entry belongs to exactly one user.
- **BR-OWN-02** — Sharing creates an independent copy owned by the recipient (trainer programs, copied public
  programs, and the custom exercises they use). Changes to or deletion of the original, or the sender's account,
  never affect copies.
- **BR-OWN-03** — Built-in exercises belong to the system and are never deleted while referenced; they can only be
  archived.
- **BR-OWN-04** — Unit preferences are display settings. Stored values are always kg, cm, seconds and metres.
- **BR-OWN-05** — Account deletion (R3): requires a connection and the password; immediate; revokes all sessions;
  deletes all the user's server data and wipes local data; backup copies expire within 30 days; unsynced changes
  are lost after a warning. Copies held by others remain. Public programs stay published with the author shown as
  "Deleted user", and keep their likes.
- **BR-OWN-06** — Export (R3): requires a connection; one complete JSON file with relations preserved, plus a CSV
  of all workout sets; no media.
- **BR-OWN-07** — Admins cannot view an individual user's training data.

## Limits (LIM)

- **BR-LIM-01 (new)** — Size limits for programs, workouts, notes and names (e.g. maximum weeks per program, sets
  per exercise) will be set before the public release, based on performance testing. Until then, no limits apply.
  *Applies to:* PROG-01, LOG-06 · UC-09, UC-10, UC-15

## Synchronization (SYNC)

- **BR-SYNC-01** — Every record has an ID generated on the device where it is created; uploading the same record
  twice never creates a duplicate.
- **BR-SYNC-02** — Every synchronized unit has a server-assigned version. A change is accepted only if it was based
  on the current version. Device clocks are never used to decide conflicts.
- **BR-SYNC-03** — Conflicting changes:
  - Programs: the server keeps its version; the device's out-of-date version is saved as a new program named
    "<name> (conflict copy)".
  - All other sync units (workouts, body entries, custom exercises, personal notes, preferences, training state,
    skipped entries): the version that reaches the server last wins; the losing version is kept in a server-side
    sync log for recovery (not shown in the app in R1).
- **BR-SYNC-04** — Edit vs delete: the edit wins and the record is restored.
- **BR-SYNC-05** — Deletions are kept as deletion markers until every device of the user has synced them, and at
  least 90 days. *(refined)*
- **BR-SYNC-06** — Changes are sent in batches; a batch is applied entirely or not at all; failed batches are
  retried with increasing delays (30 s doubling up to 15 min). *(refined)*
- **BR-SYNC-07** — Workouts are created only on Android, so a workout can only conflict when the same finished
  workout is edited in two places.
- **BR-SYNC-08 (new)** — Sync runs when the app comes to the foreground, when connectivity returns, after a workout
  is finished, every 15 minutes while the app is open, and on demand.
- **BR-SYNC-09 (new)** — Unit of versioning: a program together with its weeks, program workouts, planned exercises
  and planned sets is one unit; so is a workout with its exercises and sets. Each custom exercise, personal note,
  preference set, skipped entry and body entry is its own unit, and the user's training state (active program and
  the position in each program) is one unit, separate from the programs so that finishing a workout never
  conflicts with editing the program. An in-progress workout is not uploaded until it is finished.

*Applies to:* SYNC-01..04 · UC-22
