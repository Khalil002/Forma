# Forma: API contract

The HTTP contract is specified in OpenAPI 3.1: **[openapi/forma-api.yaml](openapi/forma-api.yaml)**. It implements
the resource design of [api-design.md](../04-architecture/api-design.md) and the protocol of
[sync-architecture.md](../04-architecture/sync-architecture.md) with full request, response and error schemas.

When implementation starts, this file becomes `packages/api-contract/openapi.yaml`, the single source from which
the server's Java interfaces and DTOs and the `@forma/api-client` TypeScript client are generated (ADR-0008). The
document passes `redocly lint` (recommended ruleset) and `openapi-spec-validator`; CI adds the project's Spectral
rules and the `oasdiff` breaking-change check (api-design §9).

---

## 1. Operations

`x-release: R3` marks operations that are part of the contract from R1 but implemented for the web app in R3.
Everything else is implemented in R1 and used by the Android app.

| Tag | Operation (`operationId`) | Method and path | Auth | Release |
|---|---|---|---|---|
| auth | `registerAccount` | `POST /auth/registrations` | public | R1 |
| auth | `exchangeRegistrationTicket` | `POST /auth/registrations/{registrationId}/session` | public (ticket) | R1 |
| auth | `verifyEmail` | `POST /auth/email-verifications` | public (token) | R1 |
| auth | `resendVerificationEmail` | `POST /auth/email-verifications/resend` | public | R1 |
| auth | `signIn` | `POST /auth/sessions` | public | R1 |
| auth | `refreshSession` | `POST /auth/sessions/refresh` | public (refresh token) | R1 |
| auth | `signOut` | `DELETE /auth/sessions/current` | bearer | R1 |
| auth | `requestPasswordReset` | `POST /auth/password-resets` | public | R1 |
| auth | `confirmPasswordReset` | `POST /auth/password-resets/confirm` | public (token) | R1 |
| me | `getMe` | `GET /me` | bearer | R1 |
| me | `startEmailChange` | `POST /me/email-change` | bearer | R1 |
| me | `listSessions`, `revokeSession` | `GET /me/sessions`, `DELETE /me/sessions/{sessionId}` | bearer | R1 |
| me | `updateMe`, `deleteAccount` | `PATCH /me`, `DELETE /me` | bearer | R3 |
| me | `getPreferences`, `replacePreferences` | `GET`, `PUT /me/preferences` | bearer | R3 |
| me | `startExport`, `getExport` | `POST /me/exports`, `GET /me/exports/{exportId}` | bearer | R3 |
| catalog | `getCatalogChanges` | `GET /catalog/exercises/changes` | public, cacheable | R1 |
| sync | `pushChanges` | `POST /sync/push` | bearer | R1 |
| sync | `pullChanges` | `GET /sync/pull` | bearer | R1 |
| operations | `getHealth`, `getMeta` | `GET /health`, `GET /meta` | public | R1 |
| exercises | `searchExercises`, `getExercise`, `replaceCustomExercise`, `archiveCustomExercise`, `restoreCustomExercise` | `/exercises…` | bearer | R3 |
| exercises | `getExerciseNote`, `replaceExerciseNote`, `deleteExerciseNote`, `getExerciseRecords` | `/exercises/{exerciseId}/note`, `/records` | bearer | R3 |
| programs | `listPrograms`, `getProgram`, `replaceProgram`, `deleteProgram` | `/programs…` | bearer | R3 |
| programs | `getTrainingState`, `activateProgram` | `/training-state…` | bearer | R3 |
| history | `listHistory`, `getWorkout`, `replaceWorkout`, `deleteWorkout`, `deleteSkippedEntry`, `getRecordsSummary` | `/history`, `/workouts…`, `/skipped-entries…`, `/records` | bearer | R3 |

---

## 2. Schema overview

### 2.1 Sync unit snapshots

Each sync unit has one snapshot schema, used identically by `/sync/push`, `/sync/pull` and the R3 resource
endpoints. Snapshots contain the root and all members, nested in order, and reject unknown properties.

| Unit type | Schema | Members | Notes |
|---|---|---|---|
| `preferences` | `PreferencesSnapshot` | – | Deterministic ID; `autoFinishHours` null = off |
| `custom_exercise` | `CustomExerciseSnapshot` | – | `name` 1–80; `archived` flag (BR-EX-02) |
| `exercise_note` | `ExerciseNoteSnapshot` | – | Deterministic ID from user and exercise |
| `program` | `ProgramSnapshot` | `weeks[] → workouts[] → exercises[] → sets[]` | `origin`, `conflictOfProgramId`; `restOverride` null = program default |
| `training_state` | `TrainingStateSnapshot` | `positions[]` | Deterministic ID |
| `workout` | `WorkoutSnapshot` | `exercises[] → sets[]` | Finished workouts only; every set has `doneAt`; `targets` copied from the plan |
| `skipped_entry` | `SkippedEntrySnapshot` | – | Name snapshots (BR-PROG-08) |
| `body_entry` | `BodyEntrySnapshot` | – | `x-release: R2` |

