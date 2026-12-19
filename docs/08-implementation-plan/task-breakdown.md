# Forma: Task breakdown of two representative stories

Stories are broken into tasks during refinement, when they reach the Definition of Ready
([README §4](README.md#4-definition-of-ready)). This document shows the expected granularity with two stories that
cross most layers: logging a set offline (device-only behaviour) and a program conflict during sync push
(server and device behaviour).

**Rules for tasks.**
- A task takes at most about 4 hours and ends in a commit that keeps the build green.
- Tasks are a checklist in the story's issue, not separate issues, unless they are shared by several stories.
- Each task names its area: `contract`, `shared` (`@forma/domain`, `test-vectors/`), `server`, `app`, `tests`,
  `docs`. Tests are tasks of their own so that they are estimated, not squeezed in.
- Task hours are summed and compared with the story's points ([README §3](README.md#3-estimation-and-capacity)).
  A sum above the band of the estimate means the story is re-estimated or split before the sprint starts.

---

## 1. FORMA-504 Log a set offline (5 points)

**Story.** As a lifter with no signal, I want to mark a pre-filled set as done with one tap and have it saved at
once, so the gym basement is no problem (US-02).

| | |
|---|---|
| Requirements | LOG-04, LOG-09, SYNC-01, UI-05, NFR-02, NFR-16 |
| Use case and rules | UC-14 · BR-LOG-07, BR-SYNC-09 |
| Acceptance criteria | AC-LOG-04-1, AC-LOG-04-2, AC-LOG-04-3; contributes to AC-SYNC-01-1 and AC-LOG-09-1 (full durability suite in FORMA-516). AC-LOG-04-4 belongs to FORMA-506 (set options) |
| Screens | SCR-40 Active workout (set row) |
| Design | [mobile-design §6](../06-detailed-design/mobile-design.md#6-feature-services-key-classes) (`SetLoggingService.completeSet`), [shared-domain §4](../06-detailed-design/shared-domain.md#4-set-values-br-log-07-and-unilateral-auto-fill-br-log-06), [design-system](../07-ui-ux/design-system.md) (set row) |
| Depends on | FORMA-015 device database, FORMA-016 localization, FORMA-017 components, FORMA-501 workout rules, FORMA-502 active workout screen |
| Contract and schema changes | None. An in-progress workout is never uploaded (BR-SYNC-09), so no outbox row is written; the server applies the same value rules when the finished workout is pushed (FORMA-512) |

| Task | Area | Description | Hours | Tests and outputs |
|---|---|---|---|---|
| 504.1 | shared | Add BR-LOG-07 vector cases for marking a set done: missing reps on weight + reps (`required`), negative weight on weight + reps (`negative_not_allowed`), −20 kg on bodyweight + reps (valid, assisted), a value on the 0.5 lb grid (valid) | 1.0 | `test-vectors/values/BR-LOG-07/*.json`, both runners |
| 504.2 | server | Run the new cases through `SetValueRules` in the Java runner and fix any difference | 0.5 | Java vector suite green |
| 504.3 | app | `WorkoutSetRepository.markDone(setId, doneAt, offset)` and `touch(workoutId)` in one single-row transaction through the unit of work | 1.0 | Repository test on in-memory SQLite |
| 504.4 | app | `SetLoggingService.completeSet`: `validateForDone` from `@forma/domain`; on violations return them without writing; otherwise commit and emit `SetCompleted` after commit (PR tracker and rest timer subscribe in M7) | 1.5 | Service tests (504.8) |
| 504.5 | app | Active-workout view model: live query scoped to the visible workout; row state (pending, done, invalid fields) | 1.0 | Covered by 504.8 and 504.9 |
| 504.6 | app | `SetRow` component: Previous, Weight, Reps, Done; 48 dp targets; done state; invalid-field highlight with message; TalkBack label such as "Set 2, 80 kilograms, 8 reps, mark as done"; light haptic tick | 2.0 | Component tests (504.9) |
| 504.7 | app | EN and ES strings for labels, accessibility text and validation messages; values formatted with the user's units | 0.5 | Missing-key check |
| 504.8 | tests | Service tests on in-memory SQLite: TC-LOG-04-1 (pre-filled 80 × 8 marked done), TC-LOG-04-2 (missing reps: not done, violation returned), TC-LOG-04-3 (−20 kg saved as assisted; negative weight rejected for weight + reps) | 1.5 | Jest |
| 504.9 | tests | Component tests: one tap on Done completes a pre-filled set (TC-UI-05-1); highlight and message shown; accessibility role and label present | 1.0 | React Native Testing Library |
| 504.10 | tests | Maestro flow `log-set-offline.yaml`: airplane mode on, start an empty workout, add an exercise, complete three sets, check the "Offline" chip, force-stop, relaunch, three sets still done | 1.5 | Nightly E2E; contributes TC-SYNC-01-1 and TC-LOG-09-1 |
| 504.11 | app | Performance marks around tap, commit and render in the e2e build, read by the NFR-02 benchmark (FORMA-804) | 0.5 | Benchmark hook |
| 504.12 | docs | Pull request with screenshots (light, dark, Spanish); traceability report shows the new TC IDs | 0.25 | – |
| | | **Total** | **12.25** | Upper end of the 5-point band (8–12 h) |

```mermaid
flowchart LR
    t1["504.1 vectors"] --> t2["504.2 Java runner"]
    t1 --> t4["504.4 completeSet"]
    t3["504.3 repository"] --> t4
    t4 --> t5["504.5 view model"]
    t4 --> t8["504.8 service tests"]
    t4 --> t11["504.11 perf marks"]
    t5 --> t6["504.6 SetRow"]
    t7["504.7 strings"] --> t6
    t6 --> t9["504.9 component tests"]
    t6 --> t10["504.10 Maestro flow"]
    t9 --> t12["504.12 PR and docs"]
    t10 --> t12
```

**Order in the sprint.** Rules and data first (504.1–504.4 with 504.8), so the behaviour is proven before any UI
exists; then the row (504.5–504.7, 504.9); the Maestro flow last, because it needs the whole slice.

## 2. FORMA-403 Program conflict on push (8 points)

**Story.** As a lifter who edits a program on two devices, I want the server to keep its version and save mine as
a conflict copy, so no edit is silently lost and I can keep either one.

| | |
|---|---|
| Requirements | SYNC-03 (and SYNC-02 for idempotent retries) |
| Use case and rules | UC-22 · BR-SYNC-01, BR-SYNC-02, BR-SYNC-03, BR-SYNC-04 |
| Acceptance criteria | AC-SYNC-03-1 (conflict copy with notice), AC-SYNC-03-3 (delete on one device, edit on another), AC-SYNC-02-2 extended to conflicts (a retried push creates no second copy) |
| Screens and notices | SCR-20 Programs (conflict-copy badge), the banner inside the copy, NTC-01 snackbar |
| Design | [sync-architecture §6.1, §6.3, §12.2](../04-architecture/sync-architecture.md#6-conflict-handling), [server-design §7.2, §9](../06-detailed-design/server-design.md#72-sync-handlers), [mobile-design §7.4](../06-detailed-design/mobile-design.md#74-applying-push-outcomes), [user-flows F9](../07-ui-ux/user-flows.md) |
| Depends on | FORMA-201 push core with `BaseConflictPolicy`, FORMA-203 device outcome applier, FORMA-211 scenario kit, FORMA-402 program unit, FORMA-018 E2E harness |
| Contract and schema changes | None expected: the `kept_server_created_copy` outcome and its `copy` object are already in the contract; examples are added |

| Task | Area | Description | Hours | Tests and outputs |
|---|---|---|---|---|
| 403.1 | contract | Check the `SyncPushResult` schema for `kept_server_created_copy` (server snapshot plus `copy` with unit ID, version and snapshot) and `delete_superseded`; add a request and response example pair; regenerate clients | 0.5 | Spectral, oasdiff (no breaking change), drift check |
| 403.2 | shared | Vectors (Java): `sync/BR-SYNC-03/conflict-policies.json` for programs (same base: apply; newer version plus upsert: keep server and copy; edit versus delete matrix); `ids/BR-SYNC-01/deterministic-ids.json` cases for conflict-copy root and member IDs | 1.5 | Java vector suite |
| 403.3 | server | `ServerKeepsWithCopyPolicy` extending `BaseConflictPolicy`; only "newer version plus upsert" differs from last-arriving-wins | 1.5 | Policy unit tests |
| 403.4 | server | `ConflictCopyFactory` with `ConflictSuffixCatalog` (EN " (conflict copy)", ES " (copia en conflicto)"), name truncated to the name limit, `origin = conflict_copy`, `conflictOfProgramId`; member IDs derived from the new root ID | 2.5 | jqwik property: the same snapshot and change ID always give an identical copy with unique member IDs |
| 403.5 | server | `ChangeApplier` path for `KeepServerCreateCopy`: keep the server unit; save the copy through `ProgramSyncHandler.save` with its own sequence number; append a `COPIED` sync-log entry; return the server snapshot and the copy; the stored batch response makes retries return the same result | 2.0 | Application tests with in-memory ports |
| 403.6 | tests | Scenario tests on Testcontainers with the multi-device DSL: TC-SYNC-03-1 (A and B edit "PPL" from the same base, B arrives second: the server keeps A's version and B's becomes "PPL (conflict copy)"); TC-SYNC-02-5 (B's batch retried after a lost response: identical response, one copy); TC-SYNC-03-3 (deleted on A, edited on B, in both arrival orders: the program exists with B's edit) | 2.5 | JUnit, Testcontainers |
| 403.7 | server | Batch log line includes the copy count; `forma.sync.conflicts` metric tagged by policy | 0.25 | Log assertion in 403.6 |
| 403.8 | app | `PushOutcomeApplier` for `kept_server_created_copy`: apply the server snapshot through `ProgramAdapter`, insert the copy, write `sync_unit_meta` for both, run `reconcileAfterProgramEdit`, delete the outbox row | 2.0 | Applier tests (403.11) |
| 403.9 | app | Edited-during-flight branch: keep the local version and set the outbox row back to pending on the old base version, so the next push stores those edits as another copy (nothing lost) | 1.0 | Applier tests (403.11) |
| 403.10 | app | One-time `ConflictCopyCreated` event shown as the NTC-01 snackbar with "View"; "Conflict copy" badge on the program card derived from `origin`; banner inside the copy with "Open original" and "Delete this copy"; EN and ES strings; TalkBack labels | 2.5 | Screen tests (403.11) |
| 403.11 | tests | Applier tests against fake server responses validated with the contract schema (TC-SYNC-03-1 device side, edited-during-flight case); screen tests for the badge, banner and snackbar | 1.5 | Jest, React Native Testing Library |
| 403.12 | tests | Maestro flow `program-conflict.yaml` with a helper script `e2e/second-device.ts` that signs in as the same user on another device ID and pushes an edit through `@forma/api-client`; the flow edits offline, lets the helper push, reconnects and checks the notice, badge and banner | 2.0 | Nightly E2E (TC-SYNC-03-1 end to end) |
| 403.13 | docs | Check that [sync-architecture §12.2](../04-architecture/sync-architecture.md#122-program-conflict-ac-sync-03-1) still matches; traceability report shows the new TC IDs | 0.25 | – |
| | | **Total** | **20.0** | Upper end of the 8-point band (13–20 h); if the sprint runs short, 403.12 becomes its own enabler |

```mermaid
flowchart LR
    c1["403.1 contract check"] --> s5
    v2["403.2 vectors"] --> s3["403.3 policy"]
    v2 --> s4["403.4 copy factory"]
    s3 --> s5["403.5 ChangeApplier"]
    s4 --> s5
    s5 --> s6["403.6 scenario tests"]
    s5 --> s7["403.7 log and metric"]
    c1 --> a8["403.8 outcome applier"]
    a8 --> a9["403.9 edited in flight"]
    a8 --> a10["403.10 notice, badge, banner"]
    a9 --> a11["403.11 app tests"]
    a10 --> a11
    s6 --> e12["403.12 Maestro flow"]
    a11 --> e12
    e12 --> d13["403.13 docs"]
```

**Order in the sprint.** Server first (403.1–403.7): the conflict outcome is decided only on the server, and its
scenario tests prove the rule before any device code changes. The app follows (403.8–403.11) against the
contract-validating fake server, and the end-to-end flow closes the story.

## 3. What the two breakdowns show

- **Rules before screens.** Both stories start with test vectors and pure domain code, which keeps the
  NFR-12 coverage gate easy to meet and makes the UI tasks small.
- **Tests are a third of the effort.** About 4 of 12 hours for FORMA-504 and 6 of 20 for FORMA-403. Estimates
  that leave no room for tests are re-estimated at refinement.
- **Traceability is built in.** Every acceptance criterion appears as a `TC-` ID in a task, so the traceability
  report is a by-product of the work, not a separate activity.
