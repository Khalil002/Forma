# Forma: Detailed sequence diagrams

Class-level sequence diagrams for the key R1 scenarios. Participants are the classes of
[server-design.md](server-design.md) and [mobile-design.md](mobile-design.md); system-level versions of several of
these flows are in the [analysis sequence diagrams](../03-analysis/sequence-diagrams.md).

Conventions: solid arrows are calls or requests, dashed arrows are returns. `uow` is the device `UnitOfWork`; a box
labelled "tx" groups what runs inside one transaction.

| # | Scenario | Use cases and rules |
|---|---|---|
| 1 | Register and verify the email | UC-01 · BR-ACC-01, 02, 07 |
| 2 | Token refresh with rotation | UC-22 2d · BR-ACC-03 |
| 3 | Start a programmed workout | UC-12 · BR-LOG-01, 02, 03, 09, BR-PROG-07 |
| 4 | Complete a set, PR check, rest timer | UC-14, UC-16 · BR-LOG-07, BR-PR-09, BR-TIMER-01, 03 |
| 5 | Finish a workout, advance the position, write the outbox | UC-17 · BR-LOG-04, 08, BR-PROG-05, 06, BR-SYNC-08, 09 |
| 6 | Sync push batch on the server | UC-22 · BR-SYNC-01..06 |
| 7 | Sync pull | UC-22 · BR-SYNC-02, 05 |
| 8 | Auto-finish on app open | UC-23 · BR-LOG-12 |

---

## 1. Register and verify the email

### 1.1 Registration

```mermaid
sequenceDiagram
  autonumber
  participant Scr as RegisterScreen SCR-02
  participant SM as SessionManager
  participant SS as SecureStore
  participant AC as AuthController
  participant RS as RegistrationService
  participant PP as PasswordPolicy
  participant PH as PasswordHasher
  participant UR as UserRepository
  participant TR as OneTimeTokenRepository
  participant EP as DomainEventPublisher

  Scr->>Scr: validate email and password length (BR-ACC-01), defaults from device (BR-ACC-02)
  Scr->>SM: register(email, password, units, language)
  SM->>AC: POST /auth/registrations with Idempotency-Key and deviceId
  AC->>RS: register(RegisterCommand)
  rect rgb(235, 245, 255)
    Note over RS,EP: tx
    RS->>RS: EmailAddress.of(email)
    RS->>PP: check(password)
    PP-->>RS: Validation ok or password_too_common
    RS->>UR: existsByEmailOrPendingEmail(email)
    UR-->>RS: false
    RS->>PH: hash(password)
    PH-->>RS: Argon2id hash
    RS->>UR: save(User.register(..., UNVERIFIED))
    RS->>TR: save(registration ticket hash, 24 h)
    RS->>EP: publish(UserRegistered userId)
    Note over EP: stored in the event publication registry in the same tx
  end
  RS-->>AC: RegistrationResult(registrationId, ticket, expiresAt)
  AC-->>SM: 202 registrationId, registrationTicket
  SM->>SS: store registration ticket
  SM-->>Scr: RegistrationPending
  Scr->>Scr: navigate to SCR-03 Verify email
```

A duplicate email ends at step 9 with `409 email_in_use` (AC-ACC-01-3); a rejected password with
`422 validation_failed` and pointer `/password`.

### 1.2 Verification email, verification and first session

