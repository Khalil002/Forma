# Forma: Domain model

This document is the conceptual model of Forma's problem domain: the things the system knows about, their key
attributes, how they relate, and the rules that must always hold between them. It is technology-neutral: it does
not prescribe tables, classes or API resources, which are designed in phases 5 and 6 from this model.

Requirement IDs refer to the [SRS](../02-specification/srs.md), rule IDs (`BR-…`) to the
[business rules catalog](../02-specification/business-rules.md) and use-case IDs (`UC-…`) to the
[use-case descriptions](../02-specification/use-cases.md).

**Notation**
- `?` after a type marks an optional attribute.
- Filled diamond (composition): the part cannot exist without the whole and is created, versioned and deleted with it.
- Plain line (association) or dashed arrow (dependency): a reference between independent things. A dashed arrow is
  a *weak reference* (an ID that may point to something that no longer exists, see INV-SYNC-04).
- All quantities are canonical: kilograms, centimetres, seconds and metres (BR-OWN-04). All instants are UTC.
- Every synchronized record has a client-generated `id` (UUID) and, per sync unit, a server-assigned `version`
  (BR-SYNC-01, BR-SYNC-02). They are omitted from most class boxes to keep the diagrams readable.

## 1. Overview

The R1 domain is organized in six areas. Arrows show the main dependencies between them.

```mermaid
flowchart LR
  ACC["Accounts and sessions<br/>User, Session, Device, tokens"]
  PREF["Preferences<br/>units, language, auto-finish"]
  EX["Exercise library<br/>Exercise, PersonalExerciseNote"]
  PROG["Programs<br/>Program, Week, ProgramWorkout,<br/>PlannedExercise, PlannedSet"]
  POS["Program progress<br/>ActiveProgramState, ProgramPosition, SkipEntry"]
  LOG["Workout log<br/>Workout, WorkoutExercise, WorkoutSet"]
  REC["Records (derived)<br/>ExerciseRecord"]
  SYNC["Synchronization<br/>SyncUnit, Tombstone, SyncLogEntry"]

  ACC --> PREF
  PROG --> EX
  LOG --> EX
  LOG -. "copied from" .-> PROG
  POS --> PROG
  LOG -- "advances" --> POS
  REC -- "derived from" --> LOG
  SYNC -. "versions and transports" .-> PREF
  SYNC -.-> EX
  SYNC -.-> PROG
  SYNC -.-> POS
  SYNC -.-> LOG
```

## 2. R1 conceptual class diagrams

### 2.1 Accounts, sessions and preferences

```mermaid
classDiagram
  direction LR
  class User {
    +UUID id
    +String email
    +String? pendingEmail
    +Instant? emailVerifiedAt
    +String passwordHash
    +AccountStatus status
    +Set~Role~ roles
    +Instant createdAt
  }
  class SignInThrottle {
    +Int failedAttempts
    +Instant windowStartedAt
    +Instant? lockedUntil
  }
  class Session {
    +UUID id
    +String refreshCredentialHash
    +Instant issuedAt
    +Instant lastRefreshedAt
    +Instant expiresAt
    +Instant? revokedAt
  }
  class Device {
    +UUID id
    +Platform platform
    +Long lastPulledVersion
    +Instant lastSyncAt
    +Instant registeredAt
  }
  class EmailVerificationToken {
    +String tokenHash
    +String email
    +Instant expiresAt
    +Instant? usedAt
  }
  class PasswordResetToken {
    +String tokenHash
    +Instant expiresAt
    +Instant? usedAt
  }
  class Preferences {
    +WeightUnit weightUnit
    +LengthUnit lengthUnit
    +Language language
    +Int? autoFinishHours
    +Boolean programGuideSeen
    +Long version
  }
  class AccountStatus {
    <<enumeration>>
    UNVERIFIED
    ACTIVE
    DELETED
  }
  class Role {
    <<enumeration>>
    LIFTER
    TRAINER
    ADMIN
  }
  class WeightUnit {
    <<enumeration>>
    KG
    LB
  }
  class LengthUnit {
    <<enumeration>>
    CM
    IN
  }
  class Language {
    <<enumeration>>
    EN
    ES
  }

  User "1" *-- "1" SignInThrottle : throttled by
  User "1" *-- "0..*" Session : signed in through
  User "1" *-- "0..*" Device : syncs with
  Session "0..*" --> "1" Device : held on
  User "1" *-- "0..*" EmailVerificationToken : verifies with
  User "1" *-- "0..*" PasswordResetToken : resets with
  User "1" *-- "1" Preferences : configures
  User ..> AccountStatus
  User ..> Role
  Preferences ..> WeightUnit
  Preferences ..> LengthUnit
  Preferences ..> Language
```

