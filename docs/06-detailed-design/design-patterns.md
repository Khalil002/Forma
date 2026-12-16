# Forma: Design patterns

The patterns used in Forma's detailed design, where each one appears, and why it was chosen. Patterns are used
only where they remove a concrete problem; each entry names the problem.

| # | Pattern | Where | Problem it solves |
|---|---|---|---|
| 1 | Hexagonal architecture (ports and adapters) | Every server module; device feature services over repositories | Business rules testable without Spring, JPA, HTTP or SQLite (NFR-12) |
| 2 | Published API and service provider interface | Server module boundaries; `SyncUnitHandler` | Modules evolve independently; sync is extended without being changed |
| 3 | Repository | Server `port.out` repositories; device repositories over Drizzle | Aggregates are loaded and saved as wholes; persistence details stay out of rules |
| 4 | Unit of work | Server `@Transactional` use cases and push batch; device `UnitOfWork.run` | All-or-nothing changes (NFR-01, BR-SYNC-06) |
| 5 | Strategy | Conflict policies per sync unit; rest alert scheduling; backoff | Different rules per unit type without conditionals spread across the protocol |
| 6 | Transactional outbox | Device `outbox` table; server event publication registry | No lost sync changes or emails when the process dies after a commit |
| 7 | Command | Sync changes (`ChangeRequest`); device feature service commands; program editor mutations | Changes are data that can be queued, retried, logged and replayed |
| 8 | Observer / event bus | Device `DeviceEventBus`; server domain events | Decoupled reactions (PR refresh, timer stop, sync trigger, emails) |
| 9 | Factory | Workout from program workout; conflict copy; session issuing | Complex creation with copying rules kept in one tested place |
| 10 | Specification | Value rules, program validation, finished-workout rules | Composable, reusable validation that reports every violation with a pointer |
| 11 | State | Workout lifecycle; outbox entry; rest timer; refresh-token rotation | Operations allowed only in certain states, enforced by types |
| 12 | DTO mapping | Generated OpenAPI DTOs ↔ commands and domain; unit adapters on the device | The wire format can evolve without leaking into the domain |
| 13 | Supporting patterns | Value objects, registry, template method, idempotent receiver, optimistic concurrency, retry with backoff, single flight, backend for frontend | See §13 |

---

## 1. Hexagonal architecture (ports and adapters)