```mermaid
sequenceDiagram
  autonumber
  participant L as AuthEmailListener
  participant ALS as AuthLinkService
  participant TR as OneTimeTokenRepository
  participant EC as EmailComposer
  participant ES as EmailSender
  participant Scr as VerifyEmailScreen SCR-03
  participant SM as SessionManager
  participant AC as AuthController
  participant EVS as EmailVerificationService
  participant RS as RegistrationService
  participant SI as SessionIssuer

  Note over L: after commit, delivered by the event publication registry
  L->>ALS: issueVerificationLink(userId)
  ALS->>TR: supersede open EMAIL_VERIFICATION tokens, save new hash (24 h)
  ALS-->>L: IssuedLink(url with raw token, language)
  L->>EC: compose(VERIFY_EMAIL, recipient, link)
  L->>ES: send(message)
  Note over Scr: user opens the App Link, route verify-email with token
  Scr->>AC: POST /auth/email-verifications with token
  AC->>EVS: verify(rawToken)
  EVS->>TR: findByHashForUpdate(EMAIL_VERIFICATION, sha256)
  EVS->>EVS: token.consume(now), user.markEmailVerified(now)
  EVS-->>AC: ok
  AC-->>Scr: 204
  Scr->>SM: exchangeTicket()
  SM->>AC: POST /auth/registrations/{id}/session with ticket and deviceId
  AC->>RS: exchangeTicket(command)
  RS->>TR: consume REGISTRATION_TICKET
  RS->>SI: openSession(user, device)
  SI-->>RS: IssuedSession
  RS-->>AC: IssuedSession
  AC-->>SM: 201 access and refresh tokens
  SM->>SM: keep access token in memory, refresh token in secure storage, delete ticket
  SM-->>Scr: signed in
  Scr->>Scr: create local preferences unit (deterministic ID) and go to SCR-06 First sync
```

If the ticket is exchanged before the email is verified (for example the user taps "I've verified" too early), the
request of step 13 answers `403 email_not_verified` without consuming the ticket, and SCR-03 keeps polling (api-design §4.1). An expired or used link answers `410` and
SCR-03 offers "Send a new link" (`POST /auth/email-verifications/resend`).

---

## 2. Token refresh with rotation

```mermaid
sequenceDiagram
  autonumber
  participant MW as ApiClient auth middleware
  participant SM as SessionManager
  participant AC as AuthController
  participant SV as SessionService
  participant TH as TokenHasher
  participant RTR as RefreshTokenRepository
  participant ROT as RefreshTokenRotation
  participant DER as RefreshTokenDeriver
  participant ATI as AccessTokenIssuer
  participant SR as SessionRepository

  MW->>SM: getAccessToken()
  SM->>SM: less than 60 s left, start single-flight refresh
  SM->>AC: POST /auth/sessions/refresh with refreshToken
  AC->>SV: refresh(raw)
  rect rgb(235, 245, 255)
    Note over SV,SR: tx
    SV->>TH: sha256(raw)
    SV->>RTR: findByHashForUpdate(hash)
    RTR-->>SV: presented token, generation n
    SV->>RTR: findSuccessor(presented)
    SV->>SR: findById(sessionId)
    SV->>ROT: decide(presented, successor, session, now)
    alt Rotate: token unused, session active
      ROT-->>SV: Rotate
      SV->>DER: successorOf(raw, sessionId, n+1)
      SV->>RTR: presented.markUsed(now), save successor hash
      SV->>SR: session.extend(now) to now + 30 days
    else ReplayGrace: used less than 60 s ago, successor unused
      ROT-->>SV: ReplayGrace
      SV->>DER: successorOf(raw, sessionId, n+1)
      Note over SV: same successor value is returned again
    else ReuseDetected or session inactive
      ROT-->>SV: ReuseDetected
      SV->>SR: session.revoke(TOKEN_REUSE, now)
      SV-->>AC: AuthenticationFailedException session_revoked
    end
    SV->>ATI: issue(user, session, roles, now)
  end
  SV-->>AC: IssuedSession
  AC-->>SM: 200 accessToken, refreshToken
  SM->>SM: store new refresh token, resolve waiting callers
  SM-->>MW: access token
```

On `401 session_revoked` or `session_expired`, `SessionManager` sets `sign_in_required`, emits `SessionExpired`
(NTC-04) and keeps all local data (ACC-06). After the revoking transaction commits, `SessionService` evicts the
session from the `ActiveSessionFilter` cache, so the old access token stops working immediately.

---

## 3. Start a programmed workout