Notes:
- `User` is the account of any person: lifter, trainer or admin. Roles are additive; every user has `LIFTER`
  (UC actors: "trainers and admins inherit every lifter use case"). `TRAINER` and `ADMIN` are used from R3/R4.
- `pendingEmail` holds a new address until it is verified; the current `email` keeps working meanwhile
  (ACC-11, BR-ACC-07).
- `SignInThrottle` implements the lockout of BR-ACC-04. Sessions follow BR-ACC-03: the short-lived access
  credential is not stored; only the refresh credential (as a hash) is.
- `Device` is one app installation signed in to the account. It records how far that device has pulled changes,
  which decides when deletion markers can be purged (BR-SYNC-05).
- `autoFinishHours` is the auto-finish period of BR-LOG-12: default 12, `null` when turned off.
- `programGuideSeen` drives the first-program guide (PROG-08).
- Accounts, sessions, devices and tokens exist only on the server. Of this area, only `Preferences` is
  synchronized to the device.

### 2.2 Exercise library

```mermaid
classDiagram
  direction LR
  class Exercise {
    +UUID id
    +ExerciseKind kind
    +String name
    +String? description
    +TrackingType trackingType
    +Boolean unilateral
    +Muscle primaryMuscle
    +Set~Muscle~ secondaryMuscles
    +Set~Equipment~ equipment
    +Boolean archived
  }
  class ExerciseMedia {
    +MediaType type
    +String url
    +Int order
  }
  class ExerciseSource {
    +String sourceName
    +String sourceRecordId
    +String license
    +String attributionText
    +Instant importedAt
  }
  class PersonalExerciseNote {
    +UUID id
    +String text
    +Long version
  }
  class User
  class ExerciseKind {
    <<enumeration>>
    BUILT_IN
    CUSTOM
  }
  class TrackingType {
    <<enumeration>>
    WEIGHT_REPS
    BODYWEIGHT_REPS
    DURATION
    DISTANCE_DURATION
  }

  User "0..1" -- "0..*" Exercise : owns custom
  Exercise "1" *-- "0..*" ExerciseMedia : illustrated by
  Exercise "1" *-- "0..1" ExerciseSource : imported from
  ExerciseMedia "0..*" --> "1" ExerciseSource : licensed by
  User "1" -- "0..*" PersonalExerciseNote : writes
  PersonalExerciseNote "0..*" --> "1" Exercise : about
  Exercise ..> ExerciseKind
  Exercise ..> TrackingType
```

Notes:
- One `Exercise` concept covers both kinds. A built-in exercise has no owner and has an `ExerciseSource`
  (EXER-03, SW-04). A custom exercise has exactly one owner and no source (BR-OWN-01).
- `Muscle` and `Equipment` are fixed, translatable reference lists (EN/ES) used for filtering (EXER-01).
- A user has at most one `PersonalExerciseNote` per exercise, for built-in and custom exercises alike
  (EXER-05, BR-EX-04).
- `archived` hides an exercise from the library and pickers only (BR-EX-02, BR-OWN-03).

### 2.3 Programs and program progress

