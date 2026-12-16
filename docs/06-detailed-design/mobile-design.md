# Forma: Android app detailed design

This document refines the Android app's components
([architecture overview §3.4](../04-architecture/architecture-overview.md#34-level-3-android-app-components)) into
routes, feature folders, classes and interfaces. The app is an Expo (React Native, TypeScript strict) project in
`app/`. The on-device SQLite database is the source of truth for every screen; the network is used only by the
sync engine and the online-only account flows (ADR-0002).

Screen IDs (`SCR-xx`), dialogs (`DLG-xx`) and notices (`NTC-xx`) refer to the
[information architecture](../07-ui-ux/information-architecture.md). Table names other than the sync tables are
defined in the database design; this document refers to repositories.

---

## 1. Source layout

```
app/
  app.config.ts                 Expo config: App Links (verify, reset), notification channel, plugins
  modules/forma-countdown/      Local Expo module (Kotlin): ongoing chronometer notification, exact-alarm check
  src/
    app/                        Expo Router routes only: thin files that render a feature screen (§2)
    features/                   One folder per feature (§3)
      auth/  today/  programs/  workout/  history/  exercises/  records/  settings/  sync-status/
    core/
      db/                       Drizzle client, schema, migrations runner, UnitOfWork
      repositories/             Repository interfaces and Drizzle implementations (§5)
      sync/                     Sync engine (§7)
      session/                  SessionManager, token store, API client factory (§8)
      timer/                    RestTimerService, alert scheduler, countdown notifier (§9)
      events/                   Typed device event bus (§11)
      i18n/                     i18next setup, formatters (§12)
      boot/                     Boot sequence: migrations, session restore, auto-finish (§13)
      di/                       Composition root: AppServices (§4)
    ui/                         Design-system components (buttons, set row, keypad, sheets, dialogs, chips)
    test/                       Test utilities: in-memory SQLite, fake clock, fake API
```

Dependencies point inwards: `app/` → `features/` → `core/` and `@forma/domain`; `ui/` is used by `features/` only.
ESLint import rules forbid `core/` importing from `features/` and features importing each other except through a
feature's `index.ts` (for example `workout` uses `exercises`' picker launcher).

---

## 2. Route tree (Expo Router)

```
src/app/
  _layout.tsx                                   Root Stack; providers; <BootGate> (§13)
  index.tsx                                     Redirect: SCR-01 Welcome | SCR-40 Active workout | SCR-10 Today
  +native-intent.tsx                            Maps App Links (https://<domain>/verify?token=…) to routes
  (auth)/_layout.tsx                            Stack.Protected guard = signed out
  (auth)/welcome.tsx                            SCR-01
  (auth)/register.tsx                           SCR-02 (modal presentation)
  (auth)/verify-email.tsx                       SCR-03 (param token from the App Link)
  (auth)/sign-in.tsx                            SCR-04
  (auth)/forgot-password.tsx                    SCR-05
  first-sync.tsx                                SCR-06
  (app)/_layout.tsx                             Stack.Protected guard = signed in
  (app)/(tabs)/_layout.tsx                      Tabs + WorkoutInProgressBar above the tab bar
  (app)/(tabs)/today/_layout.tsx                Stack
  (app)/(tabs)/today/index.tsx                  SCR-10 (sheets SCR-11, SCR-12; DLG-01, DLG-04; NTC-03, 04, 07)
  (app)/(tabs)/programs/_layout.tsx             Stack
  (app)/(tabs)/programs/index.tsx               SCR-20 (sheet SCR-21; NTC-01)
  (app)/(tabs)/programs/[programId]/index.tsx   SCR-23 (sheet SCR-11; DLG-09)
  (app)/(tabs)/programs/[programId]/planned/[plannedExerciseId].tsx    SCR-24
  (app)/(tabs)/history/_layout.tsx              Stack
  (app)/(tabs)/history/index.tsx                SCR-50
  (app)/(tabs)/history/[workoutId].tsx          SCR-51 (DLG-09, DLG-11)
  (app)/(tabs)/exercises/_layout.tsx            Stack
  (app)/(tabs)/exercises/index.tsx              SCR-30 browse mode
  (app)/(tabs)/exercises/[exerciseId].tsx       SCR-31
  (app)/(tabs)/exercises/archived.tsx           SCR-33 (DLG-10)
  (app)/(tabs)/profile/_layout.tsx              Stack
  (app)/(tabs)/profile/index.tsx                SCR-60 (sheets SCR-61, 62, 63; DLG-05, DLG-06)
  (app)/(tabs)/profile/change-email.tsx         SCR-64
  (app)/(tabs)/profile/about.tsx                SCR-65
  (app)/workout/_layout.tsx                     Stack, full screen, tab bar hidden
  (app)/workout/index.tsx                       SCR-40 (SCR-41, 42, 44, 45, 66; DLG-02, 03, 07, 08)
  (app)/workout/summary/[workoutId].tsx         SCR-43 (NTC-02)
  (app)/exercise-picker.tsx                     SCR-30 picker mode, full-screen modal (params: mode, returnTo)
  (app)/custom-exercise/[exerciseId].tsx        SCR-32 full-screen modal ("new" creates)
  (app)/program-guide.tsx                       SCR-22 full-screen modal
```

- Bottom sheets (SCR-11, 12, 21, 41, 42, 44, 45, 61–63, 66) and dialogs (DLG-xx) are components owned by the screen
  that opens them, not routes: they never hold the only copy of user input and must not appear in the back stack.
- Route files contain no logic: `export default function Route() { return <TodayScreen />; }` plus typed params.
- The exercise picker returns its selection through a feature-level `PickerResultChannel` (a one-shot promise keyed
  by request ID), so the calling screen (program editor or workout) keeps its state.
- Deep links: the verification link opens SCR-03, which posts the token and then exchanges the registration ticket
  (UC-01). A verification link opened while signed in (email change, ACC-11) is consumed and a snackbar is shown on
  SCR-60. Password reset links open the server's reset page (R1) or the web app (R3), not the app.

```mermaid
flowchart TD
  root["_layout: BootGate"] --> idx["index: redirect"]
  idx --> auth["(auth) group: SCR-01..05"]
  idx --> fs["first-sync: SCR-06"]
  idx --> appg["(app) group"]
  appg --> tabs["(tabs): Today, Programs, History, Exercises, Profile"]
  appg --> wk["workout: SCR-40, summary SCR-43"]
  appg --> modals["modals: exercise-picker, custom-exercise, program-guide"]
  tabs --> t10["today: SCR-10"]
  tabs --> p20["programs: SCR-20, SCR-23, SCR-24"]
  tabs --> h50["history: SCR-50, SCR-51"]
  tabs --> e30["exercises: SCR-30, SCR-31, SCR-33"]
  tabs --> s60["profile: SCR-60, SCR-64, SCR-65"]
```

---

## 3. Feature folders

Every feature has the same internal structure:

```
features/<feature>/
  screens/        Screen components (one per SCR), composed from ui/ and feature components
  components/     Feature-specific components (SetRow, NextWorkoutCard, ...)
  hooks/          View-model hooks: live queries + store selectors + service calls (useActiveWorkout, ...)
  services/       Use-case classes (feature services); one public method per user action
  store.ts        Zustand store for ephemeral UI state, if any
  index.ts        Public exports for other features
```

| Feature | Screens | Services | Use cases |
|---|---|---|---|
| `auth` | SCR-01..06 | `RegistrationService`, `SignInService`, `PasswordResetService` (call the API through `SessionManager`) | UC-01, 02, 03 |
| `today` | SCR-10, 11, 12 | uses `TrainingStateService`, `WorkoutService` | UC-11, 12, 13, 19 |
| `programs` | SCR-20..24 | `ProgramService`, `TrainingStateService` | UC-09, 10, 11 |
| `workout` | SCR-40..45, 66 | `WorkoutService`, `SetLoggingService`, `AutoFinishService`, `PrTracker` | UC-12..18, 23 |
| `history` | SCR-50, 51 | `HistoryService` | UC-19 (alt), UC-20 |
| `exercises` | SCR-30..33 | `ExerciseService`, `ExerciseNoteService` | UC-06, 07, 08 |
| `records` | Records tab of SCR-31, summary section of SCR-43 | `RecordsService` | UC-21 |
| `settings` | SCR-60..65 | `PreferencesService`, `AccountService` (sign-out, email change) | UC-04, 05 |
| `sync-status` | Sync chip, sync card, banners | reads `syncStatusStore`; calls `SyncScheduler.requestSync('manual')` | UC-22 |

```mermaid
flowchart LR
  subgraph UI["features: screens and hooks"]
    scr["Screens"]
    hooks["View-model hooks"]
  end
  subgraph APP["features: services"]
    svc["Feature services"]
  end
  subgraph CORE["core"]
    repo["Repositories"]
    uow["UnitOfWork"]
    ob["OutboxWriter"]
    bus["DeviceEventBus"]
    timer["RestTimerService"]
    sched["SyncScheduler"]
  end
  dom["@forma/domain"]
  db[("SQLite")]

  scr --> hooks
  hooks -->|"live queries"| repo
  hooks -->|"commands"| svc
  svc --> dom
  svc --> uow
  svc --> repo
  svc --> ob
  svc --> timer
  svc --> bus
  bus --> sched
  repo --> db
  ob --> db
  uow --> db
```

---

## 4. Composition root

Services are plain TypeScript classes with constructor injection; no DI framework. `createAppServices()` builds the
graph once at boot and exposes it through a React context (`useServices()`); the sync engine, timer and event bus
are singletons living outside React so they keep working while screens mount and unmount.

```ts
export interface AppServices {
  db: FormaDatabase;
  uow: UnitOfWork;
  repos: Repositories;
  outbox: OutboxWriter;
  events: DeviceEventBus;
  clock: Clock;
  ids: IdGenerator;                 // UUIDv7
  session: SessionManager;
  api: FormaApiClient;              // openapi-fetch client from @forma/api-client
  sync: { scheduler: SyncScheduler; engine: SyncEngine };
  timer: RestTimerService;
  workout: WorkoutService;
  setLogging: SetLoggingService;
  autoFinish: AutoFinishService;
  prTracker: PrTracker;
  programs: ProgramService;
  trainingState: TrainingStateService;
  exercises: ExerciseService;
  notes: ExerciseNoteService;
  history: HistoryService;
  records: RecordsService;
  preferences: PreferencesService;
  account: AccountService;
}

export interface Clock { now(): Date; utcOffsetMinutes(at?: Date): number }
export interface IdGenerator { uuidv7(): string }
```

Tests build the same graph with an in-memory SQLite database, a fake clock, a fake API (MSW handlers generated from
the OpenAPI examples) and fake notification adapters.

---

## 5. State and data access

### 5.1 Kinds of state

| State | Where | Read by |
|---|---|---|
| Domain data (programs, workouts, exercises, preferences, training state) | SQLite through repositories | `useLiveQuery` hooks; screens re-render after any committed write |
| Sync bookkeeping (`outbox`, `sync_unit_meta`, `local_tombstone`, `sync_state`) | SQLite | Sync engine; sync status selectors |
| Rest timer state (end time, paused remaining, source set) | SQLite (survives restarts) + `restTimerStore` (tick) | Rest timer bar, notification |
| Ephemeral UI (focused field, open sheet, keypad target) | Zustand stores per feature | Screens |
| Sync status (status, next retry, blocked count) | `syncStatusStore` (Zustand), derived from `sync_state` and the outbox | Today chip, Profile card, banners |
| Session (signed-in user, session state) | `sessionStore` (Zustand) + secure storage | Route guards, banners (NTC-04) |
| Online-only calls (sign-in, registration, email change) | TanStack Query mutations | Auth and settings screens |

There is never a second in-memory copy of domain data: a service writes to SQLite and the live queries update the
screen (NFR-02: the write is a single local transaction, well under 100 ms).

### 5.2 Unit of work and repositories

```ts
export type Tx = DrizzleTransaction;                     // expo-sqlite synchronous transaction handle

export interface UnitOfWork {
  /** Runs fn in one SQLite transaction; rolls back on throw (NFR-01). Events are emitted after commit. */
  run<T>(fn: (tx: Tx, after: AfterCommit) => T): Promise<T>;
}
export interface AfterCommit { emit(event: DeviceEvent): void }

export interface Repositories {
  exercises: ExerciseRepository;
  notes: ExerciseNoteRepository;
  programs: ProgramRepository;
  trainingState: TrainingStateRepository;
  workouts: WorkoutRepository;
  skipped: SkippedEntryRepository;
  preferences: PreferencesRepository;
  history: HistoryReadRepository;
  records: RecordsReadRepository;
  restTimer: RestTimerRepository;
  sync: SyncMetaRepository;                              // outbox, sync_unit_meta, local_tombstone, sync_state
}

export interface WorkoutRepository {
  findInProgress(tx?: Tx): InProgressWorkout | null;
  watchInProgress(): LiveQuery<InProgressWorkoutView | null>;
  insertWorkout(tx: Tx, workout: NewWorkout): void;                  // root + exercises + sets
  updateSet(tx: Tx, setId: string, patch: Partial<WorkoutSetRow>): void;
  insertSet(tx: Tx, row: WorkoutSetRow): void;
  deleteSet(tx: Tx, setId: string): void;
  insertExercise(tx: Tx, row: WorkoutExerciseRow, sets: WorkoutSetRow[]): void;
  reorderExercises(tx: Tx, workoutId: string, orderedIds: string[]): void;
  touch(tx: Tx, workoutId: string, at: Date): void;                  // lastActivityAt (BR-LOG-12)
  finish(tx: Tx, workoutId: string, finishedAt: Date, autoFinished: boolean,
         removedSetIds: string[], removedExerciseIds: string[]): void;
  deleteWorkout(tx: Tx, workoutId: string): void;                    // discard or history delete
  loadAggregate(tx: Tx, workoutId: string): WorkoutAggregate | null; // for snapshots and history edit
  replaceAggregate(tx: Tx, aggregate: WorkoutAggregate): void;       // pull apply and history save
}

export interface ProgramRepository {
  watchList(): LiveQuery<ProgramListItem[]>;
  watchProgram(programId: string): LiveQuery<ProgramAggregate | null>;
  loadAggregate(tx: Tx, programId: string): ProgramAggregate | null;
  replaceAggregate(tx: Tx, aggregate: ProgramAggregate): void;       // diff by member ID, delete missing
  deleteProgram(tx: Tx, programId: string): void;
}

export interface RecordsReadRepository {
  /** Counted-set candidates (done, working/drop) of finished workouts for one exercise, oldest first. */
  countedSetHistory(exerciseId: string, excludingWorkoutId?: string): Promise<HistoryWorkoutSets[]>;
}
```

Repositories are the only code that imports Drizzle. Each aggregate repository can load and replace a whole sync
unit (`loadAggregate`, `replaceAggregate`), which the sync engine's unit adapters use (§7.3).

### 5.3 Outbox writer

```ts
export interface OutboxWriter {
  /** Upsert the unit's outbox row (coalescing): keep baseVersion if a row exists, bump localRev, new changeId. */
  markChanged(tx: Tx, unitType: UnitType, unitId: string): void;
  /** Delete: write local_tombstone; drop the row if the unit was never pushed, else operation = 'delete'. */
  markDeleted(tx: Tx, unitType: UnitType, unitId: string): void;
}
```

Feature services call the outbox writer in the same transaction as the data change, for every sync unit except the
in-progress workout (BR-SYNC-09). `WorkoutService` and `SetLoggingService` therefore never call it until finish.

---

## 6. Feature services (key classes)

```mermaid
classDiagram
  direction TB
  class WorkoutService {
    +startProgrammed(programWorkoutId) Promise~StartResult~
    +startEmpty() Promise~StartResult~
    +finish(workoutId) Promise~FinishResult~
    +discard(workoutId) Promise~void~
    +addExercises(workoutId, exerciseIds) Promise~void~
    +replaceExercise(workoutExerciseId, exerciseId) Promise~void~
    +removeExercise(workoutExerciseId) Promise~void~
  }
  class SetLoggingService {
    +editValue(setId, field, value) Promise~void~
    +completeSet(setId) Promise~CompleteResult~
    +uncompleteSet(setId) Promise~void~
    +addSet(workoutExerciseId) Promise~void~
    +setOptions(setId, options) Promise~void~
  }
  class AutoFinishService {
    +checkOnOpen() Promise~AutoFinishOutcome~
  }
  class PrTracker {
    +badgesFor(workoutId, exerciseId) Promise~Map~
    +invalidate(exerciseId) void
  }
  class TrainingStateService {
    +activate(programId, startProgramWorkoutId) Promise~void~
    +skip(programWorkoutId) Promise~void~
    +restart(programId) Promise~void~
    +advanceAfterFinish(tx, workout) void
    +reconcileAfterProgramEdit(tx, programId) void
  }
  class ProgramService {
    +create(settings) Promise~string~
    +edit(programId, mutation) Promise~void~
    +delete(programId) Promise~void~
  }
  class RestTimerService {
    +start(seconds, source) Promise~void~
    +stopForWorkout(workoutId) Promise~void~
  }
  class OutboxWriter {
    <<interface>>
  }
  class DeviceEventBus {
    +emit(DeviceEvent) void
    +on(type, handler) Unsubscribe
  }
  WorkoutService --> TrainingStateService
  WorkoutService --> RestTimerService
  WorkoutService --> OutboxWriter
  WorkoutService --> DeviceEventBus
  SetLoggingService --> PrTracker
  SetLoggingService --> RestTimerService
  AutoFinishService --> WorkoutService
  ProgramService --> TrainingStateService
  ProgramService --> OutboxWriter
  TrainingStateService --> OutboxWriter
```

Behaviour of the main commands (each is one `uow.run` transaction; rule functions come from `@forma/domain`):

| Command | Steps | Rules |
|---|---|---|
| `startProgrammed` | Refuse with `WorkoutInProgress` if one exists (screen shows DLG-04); load the program unit; build a `NewWorkout` with `workoutFromProgramWorkout` (exercise traits and previous performance looked up first); insert it. No outbox row. Position unchanged | BR-LOG-01, 02, 03, 09, 10, BR-PROG-07 |
| `startEmpty` | As above with `emptyWorkoutName`; `defaultRestSeconds = null` | BR-LOG-10, BR-PROG-07 |
| `editValue` | Validate partially; apply BR-LOG-06 for side fields; update; `touch` | BR-LOG-06, 07 |
| `completeSet` | `validateForDone`; on violations return them (field highlighted, AC 3a); else set `done`, `doneAt`, `touch`; after commit: PR badges recomputed, rest timer started with the exercise's `restSeconds` (null → no timer), `SetCompleted` emitted | BR-LOG-07, BR-PR-09, BR-PROG-07, BR-TIMER-01 |
| `finish` | `finishPlan` (refuse if no done set: caller offers discard); remove undone sets and empty exercises; `finishedAt = now`; if from a program, `TrainingStateService.advanceAfterFinish`; outbox rows for `workout` and `training_state`; after commit: timer stopped, `WorkoutFinished` emitted (triggers sync) | BR-LOG-04, 08, BR-PROG-03, 05, 06, BR-TIMER-04, BR-SYNC-08 |
| `discard` | Delete the workout and its children; no outbox, no tombstone; position unchanged; timer stopped | BR-LOG-05, BR-TIMER-04 |
| `skip` | Insert skipped entry (name snapshots), `advanceAfter`; outbox rows for `skipped_entry`, `training_state` | BR-PROG-04 |
| `ProgramService.edit` | Apply the mutation to the aggregate (add week, reorder, edit planned set …); `reconcileAfterProgramEdit` re-resolves positions; outbox `program` (and `training_state` when a position changed) | BR-PROG-09, INV-PROG-01 |
| `ProgramService.delete` | Delete program; clear active program if it was active; outbox delete `program` + upsert `training_state` | BR-PROG-08 |
| History edit save | Replace the finished workout aggregate; outbox `workout`; `PrTracker.invalidate` for affected exercises | BR-PR-08, LOG-13 |

---

## 7. Sync engine

Implements [sync-architecture §3 and §8](../04-architecture/sync-architecture.md#3-device-design).

### 7.1 Components

```mermaid
flowchart TB
  subgraph triggers["Triggers (BR-SYNC-08)"]
    appstate["AppState: foreground"]
    netinfo["NetInfo: connectivity back"]
    finished["Event: WorkoutFinished"]
    interval["15-minute foreground timer"]
    manual["Sync now"]
  end
  sched["SyncScheduler<br/>single flight, run-again flag,<br/>backoff and Retry-After"]
  engine["SyncEngine<br/>runCycle"]
  builder["BatchBuilder<br/>push rank, 100 units, 1 MB"]
  adapters["UnitAdapterRegistry<br/>one adapter per unit type"]
  pusher["PushClient"]
  outcome["PushOutcomeApplier"]
  puller["PullApplier"]
  catalog["CatalogSyncer"]
  recovery["RecoveryCoordinator<br/>epoch change, resetRequired"]
  notices["ConflictNoticeHandler"]
  status["syncStatusStore"]
  session["SessionManager"]
  db[("SQLite")]
  api["Forma API"]

  triggers --> sched --> engine
  engine --> session
  engine --> builder --> adapters
  engine --> pusher --> api
  engine --> outcome --> adapters
  outcome --> notices
  engine --> puller --> adapters
  puller --> recovery
  engine --> catalog --> api
  puller --> api
  adapters --> db
  outcome --> db
  engine --> status
```

### 7.2 Classes and interfaces

```mermaid
classDiagram
  direction TB
  class SyncScheduler {
    -boolean running
    -boolean runAgain
    -Date nextRetryAt
    +start() void
    +stop() void
    +requestSync(SyncTrigger) void
  }
  class SyncEngine {
    +runCycle(SyncTrigger) Promise~CycleResult~
  }
  class BatchBuilder {
    +nextBatch(tx) PreparedBatch
  }
  class UnitAdapter~S~ {
    <<interface>>
    +unitType UnitType
    +pushRank number
    +buildSnapshot(tx, unitId) S
    +applySnapshot(tx, snapshot) void
    +applyDeletion(tx, unitId) void
  }
  class PushOutcomeApplier {
    +apply(PreparedBatch, PushResponse) Promise~ApplySummary~
  }
  class PullApplier {
    +pullAll(cursor) Promise~PullSummary~
  }
  class ConflictNoticeHandler {
    +onConflictCopy(programId, copyId) void
    +onRejected(unitType, unitId, reason) void
  }
  class RecoveryCoordinator {
    +onEpochChanged(newEpoch) Promise~void~
    +onResetRequired() Promise~void~
  }
  class CatalogSyncer {
    +syncCatalog() Promise~void~
  }
  class BackoffPolicy {
    +delayFor(attempt, retryAfterSeconds) number
  }
  SyncScheduler --> SyncEngine
  SyncScheduler --> BackoffPolicy
  SyncEngine --> BatchBuilder
  SyncEngine --> PushOutcomeApplier
  SyncEngine --> PullApplier
  SyncEngine --> CatalogSyncer
  BatchBuilder --> UnitAdapter
  PushOutcomeApplier --> UnitAdapter
  PushOutcomeApplier --> ConflictNoticeHandler
  PullApplier --> UnitAdapter
  PullApplier --> RecoveryCoordinator
```

```ts
export type UnitType = 'preferences' | 'custom_exercise' | 'exercise_note' | 'program' | 'training_state'
                     | 'workout' | 'skipped_entry' | 'body_entry';
export type SyncTrigger = 'foreground' | 'connectivity' | 'workout_finished' | 'interval' | 'manual' | 'sign_in';

export interface OutboxEntry {
  unitType: UnitType;
  unitId: string;
  operation: 'upsert' | 'delete';
  baseVersion: number | null;          // null = never pushed
  localRev: number;
  changeId: string;
  batchId: string | null;              // persisted before the first send (idempotent retry)
  sentLocalRev: number | null;         // localRev included in the in-flight batch
  status: 'pending' | 'in_flight' | 'blocked';
  attemptCount: number;
  lastError: string | null;            // rejection code or transport error
  recovery: boolean;                   // re-push after a server restore (sync-architecture §9.2)
}

export interface UnitAdapter<S> {
  readonly unitType: UnitType;
  readonly pushRank: number;
  buildSnapshot(tx: Tx, unitId: string): S | null;     // null: unit vanished locally -> send delete
  applySnapshot(tx: Tx, snapshot: S): void;            // replace root and members (pull, outcomes)
  applyDeletion(tx: Tx, unitId: string): void;
}

export interface PreparedBatch {
  batchId: string;
  entries: OutboxEntry[];
  request: SyncPushRequest;                            // generated type from @forma/api-client
}

export interface SyncStatusState {
  status: 'synced' | 'pending' | 'syncing' | 'failed' | 'sign_in_required' | 'update_required';
  pendingCount: number;
  blockedCount: number;
  lastSyncedAt: string | null;
  nextRetryAt: string | null;
  consecutiveFailures: number;
}
```

### 7.3 Unit adapters

| Adapter | Snapshot built from | Apply |
|---|---|---|
| `PreferencesAdapter` | Preferences row | Replace row; switch i18n language and units immediately |
| `CustomExerciseAdapter` | Exercise row with `kind = custom` | Replace row (server may have renamed it, BR-EX-05) |
| `ExerciseNoteAdapter` | Note row | Replace or delete |
| `ProgramAdapter` | Program + weeks + program workouts + planned exercises + planned sets | `ProgramRepository.replaceAggregate`; then `TrainingStateService.reconcileAfterProgramEdit` |
| `TrainingStateAdapter` | Active program + positions | Replace |
| `WorkoutAdapter` | Finished workout + exercises + sets | `WorkoutRepository.replaceAggregate`; `PrTracker.invalidate` for its exercises |
| `SkippedEntryAdapter` | Skipped entry row | Insert or delete |

Snapshots are built at push time from the current rows (sync-architecture §3.2). Weights are converted from grams to
kg decimals (`kgFromGrams`) and back with `gramsFromKg` at this boundary only.

### 7.4 Applying push outcomes

For each result, in one local transaction per batch:

| Outcome | Local effect | Outbox row |
|---|---|---|
| `applied`, `applied_replaced_server`, `restored`, `duplicate` | `sync_unit_meta.version = version`; if the result carries a snapshot (server normalized or renamed it), apply it unless the unit was edited during flight | Delete when `localRev == sentLocalRev`; otherwise back to `pending` with `baseVersion = version` |
| `kept_server_created_copy` | Apply the server snapshot to the program, insert the copy (`origin = conflict_copy`), meta for both; `ConflictNoticeHandler.onConflictCopy` (NTC-01) | Delete. If the program was edited during flight, the local version is kept instead and the row stays `pending` with the old base, so the next push stores those edits as another conflict copy (nothing is lost) |
| `delete_superseded` | Re-insert the unit from the returned snapshot, remove its `local_tombstone` | Delete |
| `already_deleted` | Mark meta deleted | Delete |
| `rejected` | Keep local data; store the reason; `ConflictNoticeHandler.onRejected` | `status = blocked` until the user edits the unit or accepts the server version |

The conflict-copy badge on SCR-20 is derived from `origin = conflict_copy`, so it survives restarts without a
separate notice table; the snackbar is a one-time `ConflictCopyCreated` event.

### 7.5 Pull and catalog

`PullApplier` loops `GET /sync/pull?after=cursor` until `hasMore = false`; each page is applied in one transaction
with the rules of sync-architecture §7.1 (skip echoes where `sync_unit_meta.version` equals the change's version,
skip units with an outbox row). A changed `epoch` or `resetRequired` hands control to `RecoveryCoordinator`
(sync-architecture §9). `CatalogSyncer` then calls `GET /catalog/exercises/changes?after=catalogCursor` with
`If-None-Match`; a `304` ends the step.

### 7.6 Scheduling and errors

`SyncScheduler.requestSync(trigger)` starts a cycle unless one is running (then it sets `runAgain`). Failures map
to statuses as in sync-architecture §8.3: network errors and `5xx`/`429` schedule a retry with
`BackoffPolicy` (30 s doubling to 15 min, ±20 % jitter, at least `Retry-After`); connectivity, foreground and manual
triggers reset the backoff; `401 session_expired|session_revoked` sets `sign_in_required` and stops the scheduler
until sign-in; `426` sets `update_required`. After 3 consecutive failures the `sync-status` feature shows NTC-05.

---

## 8. Session manager and API client

```ts
export interface SessionManager {
  state(): SessionState;                                     // signed_out | active | expired
  register(input: RegisterInput): Promise<RegistrationPending>;      // stores the ticket in secure storage
  exchangeTicket(): Promise<void>;                           // after verification (SCR-03)
  signIn(email: string, password: string): Promise<void>;
  getAccessToken(): Promise<string>;                         // refreshes when < 60 s left; single-flight
  handleUnauthorized(problemCode: string): Promise<'retry' | 'sign_in_required'>;
  signOut(options: { force: boolean }): Promise<SignOutResult>;      // BR-ACC-06 checks, revoke, wipe
}
export type SignOutResult = 'signed_out' | 'workout_in_progress' | 'unsynced_changes';
```

- The refresh token and registration ticket live in `expo-secure-store`; the access token only in memory.
- `getAccessToken` keeps one in-flight refresh promise, so the sync engine and screens never refresh twice with the
  same token (which the server would treat as reuse outside the grace window).
- The API client (`@forma/api-client`, openapi-fetch) gets three middlewares: `Forma-App-Version` and
  `Forma-Platform` headers; bearer token from `getAccessToken`; on `401 token_expired` one refresh and retry.
- Sign-out (UC-04): `workout_in_progress` if a workout is in progress (DLG-06); `unsynced_changes` if the outbox is
  not empty and `force` is false (DLG-05); otherwise `DELETE /auth/sessions/current` (best effort when offline),
  cancel timer notifications, close and delete the database file, clear secure storage, reset stores, route to
  SCR-01.
- Signing in as a different user than the one whose data is on the device requires the same wipe first
  (sync-architecture §8.5).

---

## 9. Rest timer

```mermaid
classDiagram
  direction LR
  class RestTimerService {
    +start(seconds, source) Promise~void~
    +pause() Promise~void~
    +resume() Promise~void~
    +adjust(deltaSeconds) Promise~void~
    +skip() Promise~void~
    +stopForWorkout(workoutId) Promise~void~
    +restore() Promise~void~
  }
  class RestTimerRepository {
    <<interface>>
    +load() RestTimerState
    +save(RestTimerState) void
  }
  class AlertScheduler {
    <<interface>>
    +scheduleAt(Date, AlertContent) Promise~string~
    +cancel(string) Promise~void~
    +permission() Promise~AlertPermission~
  }
  class CountdownNotifier {
    <<interface>>
    +showRunning(Date endsAt, String title) Promise~void~
    +showPaused(int remainingSeconds, String title) Promise~void~
    +dismiss() Promise~void~
  }
  class restTimerStore {
    <<Zustand>>
    +state RestTimerState
    +remainingSeconds number
  }
  RestTimerService --> RestTimerRepository
  RestTimerService --> AlertScheduler
  RestTimerService --> CountdownNotifier
  RestTimerService --> restTimerStore
```

```ts
export interface RestTimerState {
  status: 'idle' | 'running' | 'paused';
  workoutId: string | null;
  sourceSetId: string | null;
  durationSeconds: number;
  endsAt: string | null;               // running: absolute end time (UTC)
  remainingSeconds: number | null;     // paused (BR-TIMER-02)
  alertId: string | null;              // scheduled OS notification
}
```

- The timer is defined by its **absolute end time**, never by a JavaScript interval, so it is correct after the app
  is backgrounded, killed or the phone sleeps. The on-screen tick derives `remaining = endsAt − now` every 250 ms
  while the timer bar is visible.
- `start` replaces any running timer (BR-TIMER-01): cancel the old alert, save the new state, schedule the
  end-of-rest alert with expo-notifications at `endsAt` (exact alarm when the local module reports permission;
  otherwise inexact scheduling and SCR-66/NTC-06 explain the limit, BR-TIMER-03), and show the ongoing chronometer
  notification through the `forma-countdown` module.
- `pause` stores `remainingSeconds`, cancels the alert and switches the notification to a static "Paused 1:24";
  `resume` computes a new `endsAt`. `adjust(±15)` reschedules. `skip` and `stopForWorkout` cancel both
  notifications (BR-TIMER-04).
- `restore` runs at boot: a running timer whose `endsAt` has passed becomes idle (its alert has already fired).
- The notification channel `rest-timer` uses the alarm sound category and vibration so the OS applies the user's
  sound settings and Do Not Disturb rules.

---

## 10. PR calculation on the device

`PrTracker` keeps PR badges cheap enough to recompute after every set change (NFR-02):

1. When an exercise appears in the active workout, `baselineFor(exerciseId)` loads the counted-set history of other
   finished workouts through `RecordsReadRepository` and reduces it with `bestsOf` (`@forma/domain`). The result is
   cached in memory per exercise.
2. On every change to the current workout's sets, the workout screen's view model calls
   `setBadges(currentSets, traits, baseline)`, a pure function over at most a few dozen sets.
3. The cache is invalidated by `WorkoutFinished`, history edits and deletes, and pulled `workout` units for that
   exercise (BR-PR-08).

The summary (SCR-43) uses the same baseline plus `sessionVolumeHit`; the Records tab of SCR-31 calls
`exerciseRecords` over the full history of one exercise. Records are never stored or synced (INV-PR-01); a local
projection table can be added later behind `RecordsReadRepository` if profiling shows a need.

---

## 11. Device event bus

A small typed emitter (`mitt`) decouples services that react to each other. Events are emitted **after commit** by
`UnitOfWork`, never inside a transaction.

```ts
export type DeviceEvent =
  | { type: 'WorkoutStarted'; workoutId: string }
  | { type: 'SetCompleted'; workoutId: string; setId: string; exerciseId: string; restSeconds: number | null }
  | { type: 'WorkoutFinished'; workoutId: string; auto: boolean }
  | { type: 'WorkoutDiscarded'; workoutId: string; auto: boolean }
  | { type: 'HistoryChanged'; workoutIds: string[]; exerciseIds: string[] }
  | { type: 'ConflictCopyCreated'; programId: string; copyId: string; programName: string }
  | { type: 'UnitRejected'; unitType: UnitType; unitId: string; code: string }
  | { type: 'SyncCycleCompleted'; result: CycleResult }
  | { type: 'SessionExpired' }
  | { type: 'PreferencesChanged'; language: Language; weightUnit: WeightUnit };
```

| Subscriber | Events | Reaction |
|---|---|---|
| `SyncScheduler` | `WorkoutFinished` | `requestSync('workout_finished')` (BR-SYNC-08) |
| `RestTimerService` | `WorkoutFinished`, `WorkoutDiscarded` | `stopForWorkout` (BR-TIMER-04) |
| `PrTracker` | `WorkoutFinished`, `HistoryChanged` | invalidate baselines |
| `sync-status` feature | `ConflictCopyCreated`, `UnitRejected`, `SessionExpired`, `SyncCycleCompleted` | snackbars and banners NTC-01, 04, 05 |
| i18n | `PreferencesChanged` | `i18next.changeLanguage` without restart (AC-ACC-05-2) |

---

## 12. Localization

- Resources live in `packages/i18n/locales/{en,es}/<namespace>.json` with namespaces `common`, `auth`, `today`,
  `programs`, `workout`, `history`, `exercises`, `profile`, `sync`, `errors`. CI fails on missing keys and on
  hard-coded strings in JSX (NFR-08).
- Before sign-in, the language is the device language (BR-ACC-02); afterwards it is the `preferences` unit.
- API problem codes are translated through `errors:<code>` (and field codes through `errors:field.<code>`); an
  unknown code falls back to `errors:generic`.
- `useFormat()` returns formatters bound to the current locale and units: `weight(grams)` (via `displayWeight` and
  `Intl.NumberFormat`), `distance(m)`, `duration(s)`, `date(instant, utcOffsetMinutes)` (shown in the time zone where
  the workout happened, BR-LOG-11), `relativeDay`.
- Built-in exercise names and descriptions are localized texts from the catalog (`{ en, es? }`), falling back to
  English; muscles and equipment are enum values translated from the `exercises` namespace.

---

## 13. Boot sequence

`BootGate` (root layout) runs, in order, before any screen reads data:

1. Open the database; run Drizzle migrations with the pre-migration copy and rollback of
   sync-architecture §10.1. On failure show the "database could not be upgraded" screen.
2. Build `AppServices`; restore the session from secure storage (no network).
3. `RestTimerService.restore()`.
4. `AutoFinishService.checkOnOpen()` (BR-LOG-12, UC-23; see
   [sequence-diagrams.md §8](sequence-diagrams.md#8-auto-finish-on-app-open)). Also run on every return to the
   foreground.
5. Redirect: signed out → SCR-01; auto-finished → SCR-43 with NTC-02; auto-discarded → SCR-10 with NTC-03; workout
   in progress → SCR-40; otherwise SCR-10.
6. Start `SyncScheduler` (trigger `foreground`).

---

## 14. Later releases

| Release | App change | Design impact |
|---|---|---|
| R2 | Body entries and charts | `body` feature, `BodyEntryAdapter` (push rank 1), chart data from repositories; progress photos in app storage only |
| R3 | Public programs (Discover segment), export, delete account | New online-only services using TanStack Query; copies arrive as ordinary `program` units |
| R4 | Trainer section, Trainees tab for trainers | Programs received from a trainer arrive through sync (`origin = received_from_trainer`) |
| R6 | iOS build, Google and Apple sign-in | Same code; `AlertScheduler` and `CountdownNotifier` get iOS implementations (Live Activity for the countdown) |