```mermaid
sequenceDiagram
  autonumber
  participant Scr as TodayScreen SCR-10
  participant WS as WorkoutService
  participant U as UnitOfWork
  participant WR as WorkoutRepository
  participant PR as ProgramRepository
  participant ER as ExerciseRepository
  participant HR as HistoryReadRepository
  participant D as forma domain
  participant Bus as DeviceEventBus

  Scr->>WS: startProgrammed(programWorkoutId)
  WS->>U: run(tx)
  rect rgb(235, 245, 255)
    Note over WS,D: tx
    WS->>WR: findInProgress(tx)
    alt a workout is in progress (BR-LOG-01)
      WR-->>WS: InProgressWorkout
      WS-->>Scr: WorkoutInProgress, screen shows DLG-04
    else none
      WR-->>WS: null
      WS->>PR: loadAggregate(tx, programId)
      PR-->>WS: ProgramAggregate
      WS->>ER: traitsOf(tx, exerciseIds)
      WS->>HR: lastPerformance(tx, exerciseIds)
      HR-->>WS: done sets of the most recent finished workout per exercise (BR-LOG-09)
      WS->>D: workoutFromProgramWorkout(source, previous, traits, ids, now, offset)
      Note over D: copies exercises, sets, targets, notes (BR-LOG-02), keeps plannedExerciseId (BR-LOG-03), rest per exercise (BR-PROG-07), pre-fills values
      D-->>WS: NewWorkout
      WS->>WR: insertWorkout(tx, newWorkout)
      Note over WS: no outbox row, the workout stays on the device (BR-SYNC-09)
    end
  end
  U->>Bus: emit WorkoutStarted after commit
  WS-->>Scr: started(workoutId)
  Scr->>Scr: router.push to workout SCR-40
```

"Discard it and start this one" in DLG-04 calls `WorkoutService.discard` and then repeats this sequence.

---

## 4. Complete a set, PR check, rest timer

```mermaid
sequenceDiagram
  autonumber
  participant Row as SetRow
  participant VM as useActiveWorkout
  participant SL as SetLoggingService
  participant D as forma domain
  participant U as UnitOfWork
  participant WR as WorkoutRepository
  participant Bus as DeviceEventBus
  participant RT as RestTimerService
  participant AS as AlertScheduler
  participant CN as CountdownNotifier
  participant PT as PrTracker

  Row->>SL: completeSet(setId)
  SL->>U: run(tx)
  rect rgb(235, 245, 255)
    Note over SL,WR: tx
    SL->>WR: load set, exercise traits, restSeconds
    SL->>D: validateForDone(values, traits)
    alt violations (BR-LOG-07)
      D-->>SL: violations
      SL-->>Row: invalid fields, set stays not done
    else valid
      SL->>WR: updateSet(done, doneAt = now)
      SL->>WR: touch(workoutId, now)
    end
  end
  U->>Bus: emit SetCompleted with restSeconds
  Bus->>RT: start(restSeconds, source set)
  RT->>RT: replace running timer (BR-TIMER-01), save state with endsAt
  RT->>AS: cancel(previous alert), scheduleAt(endsAt, rest over)
  RT->>CN: showRunning(endsAt, exercise name)
  Note over VM: live query emits the changed sets
  VM->>PT: baselineFor(exerciseId)
  PT-->>VM: cached Bests from other finished workouts
  VM->>D: setBadges(currentSets, traits, baseline)
  D-->>VM: map setId to RecordHit list (BR-PR-09, ties are not PRs)
  VM-->>Row: render done state, PR badge, haptic
```

If `restSeconds` is null (no applicable rest, BR-PROG-07) the timer is not started. When the alert permission is
missing, `RestTimerService` still runs the on-screen timer and the sheet shows NTC-06 (UC-16 3a).

---

## 5. Finish a workout, advance the position, write the outbox