```mermaid
classDiagram
  direction TB
  class Program {
    +UUID id
    +String name
    +String? description
    +ProgramLength lengthType
    +Boolean defaultRestEnabled
    +Int defaultRestSeconds
    +ProgramOrigin origin
    +UUID? conflictOfProgramId
    +Long version
  }
  class Week {
    +UUID id
    +Int order
  }
  class ProgramWorkout {
    +UUID id
    +String name
    +Int order
  }
  class PlannedExercise {
    +UUID id
    +Int order
    +String? programNote
    +RestOverride? restOverride
  }
  class PlannedSet {
    +UUID id
    +Int order
    +SetType setType
    +Int? targetRepsMin
    +Int? targetRepsMax
    +Decimal? targetWeightKg
    +Decimal? targetRpe
    +Int? targetDurationSeconds
    +Decimal? targetDistanceMetres
  }
  class RestOverride {
    <<value>>
    +Boolean enabled
    +Int seconds
  }
  class ActiveProgramState {
    +UUID? activeProgramId
    +Long version
  }
  class ProgramPosition {
    +UUID? nextProgramWorkoutId
    +Int nextSequenceIndex
    +PositionStatus status
    +Instant updatedAt
  }
  class SkipEntry {
    +UUID id
    +String programNameSnapshot
    +String programWorkoutNameSnapshot
    +Instant skippedAt
    +Int timeZoneOffsetMinutes
    +Long version
  }
  class Exercise
  class User
  class ProgramLength {
    <<enumeration>>
    FIXED
    REPEATING
  }
  class SetType {
    <<enumeration>>
    WARM_UP
    WORKING
    DROP
  }
  class PositionStatus {
    <<enumeration>>
    AT_WORKOUT
    COMPLETE
  }
  class ProgramOrigin {
    <<enumeration>>
    CREATED
    CONFLICT_COPY
    COPIED_PUBLIC
    RECEIVED_FROM_TRAINER
  }

  User "1" -- "0..*" Program : owns
  Program "1" *-- "1..*" Week : weeks
  Week "1" *-- "0..*" ProgramWorkout : program workouts
  ProgramWorkout "1" *-- "0..*" PlannedExercise : planned exercises
  PlannedExercise "1" *-- "0..*" PlannedSet : planned sets
  PlannedExercise "0..*" --> "1" Exercise : of
  PlannedExercise *-- RestOverride
  User "1" -- "1" ActiveProgramState : follows
  ActiveProgramState "1" *-- "0..*" ProgramPosition : remembers
  ActiveProgramState "0..*" ..> "0..1" Program : active
  ProgramPosition "0..*" ..> "1" Program : position in
  ProgramPosition "0..*" ..> "0..1" ProgramWorkout : next
  User "1" -- "0..*" SkipEntry : skipped
  SkipEntry "0..*" ..> "1" ProgramWorkout : skipped
  Program ..> ProgramLength
  Program ..> ProgramOrigin
  PlannedSet ..> SetType
  ProgramPosition ..> PositionStatus
```

Notes:
- The order of program workouts across the whole program (week by week, then program workout order) is the
  program's **sequence** (BR-PROG-03). `ProgramPosition.nextSequenceIndex` is the position in that sequence.
- A fixed-length program is as long as its weeks; the number of weeks chosen at creation creates that many weeks
  (PROG-02, UC-09). A repeating program wraps from its last program workout back to week 1 (BR-PROG-06).
- `RestOverride` is optional. When present it either sets a duration or turns the automatic timer off for that
  exercise; when absent the program default applies (BR-PROG-07).
- Which targets a planned set can carry depends on the exercise's tracking type (PROG-03, BR-LOG-07). All targets
  are optional; a rep range uses both `targetRepsMin` and `targetRepsMax`, a single rep target sets them equal.
- **Program progress is separate from the program.** `ActiveProgramState` holds which program is active and one
  `ProgramPosition` per program that has ever been active, so a deactivated program keeps its position
  (BR-PROG-02). Keeping progress outside the program means that finishing a workout on the phone never conflicts
  with editing the program on the web (BR-SYNC-03).
- `ProgramPosition` points to the next program workout by ID and also stores its sequence index. If the referenced
  program workout is deleted, the next workout becomes the one now at that index, or the program is complete if the
  index is past the end (BR-PROG-09, BR-PROG-06).
- `SkipEntry` is a history entry, not a workout. It keeps name snapshots so history still reads correctly after
  the program is renamed or deleted (BR-PROG-04, BR-PROG-08). Deleting it never moves the position back.
- `origin` and `conflictOfProgramId` record where a program came from: a conflict copy (BR-SYNC-03), a copied
  public program (R3) or a program sent by a trainer (R4). Copies are always independent (BR-OWN-02).

### 2.4 Workout log

