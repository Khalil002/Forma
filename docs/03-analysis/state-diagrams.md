# Forma: State diagrams

State diagrams describe the lifecycle of the domain objects whose behavior depends on their current state. Each
transition names its trigger and, where relevant, its guard in brackets and the rule it implements. Classes and
attributes are those of the [domain model](domain-model.md).

**Notation** (UML state machines in Mermaid `stateDiagram-v2`)
- `[*]` is the initial or final pseudo-state; rounded boxes are states; nested boxes are composite states.
- A label reads `trigger [guard] / effect`.
- A diamond is a choice point.

## 1. Workout lifecycle

```mermaid
stateDiagram-v2
  [*] --> InProgress : start programmed or empty workout (UC-12, UC-13)

  state InProgress {
    [*] --> Logging
    Logging --> Logging : any change / saved locally, lastActivityAt updated (LOG-09)
    Logging --> Logging : app killed or device rebooted / restored on open (UC-23)
  }

  InProgress --> Finished : Finish confirmed [at least one done set] (BR-LOG-04)
  InProgress --> Finished : auto-finish [period exceeded, done set exists] / finishedAt = lastActivityAt (BR-LOG-12)
  InProgress --> Discarded : Discard confirmed (BR-LOG-05)
  InProgress --> Discarded : auto-finish [period exceeded, no done set]

  state Finished {
    [*] --> PendingUpload
    PendingUpload --> Synced : push accepted
    Synced --> PendingUpload : edited in history (UC-20)
    Synced --> Synced : newer version pulled from server
  }

  Finished --> Deleted : deleted from history (UC-20)
  Deleted --> Finished : edit from another device arrives [tombstone kept] (BR-SYNC-04)
  Deleted --> [*] : tombstone purged (BR-SYNC-05)
  Discarded --> [*]

  note right of InProgress
    Exists only on the device where it started.
    Never uploaded (BR-SYNC-09).
  end note
  note right of Discarded
    Not persisted - the workout and its
    sets are removed at once. Nothing reaches
    the server, so no tombstone is needed.
  end note
```

On entering `Finished`: sets not done and exercises without sets are removed (BR-LOG-08), the program position
advances if the workout came from a program (BR-PROG-05), the rest timer stops (BR-TIMER-04) and a sync is triggered
(BR-SYNC-08).

## 2. Workout set

```mermaid
stateDiagram-v2
  state check <<choice>>
  [*] --> NotDone : copied from a planned set or added (pre-filled)
  NotDone --> NotDone : value entered / unilateral auto-fill (BR-LOG-06)
  NotDone --> check : tap done
  check --> Done : [required values present and in range] / doneAt set
  check --> NotDone : [value missing or out of range] / field highlighted (BR-LOG-07)

  state Done {
    [*] --> Evaluated
    Evaluated --> PRMarked : [counted set beats best value] (BR-PR-09)
    PRMarked --> Evaluated : [no longer beats best after an edit]
    Evaluated --> Evaluated : value edited / PRs recalculated
  }

  Done --> NotDone : untick / PRs recalculated
  NotDone --> [*] : workout finished / set removed (BR-LOG-08)
  NotDone --> [*] : removed by the lifter
  Done --> [*] : removed by the lifter
  Done --> Kept : workout finished
  Kept --> Kept : edited in history / records recalculated (BR-PR-08)
  Kept --> [*] : removed in history, or workout deleted

  note right of Done
    The PR mark is derived, never stored.
    Warm-up sets are never counted (BR-PR-01).
  end note
```

## 3. Program position (active program)

The position belongs to one program and is kept while the program is inactive (BR-PROG-02). It never depends on
dates (BR-PROG-03).

```mermaid
stateDiagram-v2
  [*] --> NeverActivated : program created

  NeverActivated --> Active : activate / start at chosen program workout, default the first (BR-PROG-10)

  state Active {
    [*] --> AtWorkout
    AtWorkout --> AtWorkout : workout finished or skipped [a later program workout exists] / move after it (BR-PROG-04, 05)
    AtWorkout --> AtWorkout : next program workout deleted / move to the one that followed it (BR-PROG-09)
    AtWorkout --> AtWorkout : last program workout finished or skipped [repeating] / back to week 1 (BR-PROG-06)
    AtWorkout --> Complete : last program workout finished or skipped [fixed length] (BR-PROG-06)
    AtWorkout --> Complete : next program workout deleted [it was the last, fixed length] (BR-PROG-09)
    Complete --> AtWorkout : restart / first program workout of week 1
  }

  Active --> Inactive : another program activated (BR-PROG-02)
  Inactive --> Active : reactivated / continue from kept position, or restart (UC-11)

  NeverActivated --> [*] : program deleted
  Active --> [*] : program deleted / no program active (BR-PROG-08)
  Inactive --> [*] : program deleted

  note right of Active
    Starting a workout does not move the position.
    Discarding a workout or deleting a history entry
    never moves it back (BR-LOG-05, BR-PROG-04).
  end note
```

### Program record (sync)

```mermaid
stateDiagram-v2
  [*] --> Existing : created on a device, copied, or created as conflict copy
  Existing --> Existing : edited / new server version
  Existing --> Existing : conflicting device edit / server keeps version, device version becomes a conflict copy (BR-SYNC-03)
  Existing --> Deleted : deleted (tombstone)
  Deleted --> Existing : edit based on an older version arrives / restored (BR-SYNC-04)
  Deleted --> [*] : tombstone purged (BR-SYNC-05)
```