```mermaid
sequenceDiagram
  autonumber
  participant Scr as WorkoutScreen SCR-40
  participant WS as WorkoutService
  participant D as forma domain
  participant U as UnitOfWork
  participant WR as WorkoutRepository
  participant TS as TrainingStateService
  participant TR as TrainingStateRepository
  participant PR as ProgramRepository
  participant OW as OutboxWriter
  participant Bus as DeviceEventBus

  Scr->>WS: finishPreview(workoutId)
  WS->>D: finishPlan(workout)
  D-->>WS: canFinish, removed set count
  WS-->>Scr: preview, screen shows DLG-02 or DLG-03 when no set is done (BR-LOG-04)
  Scr->>WS: finish(workoutId)
  WS->>U: run(tx)
  rect rgb(235, 245, 255)
    Note over WS,OW: tx
    WS->>WR: finish(tx, id, finishedAt = now, auto = false, removed sets and exercises)
    Note over WR: undone sets and empty exercises removed (BR-LOG-08)
    opt workout started from a program
      WS->>TS: advanceAfterFinish(tx, workout)
      TS->>TR: load(tx)
      TS->>PR: loadAggregate(tx, programId)
      TS->>D: sequenceOf(program), advanceAfter(position, sequence, lengthType, programWorkoutId)
      D-->>TS: new Position, or complete (BR-PROG-05, 06)
      TS->>TR: save(tx, state)
      TS->>OW: markChanged(tx, training_state, stateId)
    end
    WS->>OW: markChanged(tx, workout, workoutId)
  end
  U->>Bus: emit WorkoutFinished after commit
  Bus-->>WS: subscribers run
  Note over Bus: RestTimerService.stopForWorkout (BR-TIMER-04), SyncScheduler.requestSync workout_finished (BR-SYNC-08), PrTracker.invalidate
  WS-->>Scr: finished
  Scr->>Scr: router.replace to summary SCR-43
```

---

## 6. Sync push batch on the server

```mermaid
sequenceDiagram
  autonumber
  participant C as SyncController
  participant PB as PushBatchService
  participant BR as SyncBatchRepository
  participant US as UserSyncStateRepository
  participant CA as ChangeApplier
  participant CR as SyncChangeRepository
  participant HR as HandlerRegistry
  participant H as SyncUnitHandler
  participant POL as ConflictPolicy
  participant LOG as SyncLogRepository

  C->>PB: push(userId, PushBatchCommand)
  PB->>BR: find(userId, batchId)
  alt batch already stored
    BR-->>PB: StoredBatch
    PB-->>C: stored response, or idempotency_key_reused when the hash differs
  else new batch
    rect rgb(235, 245, 255)
      Note over PB,LOG: one transaction for the batch (BR-SYNC-06)
      PB->>US: lockForUpdate(userId)
      loop each change ordered by push rank
        PB->>CA: apply(userId, change, context)
        CA->>CR: findForUpdate(unitType, unitId)
        CR-->>CA: row or none
        Note over CA: row of another user aborts the batch with 404
        CA->>CA: same lastChangeId gives duplicate
        CA->>HR: handlerFor(unitType)
        CA->>H: load(userId, unitId)
        CA->>POL: resolve(current state, change)
        POL-->>CA: Resolution
        CA->>H: validate(userId, snapshot, current) for upserts
        alt violations
          CA->>LOG: append(REJECTED, snapshot, reason)
          Note over CA: outcome rejected, server unchanged
        else Apply, ApplyReplacingServer or Restore
          CA->>H: prepare(userId, snapshot, current)
          opt ApplyReplacingServer
            CA->>LOG: append(REPLACED, current server snapshot)
          end
          CA->>US: nextSeq()
          CA->>H: save(userId, prepared, version)
          CA->>CR: upsert(type, id, seq, deleted false, changeId)
        else KeepServerCreateCopy (program)
          CA->>H: conflictCopy(userId, snapshot, changeId)
          CA->>US: nextSeq()
          CA->>H: save(userId, copy, copyVersion)
          CA->>CR: upsert(copy row)
          CA->>LOG: append(COPIED, device snapshot)
        else Delete
          CA->>US: nextSeq()
          CA->>H: delete(userId, unitId, version)
          CA->>CR: upsert(type, id, seq, deleted true, changeId)
        end
        CA-->>PB: ChangeResult
      end
      PB->>US: save(last_seq)
      PB->>BR: save(userId, batchId, hash, response)
    end
    PB-->>C: PushBatchResult
  end
  C-->>C: 200 results per unit
```