```mermaid
classDiagram
  direction TB
  class Workout {
    +UUID id
    +String name
    +WorkoutStatus status
    +Instant startedAt
    +Instant? finishedAt
    +Int timeZoneOffsetMinutes
    +Instant lastActivityAt
    +Boolean autoFinished
    +String? note
    +UUID? programId
    +UUID? programWorkoutId
    +String? programNameSnapshot
    +Int? defaultRestSeconds
    +Long version
    +durationSeconds() Int
  }
  class WorkoutExercise {
    +UUID id
    +Int order
    +UUID? plannedExerciseId
    +String? programNoteSnapshot
    +String? note
    +Int? restSeconds
  }
  class WorkoutSet {
    +UUID id
    +Int order
    +SetType setType
    +Boolean done
    +Instant? doneAt
    +Boolean toFailure
    +Decimal? rpe
    +Decimal? weightKg
    +Int? reps
    +Int? repsLeft
    +Int? repsRight
    +Int? durationSeconds
    +Int? durationLeftSeconds
    +Int? durationRightSeconds
    +Decimal? distanceMetres
    +SetTargets? targets
  }
  class SetTargets {
    <<value>>
    +Int? repsMin
    +Int? repsMax
    +Decimal? weightKg
    +Decimal? rpe
    +Int? durationSeconds
    +Decimal? distanceMetres
  }
  class ExerciseRecord {
    <<derived>>
    +RecordMetric metric
    +Int? repCount
    +Decimal value
    +UUID workoutId
    +UUID setId
    +Instant achievedAt
  }
  class User
  class Exercise
  class ProgramWorkout
  class PlannedExercise
  class WorkoutStatus {
    <<enumeration>>
    IN_PROGRESS
    FINISHED
  }
  class RecordMetric {
    <<enumeration>>
    MAX_WEIGHT
    REP_PR
    E1RM
    SESSION_VOLUME
  }

  User "1" -- "0..*" Workout : performs
  Workout "1" *-- "0..*" WorkoutExercise : exercises
  WorkoutExercise "1" *-- "0..*" WorkoutSet : sets
  WorkoutSet *-- SetTargets
  WorkoutExercise "0..*" --> "1" Exercise : of
  Workout "0..*" ..> "0..1" ProgramWorkout : started from
  WorkoutExercise "0..*" ..> "0..1" PlannedExercise : copied from
  Exercise "1" -- "0..*" ExerciseRecord : records
  ExerciseRecord "0..*" ..> "1" WorkoutSet : set by
  Workout ..> WorkoutStatus
  ExerciseRecord ..> RecordMetric
```

Notes:
- Starting from a program workout copies the plan into the workout (BR-LOG-02): one `WorkoutExercise` per planned
  exercise with its program note and effective rest time, and one `WorkoutSet` per planned set with the targets
  copied into `targets`. From then on the workout and the program are independent (BR-PROG-01).
- Performed values are pre-filled so that a set can be completed with one tap (NFR-16, UI-05): from the targets
  (the lower bound of a rep range), otherwise from previous performance at the same set position (BR-LOG-09),
  otherwise empty.
- `defaultRestSeconds` is the program default copied at start; exercises added during a programmed workout use it,
  and it is empty for empty workouts (BR-PROG-07).
- Which value fields a set uses depends on the exercise's tracking type and unilateral flag:

  | Tracking type | Bilateral fields | Unilateral fields |
  |---|---|---|
  | Weight + reps | `weightKg`, `reps` | `weightKg`, `repsLeft`, `repsRight` |
  | Bodyweight + reps | `weightKg` (added; negative = assisted), `reps` | `weightKg`, `repsLeft`, `repsRight` |
  | Duration | `durationSeconds` | `durationLeftSeconds`, `durationRightSeconds` |
  | Distance + duration | `distanceMetres`, `durationSeconds` | not offered |

- Duration is derived: `finishedAt − startedAt`. Editing the duration in history moves `finishedAt` (UC-20).
- `lastActivityAt` is the time of the last change to an in-progress workout; auto-finish uses it as the finish time
  (BR-LOG-12).