### 2.2 Push and pull envelopes

- `SyncPushRequest.changes[]` is a `SyncPushChange`: one typed upsert per unit type (`ProgramUpsert`,
  `WorkoutUpsert`, …, each fixing `unitType` and `operation: upsert` and carrying the matching snapshot) or a
  `UnitDelete` without a snapshot. Generated TypeScript types are therefore discriminated unions, and a program
  snapshot sent under `unitType: workout` fails schema validation (`400`).
- `SyncPushResult` carries `outcome` (the eight outcomes of sync-architecture §5.2), the new `version`, and when
  relevant the server `snapshot`, the conflict `copy` (`ConflictCopy` with its own ID, version and program snapshot)
  or the `rejection` (`code` + field `errors[]`). A result for an applied change includes `snapshot` when the server
  stored something different from what was sent (renamed custom exercise, normalized training state), so the device
  never keeps a stale copy behind an echo-suppressed version.
- `SyncPullPage` returns `epoch`, `changes[]` (`SyncPullChange`: typed snapshots or `UnitDeleted` markers),
  `nextCursor`, `hasMore` and `resetRequired`. The device is identified through its session (each session is bound to
  one device at sign-in), so the server records `after` as that device's acknowledged cursor for tombstone purging
  (BR-SYNC-05) without trusting a device ID in the query. The push body's `deviceId` must match the session's
  device, otherwise the batch is rejected with `400`.

### 2.3 Value types