**Where.** Each server module has `domain` (plain Java), `application` (use cases, inbound and outbound ports) and
adapters (`api` for REST, `infrastructure` for JPA, SMTP, crypto, object storage)
([server-design.md §1](server-design.md#1-conventions)). On the device, feature services depend on repository
interfaces and on `@forma/domain`; Drizzle, expo-notifications and the HTTP client are adapters behind interfaces
([mobile-design.md §4–5](mobile-design.md#4-composition-root)).

**Why.** PR rules, program position, conflict policies and value rules are the core of the product and are
written twice (Java and TypeScript, ADR-0011). Keeping them free of frameworks makes them unit-testable in
milliseconds, lets the same test vectors drive both, and keeps the 80 % domain coverage target (NFR-12)
achievable. ArchUnit and Spring Modulith tests stop dependencies from leaking inwards.

```mermaid
flowchart LR
  rest["REST controller<br/>(generated interface)"] --> inport["Inbound port<br/>RegisterAccountUseCase"]
  inport --> svc["Application service<br/>RegistrationService"]
  svc --> dom["Domain<br/>User, PasswordPolicy"]
  svc --> outport["Outbound ports<br/>UserRepository, PasswordHasher"]
  outport --> jpa["JPA adapter"]
  outport --> argon["Argon2 adapter"]
```

---

## 2. Published API and service provider interface

**Where.** Each module exposes a small `<Module>Api` package (for example `ExerciseReferenceApi`,
`WorkoutHistoryQuery`, `AuthLinkIssuer`, `PreferencesQuery`); everything else is internal. The `sync` module
publishes the SPI `SyncUnitHandler<S>`, which data-owning modules implement; `exercises` publishes the SPI
`ExerciseUsagePort`, implemented by `training`.

**Why.** Modules must not read each other's tables or call internals (ADR-0001). An SPI inverts the dependency
where the natural call direction would create a cycle: `sync` calls handlers but depends on none of them, and
adding the R2 `body` unit is one new handler bean. `exercises` needs to know whether an exercise was used
(BR-EX-01) without depending on `training`, which already depends on `exercises`.

---

## 3. Repository

**Where.** Server: one repository per aggregate (`ProgramRepository`, `WorkoutRepository`, `UserRepository`, …) in
`port.out`, implemented with Spring Data JPA and MapStruct mapping between JPA entities and domain objects.
Device: `ProgramRepository`, `WorkoutRepository`, … over Drizzle, with `loadAggregate` and `replaceAggregate`
methods for sync units plus live queries for screens.

**Why.** A sync unit is loaded, validated and replaced as a whole (BR-SYNC-09); a repository per aggregate root is
the natural boundary. `replaceAggregate` diffs members by their stable IDs (INV-SYNC-01), so child rows are updated
in place rather than deleted and re-inserted, which keeps references from workouts to planned exercises valid.

---

## 4. Unit of work

**Where.** Server: every use case is one `@Transactional` method; a sync push is one transaction for the whole
batch, and handlers join it with propagation `MANDATORY`. Device: `UnitOfWork.run(fn)` wraps one SQLite
transaction and collects events to emit after commit.

**Why.** A user action on the device must change domain rows and the outbox together or not at all (NFR-01); a
finish changes the workout, the training state and two outbox rows at once. A push batch must be all or nothing
(BR-SYNC-06). Collecting events in the unit of work guarantees that subscribers (sync trigger, timer stop) never
react to a change that was rolled back.

---

## 5. Strategy

**Conflict policies.** `ConflictPolicy` has two implementations selected by each handler's `policy()`:
`ServerKeepsWithCopyPolicy` (program) and `LastArrivalWinsPolicy` (every other unit). Both extend
`BaseConflictPolicy`, which implements the shared edit-versus-delete matrix (BR-SYNC-04) as a template method and
leaves only the "newer server version, upsert" case abstract.

```mermaid
classDiagram
  class ConflictPolicy {
    <<interface>>
    +resolve(UnitState current, ChangeRequest change) Resolution
  }
  class BaseConflictPolicy {
    <<abstract>>
    +resolve(UnitState current, ChangeRequest change) Resolution
    #onConcurrentUpsert(Live current, ChangeRequest change) Resolution
  }
  class ServerKeepsWithCopyPolicy {
    #onConcurrentUpsert(Live current, ChangeRequest change) Resolution
  }
  class LastArrivalWinsPolicy {
    #onConcurrentUpsert(Live current, ChangeRequest change) Resolution
  }
  ConflictPolicy <|.. BaseConflictPolicy
  BaseConflictPolicy <|-- ServerKeepsWithCopyPolicy
  BaseConflictPolicy <|-- LastArrivalWinsPolicy
```

**Why.** BR-SYNC-03 gives different rules per unit type, and later units (body entries, trainer deliveries) must be
added without touching the protocol. The policies are pure functions over `UnitState` and `ChangeRequest`, so the
cross-language sync vectors test them directly.

Other strategies: `AlertScheduler` (exact alarm or inexact fallback, BR-TIMER-03; an iOS implementation in R6),
`BackoffPolicy` (30 s doubling to 15 min with jitter, BR-SYNC-06), `PasswordHasher` (Argon2id behind a delegating
encoder so parameters can be upgraded).

---

## 6. Transactional outbox

**Device.** The `outbox` table is written in the same SQLite transaction as the data change
([sync-architecture §3.2](../04-architecture/sync-architecture.md#32-change-tracking-a-coalescing-outbox)). It is
*coalescing*: one row per sync unit, holding the base version and a change ID; the snapshot is built at push time.

**Server.** Domain events that trigger emails are stored by Spring Modulith's event publication registry in the
same transaction as the business change and delivered after commit until the listener succeeds
([server-design.md §10](server-design.md#10-notification)).

**Why.** Without an outbox, a crash between "data committed" and "change queued" loses the change (device) or the
verification email (server). A coalescing outbox also keeps uploads small: twenty edits to a program become one
snapshot upload.

---

## 7. Command

**Where.** A sync change is a self-contained command object (`ChangeRequest`: change ID, unit type, unit ID,
operation, base version, snapshot). The device persists it (outbox + batch ID) before sending; the server applies,
deduplicates (`lastChangeId`), logs (`sync_log`) and can replay it. On the device, feature services expose one
method per user intention (`completeSet`, `finish`, `skip`), and the program editor expresses edits as
`ProgramMutation` values (`AddWeek`, `MoveProgramWorkout`, `UpdatePlannedSet`, …) applied by one reducer.

**Why.** Commands that are data can be retried safely after a lost response (BR-SYNC-01, AC-SYNC-02-2), written to
the sync log when they lose or are rejected (SYNC-03), and unit-tested without UI. Program mutations as values make
the editor's reducer a pure function over the aggregate, testable against the program invariants.

---

## 8. Observer / event bus

**Device.** `DeviceEventBus` (typed `mitt` emitter) with events such as `SetCompleted`, `WorkoutFinished`,
`ConflictCopyCreated`, `SessionExpired`; subscribers are the rest timer, the sync scheduler, the PR tracker, the
sync-status UI and i18n ([mobile-design.md §11](mobile-design.md#11-device-event-bus)). Screens observe the
database through live queries, which are themselves an observer mechanism.

**Server.** Identity publishes `UserRegistered`, `VerificationEmailRequested`, `PasswordResetRequested`,
`EmailChangeRequested`, `PasswordChanged`; `notification` listens. Session revocation publishes
`SessionsRevoked`, which evicts the session cache.

**Why.** Finishing a workout must stop the timer (BR-TIMER-04), trigger sync (BR-SYNC-08) and refresh PR baselines
(BR-PR-08). Direct calls would couple `WorkoutService` to three unrelated components; events keep each reaction in
its own component and make adding one (for example R2 charts refresh) a new subscriber.

---

## 9. Factory

| Factory | Creates | Rules it encapsulates |
|---|---|---|
| `workoutFromProgramWorkout` (`@forma/domain`) | A new in-progress workout with exercises and sets | Copy of exercises, sets, targets, notes and rest (BR-LOG-02, BR-PROG-07); `plannedExerciseId` links (BR-LOG-03); pre-fill from targets, then previous performance (BR-LOG-09); name (BR-LOG-10) |
| `ConflictCopyFactory` (programs) | A program conflict copy | Deterministic new IDs from the original ID and change ID; localized "(conflict copy)" name; `origin`, never active (BR-SYNC-03, INV-PROG-07) |
| `SessionIssuer` (identity) | Session + refresh token + access token | Lifetimes (BR-ACC-03), derived successor tokens, device binding |
| `User.register`, `Session.start`, `CustomExercise.create` | Aggregates in a valid initial state | Invariants checked once at creation |

**Why.** The copy at workout start is the most rule-dense creation in the app and must be identical whatever screen
starts it (Today card, workout picker, DLG-04 "discard and start"). A pure factory function is easy to test
exhaustively, including property tests ("every planned set produces exactly one workout set").

---

## 10. Specification

**Where.** Validation rules are small predicates that return violations with a field and a code, composed into
larger checks:

```java
public interface Spec<T> {
    Validation check(T candidate, Path at);
    default Spec<T> and(Spec<T> other) { return (c, p) -> check(c, p).merge(other.check(c, p)); }
}
// training.domain
Spec<SetValues> doneSet = SetValueRules.requiredFor(traits)
        .and(SetValueRules.ranges())
        .and(SetValueRules.weightGrid())
        .and(SetValueRules.onlyFieldsOf(traits));
```

`ProgramValidator` composes structural specs (contiguous order, at least one week) with reference specs (exercise
accessible) and target specs (reuse of the set value specs in "partial" mode). The device's `validateForDone` and
`validatePartial` are the TypeScript equivalents.

**Why.** The same rule (BR-LOG-07) applies to logged sets, planned targets, history edits, pushed snapshots and R3
`PUT`s; specifications let each context compose what it needs. Collecting all violations (not failing on the
first) gives the user every highlighted field at once and gives sync rejections a complete reason.

---

## 11. State

**Workout lifecycle.** A workout row has `status` `in_progress` or `finished` (discarded workouts are deleted). On
the device, repositories return a discriminated union, and only the matching state exposes its operations:

```ts
type WorkoutHandle =
  | { state: 'in_progress'; workout: InProgressWorkout }   // log sets, modify, finish, discard
  | { state: 'finished'; workout: FinishedWorkout };       // view, edit in history, delete
```

`SetLoggingService` accepts only `InProgressWorkout`; `HistoryService` only `FinishedWorkout`; only the
transition to `finished` writes an outbox row. This makes "an in-progress workout is never uploaded"
(BR-SYNC-09) and "a finished workout is not logged live" impossible to violate by accident.

**Other state machines.**

| Object | States | Transitions owned by |
|---|---|---|
| Outbox entry | `pending`, `in_flight`, `blocked` | `BatchBuilder`, `PushOutcomeApplier` (sync-architecture §3.4) |
| Rest timer | `idle`, `running`, `paused` | `RestTimerService` (BR-TIMER-01, 02) |
| Program position | `at_workout`, `complete` | `@forma/domain` position functions (BR-PROG-03..06) |
| Refresh token | unused, used, used within grace, reused | `RefreshTokenRotation` returning a sealed `RotationDecision` |
| One-time token | open, used, superseded, expired | `OneTimeToken.consume` |

**Why.** These objects have operations that are valid only in some states; making the state explicit (a sealed
type or discriminated union) moves those checks to compile time or to one class.

---

## 12. DTO mapping

**Server.** Controllers implement interfaces generated from the OpenAPI contract and receive generated DTOs. A
MapStruct mapper per module converts DTOs to commands and snapshots, and results back to DTOs; JPA entities are
mapped to domain objects by separate persistence mappers. Domain classes never carry JSON or JPA annotations.

**Device.** Unit adapters convert between local rows (grams, integer RPE halves) and the generated snapshot types
(kg decimals, RPE decimals) at the sync boundary only.

**Why.** The contract, the domain and the schema change for different reasons. Mapping at the edges lets the API
add fields without touching rules, lets the database be refactored without changing the contract, and keeps the
domain pure (NFR-12).

---

## 13. Supporting patterns

| Pattern | Where | Why |
|---|---|---|
| Value object | `EmailAddress`, `Weight` (grams), `RestSetting`, `SetTargets`, `ExerciseName` | Validation at construction; equality by value; no primitive obsession around units (BR-OWN-04) |
| Registry | `HandlerRegistry` (server), `UnitAdapterRegistry` (device), test-vector function registry | Look up the behaviour for a unit type or vector function by name |
| Template method | `BaseConflictPolicy` | Shared edit-versus-delete matrix, one variation point |
| Idempotent receiver | `sync_batch` replay, `lastChangeId` dedupe, `Idempotency-Key` on auth `POST`s | Retries after lost responses never apply twice (BR-SYNC-01) |
| Optimistic concurrency | `baseVersion` in sync, `If-Match` on R3 resources | No locks held across the network; conflicts resolved by rules (BR-SYNC-02) |
| Retry with exponential backoff and jitter | `SyncScheduler`, email listener redelivery | Transient failures recover without overloading the home server |
| Single flight | Token refresh in `SessionManager`; sync cycle in `SyncScheduler` | Prevents parallel refreshes (false reuse detection) and overlapping sync cycles |
| Composition root | `createAppServices()` | Explicit wiring without a DI framework; easy test graphs |
| Snapshot (state transfer) | Sync payloads are full unit snapshots | Simple, idempotent, order-independent sync (ADR-0003) |
| Backend for frontend | R3 Next.js server holding tokens in cookies | Tokens never reachable by page scripts (ADR-0015) |