- `programNameSnapshot`, the workout `name` (the program workout's name, BR-LOG-10) and `programNoteSnapshot` keep
  history readable after the program is changed or deleted (BR-PROG-08).
- `ExerciseRecord` is **derived**, never edited and never synchronized: it is recomputed from finished workouts,
  so editing or deleting history updates records (BR-PR-08). Each device may cache it as a local projection.
  `repCount` is set only for `REP_PR` (1 to 12).
- The PR badge on a set during a workout (BR-PR-09) is likewise computed, not stored.

### 2.5 Synchronization

```mermaid
classDiagram
  direction LR
  class SyncUnit {
    <<abstract>>
    +UUID id
    +UUID ownerId
    +Long version
    +Boolean deleted
  }
  class ChangeBatch {
    +UUID batchId
    +UUID deviceId
    +List~UnitChange~ changes
  }
  class UnitChange {
    +UnitType unitType
    +UUID unitId
    +Long? baseVersion
    +ChangeKind kind
    +Payload payload
  }
  class Tombstone {
    +UnitType unitType
    +UUID unitId
    +Long version
    +Instant deletedAt
  }
  class SyncLogEntry {
    +UUID id
    +UnitType unitType
    +UUID unitId
    +Long replacedVersion
    +Payload losingPayload
    +UUID sourceDeviceId
    +Instant recordedAt
    +Instant expiresAt
  }
  class Device
  class UnitType {
    <<enumeration>>
    PROGRAM
    WORKOUT
    CUSTOM_EXERCISE
    PERSONAL_NOTE
    PREFERENCES
    ACTIVE_PROGRAM_STATE
    SKIP_ENTRY
    BODY_ENTRY
  }
  class ChangeKind {
    <<enumeration>>
    UPSERT
    DELETE
  }

  Device "1" -- "0..*" ChangeBatch : sends
  ChangeBatch "1" *-- "1..*" UnitChange : contains
  UnitChange "0..*" ..> "0..1" SyncUnit : targets
  SyncUnit "1" -- "0..1" Tombstone : deleted as
  SyncUnit "1" -- "0..*" SyncLogEntry : losing versions
  UnitChange ..> UnitType
  UnitChange ..> ChangeKind
```

Notes:
- `SyncUnit` is the abstract root of every synchronized aggregate (§4). Its `version` is a value from one
  per-user, strictly increasing sequence, so it also serves as the pull cursor: a device asks for "every unit
  with a version greater than my `lastPulledVersion`" (BR-SYNC-02, BR-SYNC-08).
- `baseVersion` is the version the device's change was based on; empty for a unit created on the device.
- `SyncLogEntry` keeps a losing version for 90 days (BR-SYNC-03, SRS §6.2). It is server-only and not shown in the
  app in R1.
- `Tombstone` is the deletion marker of BR-SYNC-05.
- The built-in exercise catalog is not a sync unit: it is owned by the system, read-only for clients, and delivered
  through the same pull with its own version sequence.

## 3. Extensions for R2–R6

These classes are modeled at a lighter level; they are detailed before their release. They attach to the R1 model
without changing it (NFR-17).

```mermaid
classDiagram
  direction TB
  class User
  class Program
  class Exercise

  class BodyEntry {
    <<R2 sync unit>>
    +UUID id
    +LocalDate date
    +Decimal? bodyweightKg
    +Decimal? bodyFatPercent
    +Map~Measurement, Decimal~ measurementsCm
    +Long version
  }
  class ProgressPhoto {
    <<R2 device only>>
    +UUID id
    +LocalDate date
    +String localUri
  }
  class PublicProgram {
    <<R3>>
    +UUID id
    +ProgramSnapshot content
    +String authorDisplayName
    +PublicStatus status
    +Instant publishedAt
    +Int copyCount
  }
  class Like {
    <<R3>>
    +Instant likedAt
  }
  class Report {
    <<R3>>
    +UUID id
    +ReportReason reason
    +String? comment
    +ReportStatus status
    +Instant reportedAt
  }
  class TrainerApplication {
    <<R4>>
    +UUID id
    +String motivation
    +ApplicationStatus status
    +String? rejectionReason
    +Instant submittedAt
  }
  class TrainerLink {
    <<R4>>
    +UUID id
    +LinkInitiator initiatedBy
    +LinkStatus status
    +Instant? acceptedAt
    +Instant? endedAt
  }
  class ProgramDelivery {
    <<R4>>
    +UUID id
    +Instant sentAt
  }
  class Profile {
    <<R5>>
    +String displayName
    +Visibility visibility
  }
  class Follow {
    <<R5>>
    +FollowStatus status
    +Instant requestedAt
  }
  class Plan {
    <<R6>>
    +String code
    +Set~Feature~ features
  }
  class Subscription {
    <<R6>>
    +SubscriptionStatus status
    +Instant currentPeriodEnd
    +String providerReference
  }
  class Entitlement {
    <<R6>>
    +Feature feature
    +Instant? validUntil
  }

  User "1" -- "0..*" BodyEntry : logs
  User "1" -- "0..*" ProgressPhoto : keeps on device
  ProgressPhoto "0..*" ..> "0..1" BodyEntry : taken with
  Program "1" -- "0..*" PublicProgram : published as
  User "0..1" -- "0..*" PublicProgram : authored
  User "1" -- "0..*" Like : gives
  Like "0..*" --> "1" PublicProgram : on
  User "1" -- "0..*" Report : files
  Report "0..*" --> "1" PublicProgram : about
  PublicProgram "1" ..> "0..*" Exercise : custom exercises copied
  User "1" -- "0..*" TrainerApplication : applies
  User "1" -- "0..*" TrainerLink : as trainer
  User "1" -- "0..*" TrainerLink : as trainee
  TrainerLink "1" -- "0..*" ProgramDelivery : delivers
  ProgramDelivery "0..*" ..> "1" Program : creates copy
  User "1" -- "1" Profile : presents
  User "1" -- "0..*" Follow : follower
  User "1" -- "0..*" Follow : followed
  User "1" -- "0..1" Subscription : subscribes
  Subscription "0..*" --> "1" Plan : to
  User "1" -- "0..*" Entitlement : may use
  Plan "1" ..> "0..*" Entitlement : grants
```

| Release | Extension | How it attaches to R1 |
|---|---|---|
| R2 | `BodyEntry` (BODY-01..03) | A new sync unit owned by one user (BR-OWN-01), conflict rule "last arriving wins" (BR-SYNC-03). Several entries per date are allowed; charts use the latest of each day. Measurements are a fixed list (BODY-02), left/right where applicable, in cm. |
| R2 | `ProgressPhoto` (BODY-04) | Exists only in the device database and file storage. Never synchronized, uploaded or exported. |
| R2 | Charts, calendar (STAT-03, STAT-04) | Further derived projections over `Workout` and `BodyEntry`, like `ExerciseRecord`. No new stored data. |
| R3 | `PublicProgram` (PROG-11, 15–17) | A published **snapshot** of one of the author's programs. Editing the author's program does not change the public version until the author republishes it. Copying creates an ordinary `Program` with `origin = COPIED_PUBLIC` plus copies of the custom exercises it uses (BR-OWN-02, BR-PUB-04). Ranking uses likes of the last 90 days, then `copyCount` (BR-PUB-01). |
| R3 | `Like` (PROG-16) | Unique per user and public program; not allowed on one's own program (BR-PUB-02). |
| R3 | `Report` (PROG-18) | Reviewed by admins, who can remove the public program (R4 tools). |
| R3 | Account deletion, export (ACC-08, ACC-09) | Deleting the account removes the user and all owned data (a hard delete; deletion markers let other devices catch up); `PublicProgram` loses its author reference and shows "Deleted user" (BR-OWN-05). Export serializes every sync unit the user owns (BR-OWN-06). |
| R4 | `TrainerApplication` (TRN-01) | Approval adds the `TRAINER` role to the user. |
| R4 | `TrainerLink` (TRN-02..04) | At most one active link per trainee (TRN-03). Grants the trainer read access to the trainee's sync units through authorization rules, not through copies. |
| R4 | `ProgramDelivery` (PROG-13, EXER-06) | Sending creates an independent `Program` in the trainee's account with `origin = RECEIVED_FROM_TRAINER` plus copies of the trainer's custom exercises it uses (BR-OWN-02). |
| R5 | `Profile`, `Follow` (SOC-01, SOC-02) | Public by default; a private profile turns new follows into requests. Training stats are never exposed (NFR-07). |
| R6 | `Plan`, `Subscription`, `Entitlement` | Feature access is decided by entitlements, so paid features are switched on without changing stored training data (NFR-17). |

## 4. Aggregates and sync units

An **aggregate** is a cluster of objects that is always changed as one consistent whole through its root. In Forma,
each synchronized aggregate is exactly one **sync unit** (BR-SYNC-09): it has one ID, one server version, one
conflict rule, and it is uploaded, accepted or rejected as a whole.

| Aggregate root | Members | Sync unit | Conflict rule | Created on | Rules |
|---|---|---|---|---|---|
| `Program` | `Week`, `ProgramWorkout`, `PlannedExercise`, `PlannedSet` | Yes | Server keeps its version; device version saved as a conflict copy | Android, web (R3) | BR-SYNC-03, BR-SYNC-09 |
| `Workout` | `WorkoutExercise`, `WorkoutSet` | Yes, **only once finished** | Last arriving wins; loser to sync log | Android only | BR-SYNC-03, 07, 09 |
| `Exercise` (custom) | `ExerciseMedia` (none in R1) | Yes | Last arriving wins; loser to sync log | Android, web (R3) | BR-SYNC-09 |
| `PersonalExerciseNote` | – | Yes, one per user and exercise | Last arriving wins; loser to sync log | Android, web (R3) | BR-SYNC-09 |
| `Preferences` | – | Yes, one per user | Last arriving wins; loser to sync log | Android, web (R3) | BR-SYNC-09 |
| `ActiveProgramState` | `ProgramPosition` | Yes, one per user | Last arriving wins; loser to sync log | Android, web (R3) | BR-PROG-02, 03 |
| `SkipEntry` | – | Yes | Last arriving wins (only deletion can change it) | Android | BR-PROG-04 |
| `BodyEntry` (R2) | – | Yes | Last arriving wins; loser to sync log | Android, web | BR-SYNC-03 |
| `Exercise` (built-in) | `ExerciseMedia`, `ExerciseSource` | No: read-only catalog pulled by clients | n/a | Server import (R1), admin (R4) | BR-OWN-03, SW-04 |
| `User` | `Session`, `Device`, tokens, `SignInThrottle` | No: server-only | n/a | Server | BR-ACC-01..07 |

```mermaid
flowchart TB
  subgraph PU["Program unit"]
    P["Program"] --> W["Week"] --> PW["ProgramWorkout"] --> PE["PlannedExercise"] --> PS["PlannedSet"]
  end
  subgraph WU["Workout unit (uploaded when finished)"]
    WO["Workout"] --> WE["WorkoutExercise"] --> WS["WorkoutSet"]
  end
  subgraph AU["ActiveProgramState unit"]
    A["ActiveProgramState"] --> POS["ProgramPosition"]
  end
  subgraph SMALL["Single-record units"]
    CE["Custom Exercise"]
    N["PersonalExerciseNote"]
    PR["Preferences"]
    SK["SkipEntry"]
    BE["BodyEntry (R2)"]
  end
  WO -. "programWorkoutId (weak)" .-> PW
  WE -. "plannedExerciseId (weak)" .-> PE
  WE -- "exerciseId" --> CE
  PE -- "exerciseId" --> CE
  POS -. "nextProgramWorkoutId (weak)" .-> PW
  SK -. "programWorkoutId (weak)" .-> PW
  N -- "exerciseId" --> CE
```

Why these boundaries:
- Planned and performed data are separate units, so a program edit on one device and a workout on another never
  conflict (BR-PROG-01, BR-LOG-02).
- A whole program is one unit because its structure (order of weeks, program workouts and sets) is only meaningful
  as a whole; resolving conflicts on half a program could produce an order the user never created.
- Program progress (`ActiveProgramState`) is its own unit so that the frequent, phone-side event "workout finished,
  position advanced" never collides with program edits made on the web.
- Units that BR-SYNC-03 does not name (custom exercise, personal note, preferences, program progress, skip entry)
  follow the workout rule: they are small, the latest intent is what the user expects, and the losing version is
  still recoverable from the sync log.
- Singletons (`Preferences`, `ActiveProgramState`, and `PersonalExerciseNote` per exercise) are identified by their
  natural key. If two devices create one independently, the server treats the second as an update of the first.

## 5. Domain invariants

Invariants are conditions that must hold in every consistent state of the model. Each is enforced inside the
aggregate that owns it, on the device and again on the server (NFR-06, NFR-13).

### Ownership and identity
- **INV-OWN-01** — Every program, workout, custom exercise, personal note, skip entry, program progress, preference
  set and body entry has exactly one owner, and all the parts of an aggregate have the same owner as its root.
  (BR-OWN-01)
- **INV-OWN-02** — A built-in exercise has no owner and has a recorded source and license; a custom exercise has an
  owner and no source. (BR-OWN-03, EXER-03)
- **INV-OWN-03** — A user can reference only built-in exercises and their own custom exercises. (BR-OWN-01,
  NFR-06)
- **INV-OWN-04** — A shared program (public copy, trainer delivery, conflict copy) is a new aggregate with new IDs,
  owned by the recipient, with no reference that would let changes flow back. (BR-OWN-02)
- **INV-OWN-05** — Every stored quantity is in canonical units; units are only a display concern. (BR-OWN-04)

### Exercises
- **INV-EX-01** — `trackingType` and `unilateral` are immutable once any workout of the owner references the
  exercise. (BR-EX-01)
- **INV-EX-02** — Exercises are never hard-deleted while referenced; removal from use is by `archived = true`,
  which is reversible. (BR-EX-02, BR-OWN-03)
- **INV-EX-03** — A custom exercise name is 1 to 80 characters and unique, ignoring case, among the owner's
  non-archived custom exercises. It is checked whenever a name is created, changed or restored; if two offline
  devices create the same name independently, the one that reaches the server later is renamed "Name (2)". (BR-EX-05)
- **INV-EX-04** — At most one personal note exists per user and exercise. (BR-EX-04)
- **INV-EX-05** — A unilateral exercise does not use the distance + duration tracking type. (LOG-05)

### Programs and progress
- **INV-PROG-01** — A program has at least one week; within a parent, `order` values are unique and contiguous
  from 1 (weeks, program workouts, planned exercises, planned sets). (PROG-01, PROG-05)
- **INV-PROG-02** — A planned set's targets are only those allowed by its exercise's tracking type, within the
  ranges of BR-LOG-07, and `targetRepsMin ≤ targetRepsMax`. (PROG-03, BR-LOG-07)
- **INV-PROG-03** — Effective rest time = planned exercise override, else the program default when enabled, else
  none. (BR-PROG-07)
- **INV-PROG-04** — At most one program is active per user, and the active program is one of the user's
  non-deleted programs. (BR-PROG-02, BR-PROG-08)
- **INV-PROG-05** — A program position is either at an existing program workout of that program, or `COMPLETE`
  (fixed-length programs only). A repeating program is never complete. (BR-PROG-03, BR-PROG-06, BR-PROG-09)
- **INV-PROG-06** — The position changes only by: activation with a chosen start, finishing a workout started from
  that program, skipping, deleting the next program workout, or restarting. It never depends on dates or clocks, and
  never moves back when history entries are deleted. (BR-PROG-03, 04, 05, 09, 10, BR-LOG-05)
- **INV-PROG-07** — A conflict copy is never active. (BR-SYNC-03)

### Workouts
- **INV-LOG-01** — A user has at most one workout `IN_PROGRESS`. An in-progress workout exists only on the device
  where it was started and is never uploaded, so this is enforced by that device. (BR-LOG-01, BR-SYNC-09)
- **INV-LOG-02** — A workout's content never changes when its program changes, and changing the workout never
  changes the program. (BR-LOG-02, BR-PROG-01)
- **INV-LOG-03** — A workout exercise has a `plannedExerciseId` only if it was copied from the plan at start; an
  exercise added or substituted during the workout has none. (BR-LOG-03)
- **INV-LOG-04** — A done set has every value its tracking type requires, all within the ranges and steps of
  BR-LOG-07; negative weight only for bodyweight + reps. (BR-LOG-07)
- **INV-LOG-05** — A finished workout contains only done sets and only exercises with at least one set, and has at
  least one done set. (BR-LOG-04, BR-LOG-08)
- **INV-LOG-06** — `startedAt ≤ finishedAt` for a finished workout; `finishedAt` is empty while in progress.
  (LOG-11, BR-LOG-11)
- **INV-LOG-07** — An auto-finished workout's `finishedAt` equals its `lastActivityAt`. (BR-LOG-12)
- **INV-LOG-08** — A workout exercise's sets all use the value fields of that exercise's tracking type and
  unilateral flag; replacing the exercise with one of another tracking type removes its done sets. (UC-15)

### Records
- **INV-PR-01** — Records are a pure function of the owner's finished workouts plus, during a workout, the earlier
  done sets of the current one; they are never edited directly. (BR-PR-01..09)
- **INV-PR-02** — Only done working and drop sets of weight + reps exercises, or of bodyweight + reps exercises with
  added weight above 0, contribute. (BR-PR-01, BR-PR-02)

### Synchronization
- **INV-SYNC-01** — Every record keeps the ID it was created with on the device, forever; applying the same change
  twice has the same effect as applying it once. (BR-SYNC-01)
- **INV-SYNC-02** — A unit's version only increases and is assigned only by the server; device clocks never decide
  a conflict. (BR-SYNC-02)
- **INV-SYNC-03** — A change batch is applied completely or not at all. Conflict outcomes are part of a successful
  application, not a failure. (BR-SYNC-06)
- **INV-SYNC-04** — References between different units are weak: they may point to a deleted unit, and readers
  must tolerate that (show snapshots, skip, or recompute). References to exercises are never weak, because
  exercises are never deleted (INV-EX-02). (BR-PROG-08, BR-SYNC-09)
- **INV-SYNC-05** — A deletion is kept as a tombstone until every registered device has pulled past it and at least
  90 days have passed. An edit that arrives for a tombstoned unit restores it. (BR-SYNC-04, BR-SYNC-05)
- **INV-SYNC-06** — A conflict never loses user data silently: the losing program becomes a conflict copy, and any
  other losing version is kept in the sync log for 90 days. (SYNC-03, BR-SYNC-03)