`DeleteSuperseded` and `AlreadyDeleted` write nothing and return the server snapshot or nothing. Any non-domain
exception inside the transaction rolls back every change of the batch and answers `5xx`; the device retries the same
batch ID (UC-22 2c).

---

## 7. Sync pull

```mermaid
sequenceDiagram
  autonumber
  participant E as SyncEngine
  participant PA as PullApplier
  participant API as ApiClient
  participant C as SyncController
  participant PC as PullChangesService
  participant DR as DeviceRepository
  participant CR as SyncChangeRepository
  participant H as SyncUnitHandler
  participant U as UnitOfWork
  participant M as SyncMetaRepository
  participant AD as UnitAdapter

  E->>PA: pullAll(cursor)
  loop until hasMore is false
    PA->>API: GET /sync/pull?after=cursor&limit=500
    API->>C: request with bearer token
    C->>PC: pull(userId, deviceId of the session, after, limit)
    PC->>DR: recordAck(userId, deviceId, after)
    PC->>PC: after below purge horizon gives resetRequired
    PC->>CR: pageAfter(userId, after, limit)
    CR-->>PC: rows with type, id, seq, deleted
    PC->>H: loadAll(userId, ids of live rows), one call per unit type
    H-->>PC: snapshots
    PC-->>C: PullPage(epoch, changes, nextCursor, hasMore)
    C-->>API: 200
    API-->>PA: page
    alt epoch changed or resetRequired
      PA->>E: hand over to RecoveryCoordinator
    else normal page
      PA->>U: run(tx)
      rect rgb(235, 245, 255)
        Note over PA,AD: tx per page
        loop each change
          PA->>M: version(unit), hasOutboxRow(unit)
          alt same version (echo) or local change pending
            Note over PA: skip, the next push resolves on the server
          else deleted
            PA->>AD: applyDeletion(tx, unitId)
            PA->>M: setVersion(unit, version, deleted), write local_tombstone
          else changed
            PA->>AD: applySnapshot(tx, snapshot)
            PA->>M: setVersion(unit, version)
          end
        end
        PA->>M: setCursor(nextCursor)
      end
    end
  end
  PA-->>E: PullSummary
```

---

## 8. Auto-finish on app open

```mermaid
sequenceDiagram
  autonumber
  participant BG as BootGate
  participant AF as AutoFinishService
  participant WR as WorkoutRepository
  participant PRF as PreferencesRepository
  participant D as forma domain
  participant WS as WorkoutService
  participant U as UnitOfWork
  participant Bus as DeviceEventBus
  participant R as Router

  BG->>AF: checkOnOpen()
  AF->>WR: findInProgress()
  alt none
    WR-->>AF: null
    AF-->>BG: none
  else in progress
    WR-->>AF: startedAt, lastActivityAt, hasDoneSet
    AF->>PRF: autoFinishHours()
    AF->>D: autoFinishDecision(workout, hours, now)
    alt none (period not exceeded or auto-finish off)
      D-->>AF: none
      AF-->>BG: resume
      BG->>R: redirect to SCR-40
    else finish
      D-->>AF: finish at lastActivityAt
      AF->>U: run(tx)
      Note over AF,WS: same transaction body as a manual finish with finishedAt = lastActivityAt and autoFinished = true (BR-LOG-08, BR-PROG-05, outbox rows)
      AF->>WS: finishInTx(tx, workoutId, lastActivityAt, auto = true)
      U->>Bus: emit WorkoutFinished auto
      AF-->>BG: autoFinished(workoutId)
      BG->>R: redirect to summary SCR-43 with NTC-02
    else discard (no done set)
      D-->>AF: discard
      AF->>WS: discardInTx(tx, workoutId)
      U->>Bus: emit WorkoutDiscarded auto
      AF-->>BG: autoDiscarded
      BG->>R: redirect to SCR-10 with NTC-03
    end
  end
```

The same check runs when the app returns to the foreground. The decision is measured from `startedAt`; because the
finish time is always the last change, the moment of the check does not change the result (UC-23 1a). With
auto-finish off, the workout is always resumed (UC-23 1b).
