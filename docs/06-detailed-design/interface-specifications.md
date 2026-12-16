# Forma: Interface specifications

Contracts of the interfaces between components: server module to module, client to server, and inside the device.
Each interface lists its operations with **preconditions** (what the caller guarantees), **postconditions** (what
the callee guarantees on success) and **errors**. Signatures are in [server-design.md](server-design.md),
[mobile-design.md](mobile-design.md), [shared-domain.md](shared-domain.md) and the
[OpenAPI contract](openapi/forma-api.yaml).

General rules for every interface below:
- User identity is always an explicit `UserId` parameter obtained from the access token; no interface accepts a
  user ID from request data (NFR-06).
- Quantities are canonical (grams internally, kg on the wire, seconds, metres; BR-OWN-04).
- Unless stated otherwise, operations are synchronous and run in the caller's transaction.

---

## 1. Server: module-to-module interfaces

### 1.1 Overview

| Interface | Kind | Provider | Consumers | Release |
|---|---|---|---|---|
| `AuthLinkIssuer` | Published API | identity | notification | R1 |
| `UserProfileQuery` | Published API | identity | account, notification | R1 |
| `SessionStatusQuery` | Published API | identity | platform security filter | R1 |
| `PreferencesQuery` | Published API | account | notification, programs | R1 |
| `BuiltInExerciseLookup` | Published API | catalog | exercises | R1 |
| `ExerciseReferenceApi` | Published API | exercises | programs, training, records | R1 |
| `ExerciseUsagePort` | SPI (defined by exercises) | training | exercises | R1 |
| `SyncUnitHandler<S>` | SPI (defined by sync) | account, exercises, programs, training (body in R2) | sync | R1 |
| `UnitWriteApi` | Published API | sync | exercises, programs, training, account controllers | R3 |
| `WorkoutHistoryQuery` | Published API | training | records | R3 |
| `UserDataEraser` | SPI (defined by account) | every data-owning module | account | R3 |
| Domain events | Events | identity | notification, platform | R1 |

### 1.2 Published APIs

**`AuthLinkIssuer`** (identity)

| Operation | Pre | Post | Errors |
|---|---|---|---|
| `IssuedLink issueVerificationLink(UserId)` | User exists and is `UNVERIFIED` | A new `EMAIL_VERIFICATION` token (24 h) is stored as a hash; all earlier open ones are superseded (BR-ACC-07); the returned link contains the raw token and the user's email language | `NotFoundException`; `IllegalStateException` if already verified (listener drops the event) |
| `IssuedLink issueEmailChangeLink(UserId)` | `pendingEmail` is set | Token bound to `pendingEmail` (24 h); recipient is the new address | as above |
| `IssuedLink issuePasswordResetLink(UserId)` | User exists | `PASSWORD_RESET` token (1 h), earlier ones superseded | `NotFoundException` |

Runs in its own transaction (called from an after-commit listener). The raw token exists only in the return value.

**`UserProfileQuery`** (identity): `Optional<UserProfile> find(UserId)` returning email, pending email, verification
state, roles and registration language. Read-only, no side effects.

**`SessionStatusQuery`** (identity): `boolean isActive(SessionId)`. Post: true only if the session exists, is not
revoked and has not expired. Results are cached in memory; the cache entry is evicted on `SessionsRevoked`, so a
revoked session fails on its next request (security-architecture §3.2).

**`PreferencesQuery`** (account): `Optional<Language> languageOf(UserId)`. Empty before the device's first push of
the preferences unit; callers fall back to the registration language.

**`BuiltInExerciseLookup`** (catalog): `Map<ExerciseId, ExerciseTraits> traitsOf(Set<ExerciseId>)`. Post: contains
exactly the IDs that are built-in exercises, archived ones included (history keeps working, BR-EX-02). Never throws
for unknown IDs; they are absent.

**`ExerciseReferenceApi`** (exercises)

| Operation | Pre | Post | Errors |
|---|---|---|---|
| `Map<ExerciseId, ExerciseTraits> traitsOf(UserId, Set<ExerciseId>)` | IDs not null | Map contains every ID that is built-in or a custom exercise owned by the user (archived included), with tracking type and unilateral flag. IDs owned by another user are absent, indistinguishable from unknown IDs (INV-OWN-03, NFR-06) | none |

Consumers treat an absent ID as `unknown_exercise` and reject the referring unit.

**`ExerciseUsagePort`** (SPI implemented by training): `boolean isUsedInWorkout(UserId, ExerciseId)`. Post: true
if at least one of the user's stored (finished) workouts references the exercise. Must be called inside the push
transaction so that a workout pushed earlier in the same batch counts.