## 4. Account

```mermaid
stateDiagram-v2
  [*] --> Unverified : register (UC-01)
  Unverified --> Unverified : re-send link [at most once per minute] (BR-ACC-07)
  Unverified --> Active : open verification link [within 24 h]
  Unverified --> [*] : not verified within 7 days / account removed

  state Active {
    [*] --> Normal
    Normal --> Locked : 10th failed sign-in within 15 min (BR-ACC-04)
    Locked --> Normal : 15 min elapsed
    Locked --> Normal : password reset (UC-03)
    Normal --> Normal : password reset / all sessions revoked (BR-ACC-05)
  }

  Active --> Deleted : delete account with password, online (R3, BR-OWN-05)
  Deleted --> [*] : backup copies expired (30 days)

  note right of Active
    Email change (ACC-11) keeps the account Active.
    The new address is held as pendingEmail until
    verified, and the old address keeps working.
  end note
  note right of Deleted
    All sessions revoked and all owned data
    deleted at once. Public programs stay,
    shown as by "Deleted user".
  end note
```

## 5. Sync status (device)

```mermaid
stateDiagram-v2
  [*] --> Synced : first download complete
  Synced --> Pending : local change saved
  Pending --> Syncing : trigger [online, session valid] (BR-SYNC-08)
  Synced --> Syncing : trigger [online, session valid] / pull only
  Pending --> Pending : trigger [offline]
  Syncing --> Synced : push and pull succeeded [nothing pending]
  Syncing --> Pending : push and pull succeeded [changes made meanwhile]
  Syncing --> Failed : server error, timeout or rejected batch
  Failed --> Syncing : back-off elapsed, 30 s doubling to 15 min (BR-SYNC-06)
  Failed --> Syncing : Sync now (SYNC-04)
  Syncing --> SignInRequired : session expired (BR-ACC-03)
  SignInRequired --> Syncing : user signs in again (ACC-06)

  note right of SignInRequired
    Local use continues.
    Shown to the user as failed with a sign-in prompt.
  end note
```

The user sees three values (SYNC-04): **synced** (`Synced`), **pending** (`Pending`, `Syncing`) and **failed**
(`Failed`, `SignInRequired`).

## 6. Rest timer

The timer is device-local state of the in-progress workout. It is saved locally (end time while running, remaining
time while paused) so that it survives the app being closed, and it is never synchronized.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Running : set done [rest time applies] (TIMER-01)
  Idle --> Running : manual start with chosen duration (TIMER-02)
  Running --> Running : new timer started / replaces current (BR-TIMER-01)
  Running --> Running : plus or minus 15 s (TIMER-03)
  Running --> Paused : pause
  Paused --> Running : resume (BR-TIMER-02)
  Paused --> Paused : plus or minus 15 s
  Paused --> Running : new timer started / replaces current
  Running --> Alerting : reaches zero / sound or vibration (TIMER-04, BR-TIMER-03)
  Alerting --> Idle : alert dismissed or ended
  Alerting --> Running : new timer started
  Running --> Idle : skip / no alert
  Paused --> Idle : skip
  Running --> Idle : workout finished or discarded / notification removed (BR-TIMER-04)
  Paused --> Idle : workout finished or discarded / notification removed
```

## 7. Custom exercise

```mermaid
stateDiagram-v2
  [*] --> ActiveExercise : create [name valid and unique] (BR-EX-05)

  state ActiveExercise {
    [*] --> Unused
    Unused --> Used : first logged in a workout
    Used --> Unused : last workout using it deleted
    Unused --> Unused : edit any field
    Used --> Used : edit name, muscles, equipment, description (BR-EX-03)
  }

  ActiveExercise --> Archived : archive / warn if used in a program (BR-EX-02)
  Archived --> ActiveExercise : restore [no active custom exercise with that name] (BR-EX-02, BR-EX-05)

  note right of ActiveExercise
    Tracking type and unilateral flag are
    locked while Used (BR-EX-01).
  end note
  note right of Archived
    Hidden from library and pickers.
    Still shown in programs, history and records.
    Never deleted while referenced (BR-OWN-03).
  end note
```

## 8. Public program (R3)

A public program is a snapshot of one of the author's programs, taken when it is published.

```mermaid
stateDiagram-v2
  [*] --> Published : author publishes a program (PROG-15)

  state Published {
    [*] --> Listed
    Listed --> Listed : liked, unliked or copied (PROG-16, PROG-11)
    Listed --> Listed : author republishes / snapshot replaced
    Listed --> UnderReview : reported (PROG-18)
    UnderReview --> Listed : admin dismisses reports
  }

  Published --> Unpublished : author unpublishes
  Unpublished --> Published : author publishes again
  Published --> Removed : admin removes (R4)
  Published --> Published : author deletes account / shown as by "Deleted user" (BR-OWN-05)
  Unpublished --> [*] : author deletes account
  Removed --> [*]

  note right of Published
    Copies already made are independent
    and never change (BR-OWN-02).
    Deleting the author's own program does
    not unpublish the snapshot.
  end note
```