| Schema | Rule |
|---|---|
| `WeightKg` | −500 to 1000, at most 3 decimals, on the 0.25 kg or 0.5 lb grid ([shared-domain.md §2](shared-domain.md#2-numeric-model)) |
| `NullableReps` | 1–999 |
| `NullableDurationSeconds` | 1–86,400 |
| `NullableDistanceMetres` | integer metres, 1–1,000,000 |
| `NullableRpe` | 1–10, multiple of 0.5 |
| `UtcOffsetMinutes` | −840 to 840 (BR-LOG-11) |
| `Version` | int64 ≥ 1, server-assigned |
| `LocalizedText` | `{ en, es? }` for built-in exercise names and descriptions |
| `Muscle`, `Equipment` | Fixed reference lists; clients ignore unknown values so lists can grow |

Rules that need more than one field (targets allowed by tracking type, `repsMin ≤ repsMax`, required values of a
done set, unique order values) are business validation and answer `422` (resource endpoints) or `rejected` (sync),
not schema errors.

---

## 3. Headers

| Header | Direction | Use |
|---|---|---|
| `Authorization: Bearer` | request | Access token (`bearerAuth` security scheme) |
| `Forma-App-Version`, `Forma-Platform` | request | Minimum-version check (`426 app_update_required`) and diagnostics |
| `Idempotency-Key` | request | Registration, password reset request, export (optional); `/sync/push` (required, equals `batchId`) |
| `If-Match` / `If-None-Match: *` | request | Versioned writes on R3 resource endpoints; `428` when missing |
| `ETag` | response | Unit version on R3 resources; cache validator on the catalog feed |
| `If-None-Match` | request | Catalog feed revalidation (`304`) |
| `Retry-After` | response | `429`, `503` |
| `Cache-Control` | response | `no-store` on authenticated responses; `public, max-age=300` on the catalog feed |

---

## 4. Errors

Every 4xx/5xx response is `application/problem+json` with the `Problem` schema: `type`, `title`, `status`,
`code`, `traceId`, optional `detail`, `instance`, `errors[]` (`pointer` + `code`) and problem-specific extensions
(`retryAfterSeconds`, `currentVersion`, `conflictCopyId`, `minimumVersion`). The codes are those of
[api-design §6](../04-architecture/api-design.md#6-error-model) plus `invalid_credentials` (wrong email or password
on sign-in, kept distinct from an expired token so the app can show the right message). The server-side mapping
from exceptions to codes is in [server-design.md §11](server-design.md#11-error-mapping-to-problemjson).

Field-level codes used in `errors[]` and in sync rejections:

| Code | Meaning | Examples |
|---|---|---|
| `required` | Value missing | `/password`, `/weeks/0/workouts/1/exercises/0/sets/2/targets/repsMin` |
| `too_short`, `too_long` | Length outside limits | `/name` |
| `invalid_format` | Pattern or email format | `/email` |
| `out_of_range` | Number outside its range | `/exercises/0/sets/1/reps` |
| `invalid_step` | Weight not on the grid, RPE not in 0.5 steps | `/exercises/0/sets/1/weightKg` |
| `not_allowed` | Field not used by the exercise's tracking type | `/exercises/0/sets/1/distanceMetres` |
| `negative_not_allowed` | Negative weight on a weight + reps exercise | `/exercises/0/sets/0/weightKg` |
| `password_too_common` | BR-ACC-01 | `/password`, `/newPassword` |
| `password_incorrect` | Password confirmation failed (email change, delete account) | `/password` |
| `name_taken` | BR-EX-05 on R3 `PUT /exercises/{id}` | `/name` |
| `locked_after_use` | BR-EX-01 | `/trackingType`, `/unilateral` |
| `unknown_exercise` | Reference to an exercise the user cannot use (INV-OWN-03) | `/weeks/0/workouts/0/exercises/3/exerciseId` |
| `invalid_order` | `order` values not unique and contiguous (INV-PROG-01) | `/weeks/1/order` |

---

## 5. Example: a sync round trip

Push of a finished workout and the training state it advanced (abridged from the contract's
`PushFinishedWorkout` example):

```json
{
  "batchId": "0193b4a2-5555-7aaa-8bbb-0123456789ab",
  "deviceId": "0193b4a2-1111-7aaa-8bbb-0123456789ab",
  "schemaVersion": 1,
  "changes": [
    { "changeId": "0193b4a2-6666-7aaa-8bbb-0123456789ab", "unitType": "training_state",
      "unitId": "dc8d7fdb-0aa9-5f81-9cb0-f903fbf2cc50", "operation": "upsert", "baseVersion": 37,
      "snapshot": { "id": "dc8d7fdb-0aa9-5f81-9cb0-f903fbf2cc50",
                    "activeProgramId": "0193b4a2-7777-7aaa-8bbb-0123456789ab",
                    "positions": [ { "programId": "0193b4a2-7777-7aaa-8bbb-0123456789ab",
                                     "nextProgramWorkoutId": "0193b4a2-7778-7aaa-8bbb-0123456789ab",
                                     "nextSequenceIndex": 2, "status": "at_workout" } ] } },
    { "changeId": "0193b4a2-6667-7aaa-8bbb-0123456789ab", "unitType": "workout",
      "unitId": "0193b4a2-8888-7aaa-8bbb-0123456789ab", "operation": "upsert", "baseVersion": null,
      "snapshot": { "id": "0193b4a2-8888-7aaa-8bbb-0123456789ab", "name": "Pull A", "…": "…" } }
  ]
}
```

Response, one result per change:

```json
{
  "batchId": "0193b4a2-5555-7aaa-8bbb-0123456789ab",
  "results": [
    { "changeId": "0193b4a2-6666-7aaa-8bbb-0123456789ab", "unitType": "training_state",
      "unitId": "dc8d7fdb-0aa9-5f81-9cb0-f903fbf2cc50", "outcome": "applied", "version": 52 },
    { "changeId": "0193b4a2-6667-7aaa-8bbb-0123456789ab", "unitType": "workout",
      "unitId": "0193b4a2-8888-7aaa-8bbb-0123456789ab", "outcome": "applied", "version": 53 }
  ]
}
```

A program conflict result instead looks like:

```json
{ "changeId": "…", "unitType": "program", "unitId": "…", "outcome": "kept_server_created_copy",
  "version": 41, "snapshot": { "…server program…": "…" },
  "copy": { "unitId": "…", "version": 56, "snapshot": { "name": "PPL 6-day (conflict copy)", "…": "…" } } }
```

---

## 6. Evolution rules

- New optional request properties, new response properties, new enum values and new operations are additive and
  stay in `v1`; clients ignore what they do not know.
- A new sync unit (for example `body_entry` in R2) adds a snapshot schema, an upsert and a pulled variant, and a
  `UnitType` value. Older apps never push it and skip it on pull.
- Snapshot changes increase `schemaVersion`; the server accepts the current and previous versions and preserves
  fields an older client does not know (sync-architecture §10.2).
- Removing or renaming a property, tightening a range or changing a type is breaking and requires `/api/v2` for the
  affected operations, detected by `oasdiff` in CI.