**`WorkoutHistoryQuery`** (training, R3): `Stream<CountedSetRow> countedSets(UserId, ExerciseId)`. Post: done
`working` and `drop` sets of the user's finished workouts for that exercise, ordered by workout finish time and set
order, with the fields needed by `RecordsCalculator`. Read-only transaction; the stream must be closed by the caller.

**`UnitWriteApi`** (sync, R3)

| Operation | Pre | Post | Errors |
|---|---|---|---|
| `ChangeResult write(UserId, ChangeRequest)` | `baseVersion` from `If-Match` (or null with `If-None-Match: *`) | Same semantics as one change of a push batch, in its own transaction: version assigned, sync log written when a version is replaced, conflict copy for programs | `ValidationException` → `422`; `ProgramConflictException` → `409` with `currentVersion` and `conflictCopyId`; `NotFoundException` |

### 1.3 Sync unit handler SPI

`SyncUnitHandler<S extends UnitSnapshot>` is called only by `sync` (`ChangeApplier`, `PullChangesService`), always
inside a transaction (propagation `MANDATORY`).

| Operation | Pre | Post | Errors |
|---|---|---|---|
| `type()`, `snapshotType()`, `policy()`, `pushRank()` | – | Constant per handler; exactly one handler per `UnitType` (checked at start-up) | – |
| `load(owner, id)` | Unit row in `sync_change` belongs to `owner` (checked by sync) | Current snapshot, or empty if deleted or never stored | – |
| `loadAll(owner, ids)` | as above | Snapshots for the live IDs, in one query per type | – |
| `validate(owner, snapshot, current)` | Snapshot passed schema validation | Returns all business-rule violations with JSON pointers relative to the snapshot; no side effects | Never throws for rule violations |
| `prepare(owner, snapshot, current)` | `validate` returned no violations | Returns the snapshot to store (identity by default; renamed custom exercise; normalized training state); no side effects | – |
| `save(owner, snapshot, version)` | Policy resolved to apply or restore; `version` freshly assigned | Root and members replaced to equal `snapshot`; members missing from it deleted; members matched by ID | Infrastructure exceptions only (roll back the batch) |
| `delete(owner, id, version)` | Policy resolved to delete | Unit's rows removed; the tombstone is kept by sync in `sync_change` | as above |
| `conflictCopy(owner, snapshot, changeId)` | `policy() = SERVER_KEEPS_WITH_COPY` | New snapshot with deterministic new IDs, localized name, `origin = conflict_copy`; not stored (sync calls `save` with a new version) | `UnsupportedOperationException` for other policies |
| `upgrade(json, schemaVersion, current)` | `schemaVersion` is the previous supported version | Snapshot in the current schema, with fields unknown to the old schema taken from `current` (sync-architecture §10.2) | `UnsupportedSchemaVersionException` → whole batch `400` |

### 1.4 Domain events

All events are immutable records carrying IDs only (no secrets, no personal data beyond IDs), published inside the
business transaction and delivered after commit through Spring Modulith's event publication registry
(at-least-once, retried until the listener completes). Listeners must be idempotent.

| Event | Publisher | Payload | Consumers | Effect |
|---|---|---|---|---|
| `UserRegistered` | identity | `userId`, `occurredAt` | notification | Verification email with a fresh link (UC-01) |
| `VerificationEmailRequested` | identity | `userId` | notification | Re-send (BR-ACC-07) |
| `PasswordResetRequested` | identity | `userId` | notification | Reset email (BR-ACC-05); not published for unknown emails |
| `EmailChangeRequested` | identity | `userId` | notification | Link to the new address and notice to the old (ACC-11) |
| `PasswordChanged` | identity | `userId` | notification | Security notice email |
| `SessionsRevoked` | identity | `userId`, `sessionIds` | platform security | Evict session cache (immediate revocation) |
| `UnitChanged` (R3) | sync | `userId`, `unitType`, `unitId`, `version`, `deleted` | records (cache invalidation), publishing | Keeps derived read models fresh; not used in R1 |

---

## 2. Client-to-server interface

The full contract is the OpenAPI document; [api-contract.md](api-contract.md) summarizes it. This section states the
behavioural contract that schemas cannot express.

### 2.1 Client obligations

