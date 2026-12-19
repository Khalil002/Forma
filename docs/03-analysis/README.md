# Phase 3: System analysis and modeling

This phase models Forma's problem domain and behavior in UML, based on the
[SRS](../02-specification/srs.md), the [use-case descriptions](../02-specification/use-cases.md) and the
[business rules catalog](../02-specification/business-rules.md). The models are technology-neutral; phases 4 to 6
map them to the architecture, the database and the code.

All diagrams are written in [Mermaid](https://mermaid.js.org/) and render directly on GitHub.

## Documents

| Document | Contents |
|---|---|
| [Domain model](domain-model.md) | Conceptual class diagrams of all R1 entities, the R2–R6 extensions, aggregates and sync units, and the domain invariants |
| [Use-case diagrams](use-case-diagrams.md) | Actors and use cases of R1 by area, and an overview of R2–R5 with the Trainer, Admin and Guest actors |
| [Activity diagrams](activity-diagrams.md) | Registration with email verification, starting a programmed workout, logging a set, finishing (including auto-finish), skipping, and synchronization |
| [Sequence diagrams](sequence-diagrams.md) | System-level message flows: registration and verification, sign-in, a programmed workout from start to finish, sync with a program conflict, password reset, and auto-finish on app open |
| [State diagrams](state-diagrams.md) | Lifecycles of the workout, workout set, program position, account, sync status, rest timer, custom exercise and public program |

## Key modeling choices

- **Planned and performed data are separate aggregates.** A `Program` (with its weeks, program workouts, planned
  exercises and planned sets) is copied into a `Workout` when the workout starts; from then on neither affects the
  other (BR-LOG-02, BR-PROG-01).
- **One aggregate is one sync unit.** Each has one ID, one server version and one conflict rule (BR-SYNC-09). See
  [aggregates and sync units](domain-model.md#4-aggregates-and-sync-units).
- **Program progress is its own unit.** Which program is active and where each program's position is are kept in
  `ActiveProgramState`, apart from the program content, so finishing a workout on the phone never conflicts with
  editing the program elsewhere.
- **Records are derived.** Personal records and PR badges are computed from finished workouts and never stored as
  user data (BR-PR-08).
- **References across units are weak.** A workout keeps name snapshots of its program, so history stays readable
  after the program changes or is deleted (BR-PROG-08).

## Traceability

| Use case | Activity | Sequence | State |
|---|---|---|---|
| UC-01 Register account | [§1](activity-diagrams.md#1-register-with-email-verification-uc-01) | [§1](sequence-diagrams.md#1-registration-and-email-verification-uc-01) | [Account](state-diagrams.md#4-account) |
| UC-02 Sign in | – | [§2](sequence-diagrams.md#2-sign-in-uc-02) | [Account](state-diagrams.md#4-account) |
| UC-03 Reset password | – | [§5](sequence-diagrams.md#5-password-reset-uc-03) | [Account](state-diagrams.md#4-account) |
| UC-07 Manage custom exercise | – | – | [Custom exercise](state-diagrams.md#7-custom-exercise) |
| UC-11 Activate program | – | – | [Program position](state-diagrams.md#3-program-position-active-program) |
| UC-12 Start programmed workout | [§2](activity-diagrams.md#2-start-programmed-workout-uc-12) | [§3](sequence-diagrams.md#3-programmed-workout-start-log-finish-uc-12-uc-14-uc-17) | [Workout](state-diagrams.md#1-workout-lifecycle) |
| UC-14 Log a set | [§3](activity-diagrams.md#3-log-a-set-uc-14) | [§3](sequence-diagrams.md#3-programmed-workout-start-log-finish-uc-12-uc-14-uc-17) | [Workout set](state-diagrams.md#2-workout-set) |
| UC-16 Use rest timer | [§3](activity-diagrams.md#3-log-a-set-uc-14) | [§3](sequence-diagrams.md#3-programmed-workout-start-log-finish-uc-12-uc-14-uc-17) | [Rest timer](state-diagrams.md#6-rest-timer) |
| UC-17 Finish workout, UC-18 Discard | [§4](activity-diagrams.md#4-finish-workout-including-auto-finish-uc-17-uc-18-uc-23) | [§3](sequence-diagrams.md#3-programmed-workout-start-log-finish-uc-12-uc-14-uc-17) | [Workout](state-diagrams.md#1-workout-lifecycle) |
| UC-19 Skip program workout | [§5](activity-diagrams.md#5-skip-program-workout-uc-19) | – | [Program position](state-diagrams.md#3-program-position-active-program) |
| UC-22 Synchronize changes | [§6](activity-diagrams.md#6-synchronization-uc-22) | [§4](sequence-diagrams.md#4-sync-push-and-pull-with-a-program-conflict-uc-22) | [Sync status](state-diagrams.md#5-sync-status-device) |
| UC-23 Recover in-progress workout | [§4](activity-diagrams.md#4-finish-workout-including-auto-finish-uc-17-uc-18-uc-23) | [§6](sequence-diagrams.md#6-auto-finish-on-app-open-uc-23-br-log-12) | [Workout](state-diagrams.md#1-workout-lifecycle) |

Every R1 use case appears in the [use-case diagrams](use-case-diagrams.md). The remaining use cases (UC-04 to
UC-06, UC-08 to UC-10, UC-13, UC-15, UC-20, UC-21) are simple create, read, update and delete flows fully described
in the use-case descriptions; their data and rules are covered by the domain model and its invariants.