- Send `Forma-App-Version` and `Forma-Platform` on every request; stop syncing on `426` (status `update_required`).
- Generate UUIDv7 IDs for new records and the deterministic UUIDv5 IDs of [shared-domain.md §8](shared-domain.md#8-deterministic-ids-br-sync-01)
  for singleton units (BR-SYNC-01).
- Persist the `batchId` on the outbox entries **before** the first send and reuse it for every retry of that batch.
- Never send an in-progress workout (BR-SYNC-09).
- Honour `Retry-After`; back off 30 s doubling to 15 min with jitter (BR-SYNC-06).
- Refresh the access token at most once concurrently; on `401 session_expired|session_revoked` stop syncing and
  keep all local data (ACC-06).
- Ignore unknown response properties and enum values.

### 2.2 Operation contracts

| Operation | Preconditions | Postconditions | Errors |
|---|---|---|---|
| `registerAccount` | Email not in use; password passes BR-ACC-01 | Unverified user created; verification email queued; ticket valid 24 h | `409 email_in_use`, `422 validation_failed`, `429` |
| `exchangeRegistrationTicket` | Ticket valid and unused; email verified | Session for the device; ticket consumed | `403 email_not_verified` (ticket kept), `410`, `404` |
| `verifyEmail` | Token valid, unused, not superseded | Account `ACTIVE` (or pending email becomes the email) | `410 link_expired`, `410 link_used` |
| `signIn` | Not locked; credentials correct; verified | New session bound to `deviceId`; throttle reset | `401 invalid_credentials`, `403 email_not_verified`, `429 sign_in_locked` |
| `refreshSession` | Refresh token unused (or reused within the 60 s grace with an unused successor) | Old token used; successor returned; session extended to 30 days | `401 session_expired`, `401 session_revoked` (reuse revokes the session) |
| `signOut` | Valid access token | Session revoked immediately | `401` |
| `requestPasswordReset` | – | Identical `202` for any email; reset email if the account exists | `429` |
| `confirmPasswordReset` | Token valid; new password passes BR-ACC-01 | Password changed; all sessions revoked | `410`, `422` |
| `getCatalogChanges` | `after ≥ 0` | Built-in exercises with `seq > after` in `seq` order, including archived; `ETag` | `304` when unchanged |
| `pushChanges` | Authenticated; `Idempotency-Key = batchId`; ≤ 100 changes and ≤ 1 MB; each `changeId` unique | Either every change has a result and all writes are committed, or nothing is committed (`5xx`). Results follow sync-architecture §5.2; a repeated batch returns the stored response | `400` schema, `404` unit of another user, `413`, `422 idempotency_key_reused`, `426`, `429`, `5xx` |
| `pullChanges` | Authenticated; `after` is the last committed cursor of this device | Units with `seq > after` in order, at most `limit`; tombstones as `deleted: true`; device cursor recorded; `resetRequired` when `after` is below the purge horizon; `epoch` always present | `400`, `426`, `429` |
| R3 `PUT` on a sync unit | `If-Match` with the version the client read (or `If-None-Match: *`) | Same rules as a push of that unit; new `ETag` | `409 program_conflict`, `422`, `428` |

---

## 3. Device-internal interfaces

### 3.1 Persistence

**`UnitOfWork.run(fn)`**
- Pre: not called inside another `run` (nested calls throw; services receive `tx` instead).
- Post: `fn` executed in one SQLite transaction; on return the transaction is committed and the events passed to
  `after.emit` are delivered in order; on throw nothing is committed and no event is delivered.
- Errors: rethrows `fn`'s error; `DatabaseLockedError` after a 5 s busy timeout.

**`OutboxWriter`**

| Operation | Pre | Post |
|---|---|---|
| `markChanged(tx, type, id)` | Called in the same `tx` as the data change; `type` is not an in-progress workout | Exactly one outbox row for the unit with `operation = upsert`, `localRev` incremented, new `changeId`; `baseVersion` unchanged if a row existed, else `sync_unit_meta.version` (or null) |
| `markDeleted(tx, type, id)` | Same `tx` as the deletion | If the unit was never pushed (no meta version), its outbox row is removed; else the row has `operation = delete`; a `local_tombstone` row exists |

**Aggregate repositories** (`loadAggregate`, `replaceAggregate`): `replaceAggregate` makes the stored rows equal to
the aggregate (members matched by ID, missing members deleted) without touching the outbox; callers decide whether
the change must be synchronized.

### 3.2 Feature services

| Operation | Pre | Post | Errors (returned as typed results, never thrown to screens) |
|---|---|---|---|
| `WorkoutService.startProgrammed(pwId)` | Program workout exists in the active program | One in-progress workout copied per BR-LOG-02; position unchanged | `WorkoutInProgress` (DLG-04) |
| `WorkoutService.startEmpty()` | – | In-progress workout named per BR-LOG-10 | `WorkoutInProgress` |
| `SetLoggingService.completeSet(setId)` | Set belongs to the in-progress workout | Set done with `doneAt`; `lastActivityAt` updated; `SetCompleted` emitted | `InvalidValues(violations)` (set stays not done) |
| `WorkoutService.finish(id)` | Workout in progress | Finished per BR-LOG-08; position advanced when programmed; outbox rows for `workout` and `training_state`; `WorkoutFinished` emitted | `NothingDone` (caller offers discard, BR-LOG-04) |
| `WorkoutService.discard(id)` | Workout in progress | Workout and children deleted; no outbox row; position unchanged; `WorkoutDiscarded` emitted | – |
| `AutoFinishService.checkOnOpen()` | Database migrated | At most one workout auto-finished (finish time = `lastActivityAt`) or discarded per BR-LOG-12; returns the outcome for routing and notices | – |
| `TrainingStateService.skip(pwId)` | Program workout belongs to the active program | Skipped entry stored; position advanced (BR-PROG-04); outbox rows | – |

### 3.3 Sync engine

| Interface | Contract |
|---|---|
| `SyncScheduler.requestSync(trigger)` | Never throws, never blocks the caller. At most one cycle runs; a request during a cycle causes exactly one more cycle afterwards. Connectivity, foreground and manual triggers reset backoff |
| `SyncEngine.runCycle(trigger)` | Pre: signed in, status not `update_required`. Post on success: every outbox entry present at the start was sent or is `blocked`; pull cursor at the server's head; catalog up to date; status `synced` or `pending` (edits during the cycle). On failure: no local data lost; entries keep their batch ID for an identical retry |
| `UnitAdapter.buildSnapshot(tx, id)` | Returns a snapshot that validates against the contract schema for the unit type, or null if the unit no longer exists locally |
| `UnitAdapter.applySnapshot(tx, s)` | Post: local rows equal the snapshot; outbox untouched; idempotent |
| `PushOutcomeApplier.apply(batch, response)` | One local transaction; for each result applies the table of mobile-design §7.4; never discards local edits made during the flight |
| `PullApplier.pullAll(cursor)` | One transaction per page; cursor advances only with its page; units with pending outbox rows are never overwritten |

### 3.4 Session

| Operation | Pre | Post | Errors |
|---|---|---|---|
| `getAccessToken()` | Signed in | A token valid for at least 60 s; at most one refresh in flight | `SignInRequired` when the session is expired or revoked |
| `signOut({ force })` | – | When allowed (BR-ACC-06): session revoked (best effort offline), database file and secure storage deleted, timer notifications cancelled | `WorkoutInProgress`, `UnsyncedChanges` (when `force` is false) |

### 3.5 Rest timer and native module

**`RestTimerService`**: one timer at a time (BR-TIMER-01). Post of `start(seconds, source)`: state `running` with
`endsAt = now + seconds` persisted; the previous alert cancelled; one OS alert scheduled at `endsAt` when
permission allows; ongoing notification shown. `pause` persists `remainingSeconds` and cancels the alert
(BR-TIMER-02). `stopForWorkout(id)` leaves no scheduled alert and no notification (BR-TIMER-04). All operations
are idempotent.

**`AlertScheduler`** (expo-notifications adapter): `scheduleAt(date, content) → alertId`; `cancel(alertId)` is a
no-op for unknown IDs; `permission()` returns `granted`, `denied` or `undetermined` plus `exactAlarms: boolean`.

**`forma-countdown` native module** (Kotlin, Expo Modules API):

| Function | Contract |
|---|---|
| `showRunning(endsAtEpochMs: number, title: string, body: string): Promise<void>` | Shows or updates one ongoing notification on channel `rest-timer` with a system chronometer counting down to `endsAtEpochMs`; tapping opens the workout route |
| `showPaused(remainingSeconds: number, title: string): Promise<void>` | Replaces it with a static paused notification |
| `dismiss(): Promise<void>` | Removes it; no-op if absent |
| `canScheduleExactAlarms(): boolean` | `AlarmManager.canScheduleExactAlarms()` on Android 12+, true below |

### 3.6 Device events

Events are delivered after commit, in emission order, synchronously to subscribers; a throwing subscriber is logged
and does not stop the others. Event types and subscribers are listed in
[mobile-design.md §11](mobile-design.md#11-device-event-bus).

### 3.7 Shared rule functions (`@forma/domain`)

All exported functions are **pure and total** over valid inputs: no I/O, no clock, no randomness (IDs and time are
parameters), no mutation of arguments. Validation functions return violations instead of throwing; other functions
throw `RangeError` only for inputs that violate their documented types (for example non-integer grams). Their
behaviour is specified by the test vectors ([shared-domain.md §9](shared-domain.md#9-cross-language-test-vectors)).
