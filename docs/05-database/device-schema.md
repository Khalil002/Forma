# Forma: On-device database

The Android app keeps all of the user's data in a local SQLite database (expo-sqlite with Drizzle ORM,
[ADR-0007](../04-architecture/adr/0007-expo-sqlite-with-drizzle.md)). It is the source of truth for every screen
(SYNC-01, NFR-02): the app reads and writes it directly, and the sync engine exchanges unit snapshots with the
server in the background ([sync-architecture.md §3](../04-architecture/sync-architecture.md#3-device-design)).
This document specifies its tables, how they differ from the server schema ([schema.md](schema.md)), the sync
bookkeeping tables, the in-progress workout, local-only data, derived caches and how the schema is migrated.

---

## 1. Principles

1. **Mirror the server where data is shared.** Tables that hold sync-unit data use the server's table and column
   names, so building a snapshot for a push and applying one from a pull is a mechanical mapping. Differences are
   deliberate and listed in §2.
2. **One user per database file.** The file is created at sign-in and deleted at sign-out (BR-ACC-06), so tables
   have no `user_id` column: ownership is the file. The signed-in user is recorded in `sync_state`.
3. **Every user action is one transaction** that changes the domain rows and the unit's `outbox` row together, so
   a confirmed change is never lost and never missed by sync (NFR-01, sync-architecture §3.2).
4. **Rules live in the shared domain package.** The device database enforces structure (keys, cascades, enums,
   one workout in progress); value rules (BR-LOG-07 and others) are checked by the TypeScript domain package
   before writing, and again by the server.
5. **Structure is enforced only inside a unit.** Members reference their root with `ON DELETE CASCADE`; references
   *between* units (to exercises, programs, program workouts) have no foreign key, because pull pages and the
   catalog feed may deliver a workout before the custom or built-in exercise it uses (§3.4).

---

## 2. Storage conventions

| Server type | Device type | Example | Notes |
|---|---|---|---|
| `uuid` | `TEXT` (canonical lower-case string) | `id` | IDs are created on the device (UUIDv7) and never change (BR-SYNC-01). |
| `timestamptz` | `INTEGER` milliseconds since the Unix epoch, UTC | `started_at` | Drizzle `mode: 'timestamp_ms'`. Offsets stay in `utc_offset_minutes`. |
| `date` | `TEXT` `YYYY-MM-DD` | `entry_date` (R2) | Local calendar date. |
| `numeric(7,3)` weight in kg | `INTEGER` grams | `weight_g` | Exact; volumes and record comparisons use integer arithmetic. Converted to kg at the sync boundary. |
| `numeric(9,2)` distance in m | `INTEGER` centimetres | `distance_cm` | Exact. |
| `numeric(3,1)` RPE | `REAL` | `rpe` | Halves are exact in binary floating point. |
| `numeric(6,2)` lengths in cm (R2) | `REAL` | `waist_cm` | Only displayed and charted; never compared for equality. |
| `boolean` | `INTEGER` 0/1 | `unilateral` | Drizzle `mode: 'boolean'`. |
| `text` enumeration | `TEXT` with `CHECK` | `set_type` | Same `lower_snake_case` values as the server and API. |
| `jsonb` | `TEXT` JSON | `payload` | Only in local-only tables. |

Connection settings, applied at every open: `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`,
`PRAGMA synchronous = FULL` (a committed set must survive a power loss, NFR-01; the cost per commit stays well
inside the 100 ms budget of NFR-02), `PRAGMA busy_timeout = 5000`.

Ordered children use the same `position` integers as the server (1..n per parent, unique per parent). Reordering
rewrites the siblings' positions in one transaction; the unique index is created on `(parent_id, position)` and
the domain package writes new positions through a temporary offset to avoid transient duplicates.

---

## 3. Tables

### 3.1 Mirrored sync-unit tables

Columns are the server's columns (schema.md §4) minus `user_id`, `version`, `created_at` and `updated_at` (the
version lives in `sync_unit_meta`), with the type mapping of §2. Device-only additions are listed.

| Table | Unit | Device-only columns and differences | Indexes (query served) |
|---|---|---|---|
| `preferences` | `preferences` | – | – |
| `exercise` | `custom_exercise`; built-in rows from the catalog feed | `search_key TEXT` (normalized `name`, custom only); `name_key TEXT` (Unicode lower case of `name`, custom only, because SQLite's `lower()` folds ASCII only); `catalog_seq` kept for built-ins | `ix_exercise_kind_archived (kind, archived_at)` library list; `uq_exercise_custom_name` on `(name_key) WHERE kind = 'custom' AND archived_at IS NULL` (BR-EX-05) |
| `exercise_translation` | catalog | `search_key TEXT` (normalized `name`) | `ix_exercise_translation_locale (locale, search_key)` search in the UI language |
| `exercise_secondary_muscle`, `exercise_equipment` | custom exercise or catalog | – | `(muscle)`, `(equipment)` filters (EXER-01) |
| `exercise_media` | catalog | – (local files tracked in `media_cache`, §5) | `(exercise_id, position)` |
| `exercise_source` | catalog | – | – |
| `exercise_note` | `exercise_note` | – | `uq_exercise_note_exercise (exercise_id)` (one note per exercise) |
| `program`, `program_week`, `program_workout`, `planned_exercise`, `planned_set` | `program` | – | `(program_id)` on members for snapshots; `(parent_id, position)` unique |
| `training_state`, `program_position` | `training_state` | – | – |
| `skipped_entry` | `skipped_entry` | – | `ix_skipped_entry_history (skipped_at)` history list |
| `workout` | `workout` (finished only) | `status` (`in_progress`, `finished`); `finished_at` nullable; `last_activity_at` | `uq_workout_in_progress` partial unique (BR-LOG-01); `ix_workout_history (status, started_at)` history list |
| `workout_exercise` | `workout` | – | `ix_workout_exercise_exercise (exercise_id, workout_started_at)` previous performance (BR-LOG-09) and records |
| `workout_set` | `workout` | `done INTEGER` (0/1); value columns nullable while not done; `weight_g`, `distance_cm` | `(workout_exercise_id, position)` unique; `(workout_id)` |
| `body_entry` (R2) | `body_entry` | – | `(entry_date, recorded_at)` charts |

Reference tables `muscle` and `equipment` hold the codes and display order only (labels come from the app's
translation files); they are seeded by the device migrations.

**Search.** `search_key` is the name in lower case with diacritics removed (Unicode NFD, combining marks
stripped), computed by the domain package whenever a name is written. Search is
`search_key LIKE '%' || :term || '%'` over the active built-in translations in the UI language (falling back to
English) and the custom exercises. The library has on the order of a thousand rows, so a scan takes a few
milliseconds and a full-text index is not needed; the server's `f_search_key` produces the same keys, checked by
shared test vectors.

### 3.2 Sync bookkeeping tables

These implement sync-architecture §3.1. They exist only on the device.

| Table | Columns | Key | Purpose |
|---|---|---|---|
| `outbox` | `unit_type`, `unit_id`, `operation` (`upsert`, `delete`), `base_version` (nullable for new units), `local_rev`, `sent_rev`, `change_id`, `batch_id`, `status` (`pending`, `in_flight`, `blocked`), `attempt_count`, `last_error_code`, `blocked_reason`, `recovery` (0/1), `created_at`, `updated_at` | `(unit_type, unit_id)` | One row per changed unit (coalescing). `sent_rev` is the `local_rev` included in the in-flight batch: if `local_rev > sent_rev` when the result arrives, the row returns to `pending` (edited during flight). `recovery` marks re-uploads after a server restore (sync-architecture §9.2). |
| `sync_unit_meta` | `unit_type`, `unit_id`, `version`, `deleted` | `(unit_type, unit_id)` | Last known server version of each unit: base version for the next push and echo suppression on pull. |
| `local_tombstone` | `unit_type`, `unit_id`, `version`, `deleted_at` | `(unit_type, unit_id)` | Deletions kept 90 days so they can be re-sent after a server restore. |
| `sync_state` | `id` (always 1), `user_id`, `device_id`, `cursor`, `catalog_cursor`, `epoch`, `status`, `last_success_at`, `next_retry_at`, `backoff_step`, `resync_required` (0/1), `last_error_code` | `id` | Scheduler state and the sync status shown to the user (SYNC-04). |

Indexes: `outbox (status, unit_type)` to build batches in push-rank order. The push rank is derived from
`unit_type` in code (sync-architecture §2.1), not stored.

### 3.3 Example: Drizzle definition

The schema is written in TypeScript in the app (`app/src/db/schema/`), and Drizzle Kit generates the SQL
migrations from it. The workout tables illustrate the style:

```ts
import { sql } from 'drizzle-orm';
import { check, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const workout = sqliteTable('workout', {
  id: text('id').primaryKey(),
  status: text('status', { enum: ['in_progress', 'finished'] }).notNull(),
  name: text('name').notNull(),
  startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
  finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
  lastActivityAt: integer('last_activity_at', { mode: 'timestamp_ms' }).notNull(),
  utcOffsetMinutes: integer('utc_offset_minutes').notNull(),
  autoFinished: integer('auto_finished', { mode: 'boolean' }).notNull().default(false),
  note: text('note'),
  programId: text('program_id'),                    // weak reference, no foreign key
  programWorkoutId: text('program_workout_id'),     // weak reference, no foreign key
  programNameSnapshot: text('program_name_snapshot'),
  defaultRestSeconds: integer('default_rest_seconds'),
}, (t) => [
  check('ck_workout_status', sql`${t.status} IN ('in_progress', 'finished')`),
  check('ck_workout_finished', sql`(${t.status} = 'finished') = (${t.finishedAt} IS NOT NULL)`),
  uniqueIndex('uq_workout_in_progress').on(t.status).where(sql`${t.status} = 'in_progress'`),
  index('ix_workout_history').on(t.status, t.startedAt),
]);

export const workoutSet = sqliteTable('workout_set', {
  id: text('id').primaryKey(),
  workoutExerciseId: text('workout_exercise_id').notNull()
    .references(() => workoutExercise.id, { onDelete: 'cascade' }),
  workoutId: text('workout_id').notNull().references(() => workout.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  setType: text('set_type', { enum: ['warm_up', 'working', 'drop'] }).notNull(),
  done: integer('done', { mode: 'boolean' }).notNull().default(false),
  doneAt: integer('done_at', { mode: 'timestamp_ms' }),
  toFailure: integer('to_failure', { mode: 'boolean' }).notNull().default(false),
  rpe: real('rpe'),
  weightG: integer('weight_g'),
  reps: integer('reps'),
  repsLeft: integer('reps_left'),
  repsRight: integer('reps_right'),
  durationS: integer('duration_s'),
  durationLeftS: integer('duration_left_s'),
  durationRightS: integer('duration_right_s'),
  distanceCm: integer('distance_cm'),
  targetRepsMin: integer('target_reps_min'),
  targetRepsMax: integer('target_reps_max'),
  targetWeightG: integer('target_weight_g'),
  targetRpe: real('target_rpe'),
  targetDurationS: integer('target_duration_s'),
  targetDistanceCm: integer('target_distance_cm'),
}, (t) => [
  check('ck_workout_set_type', sql`${t.setType} IN ('warm_up', 'working', 'drop')`),
  uniqueIndex('uq_workout_set_position').on(t.workoutExerciseId, t.position),
  index('ix_workout_set_workout').on(t.workoutId),
]);
```

The server's `tracking_type` and `unilateral` copies on sets are not needed on the device: the set's exercise is
one join away, and the domain package validates set values against it.

### 3.4 References and foreign keys

| Reference | Device foreign key | Reason |
|---|---|---|
| Member → parent within a unit (week → program, set → workout exercise, position → training state) | Yes, `ON DELETE CASCADE` | Deleting or replacing a unit removes its members. A snapshot from a pull is applied as "delete root, insert root and members" in one transaction. |
| Anything → `exercise` | No | A full resynchronization delivers units in `seq` order, so a program can arrive before a custom exercise that was edited later, and the catalog feed may run after the pull. Readers show "Unknown exercise" until the exercise arrives; the server guarantees the exercise exists. |
| Workout, skipped entry, position → program or program workout | No | Weak by design (INV-SYNC-04, BR-PROG-08). |
| Exercise → muscle, equipment | No | Unknown codes from a newer server are shown under "Other" until the app is updated. |

---

## 4. The in-progress workout

The workout being logged lives in the same tables as finished workouts, with `status = 'in_progress'`
(BR-SYNC-09, sync-architecture §3.3):

- **At most one.** The partial unique index `uq_workout_in_progress` makes a second in-progress workout impossible
  (BR-LOG-01, INV-LOG-01).
- **Never uploaded.** Starting and editing it writes no `outbox` row, and snapshot building skips in-progress
  workouts. Pulled changes never touch it: its ID is new and unknown to the server.
- **Saved at every change.** Every set edit, set completion, reorder or note is one transaction that also sets
  `last_activity_at` (LOG-09, NFR-01). After a crash or reboot the app finds the row and reopens the workout
  screen (UC-23).
- **Sets while logging.** `done = 0` sets may have empty or partial values (pre-filled values per BR-LOG-02,
  BR-LOG-09); the domain package requires complete, valid values (BR-LOG-07) only to mark a set done.
- **Finish** (UC-17) is one transaction: delete undone sets and empty exercises (BR-LOG-08), set `finished_at` and
  `status = 'finished'`, advance the program position in `training_state` (BR-PROG-05, 06), insert `outbox` rows
  for `workout` and `training_state`, update the derived caches (§6), clear `rest_timer`. Then a sync is triggered
  (BR-SYNC-08).
- **Discard** (UC-18) deletes the workout (members cascade) and the timer; nothing was ever queued, so nothing is
  sent, and the position is unchanged (BR-LOG-05).
- **Auto-finish** (BR-LOG-12) is checked when the app starts or returns to the foreground: if `now − started_at`
  exceeds the period in `preferences`, the finish transaction runs with `finished_at = last_activity_at` and
  `auto_finished = 1`, or the discard transaction if no set is done; an `app_notice` row tells the user.

### 4.1 Rest timer state

| Table | Columns | Purpose |
|---|---|---|
| `rest_timer` | `id` (always 1), `workout_id`, `workout_exercise_id`, `duration_s`, `status` (`running`, `paused`), `ends_at` (running), `remaining_ms` (paused), `notification_id` | Restores the timer after the app is killed and cancels the scheduled notification when the workout ends (BR-TIMER-01, 02, 04). Wall-clock times here only drive the local countdown; they never take part in sync. |

---

## 5. Local-only tables

| Table | Columns | Purpose | Release |
|---|---|---|---|
| `device_setting` | `key` (primary key), `value` (JSON text), `updated_at` | Settings that belong to this phone, not the account: theme (system, light, dark), keep screen on, timer sound and vibration, whether the notification and battery-optimization explanations were shown (BR-TIMER-03). | R1 |
| `app_notice` | `id`, `kind` (`auto_finished`, `conflict_copy_created`, `sync_blocked`, `session_expired`), `payload` (JSON), `created_at`, `seen_at` | Notices shown the next time the user opens the app (UC-23, AC-SYNC-03-1). | R1 |
| `media_cache` | `object_key` (primary key), `local_uri`, `byte_size`, `last_used_at` | Exercise images downloaded on first view (sync-architecture §5.6), evicted least-recently-used above a size cap. | R1 |
| `progress_photo` | `id`, `taken_on` (date), `taken_at`, `utc_offset_minutes`, `file_uri` (app-private storage), `body_entry_id` (weak), `note`, `created_at` | Progress photos (BODY-04): never synchronized, uploaded or exported. | R2 |

Progress photos exist only on this phone. Because signing out deletes all local data (BR-ACC-06), the sign-out
dialog of R2 states how many photos will be deleted and offers to save them to the phone's gallery first.

---

## 6. Derived caches

Two tables hold values derived from finished workouts so that the history list, the records screen and the PR
badge are instant (NFR-02). They are never synchronized, never exported, and can be dropped and rebuilt from the
workout tables at any time.

| Table | Columns | Used by |
|---|---|---|
| `exercise_record_cache` | `exercise_id`, `metric` (`max_weight`, `rep_pr`, `e1rm`, `session_volume`), `rep_count` (1–12 for `rep_pr`, 0 otherwise), `value_g`, `workout_id`, `set_id`, `achieved_at`; key `(exercise_id, metric, rep_count)` | Records screen (STAT-01, UC-21); the best values a set must beat for the PR badge (BR-PR-09) |
| `workout_summary_cache` | `workout_id` (key), `duration_s`, `volume_g_reps`, `set_count`, `pr_count`, `computed_at` | History list and Today's "Recent" (LOG-12): volume and PR count per workout |

**Maintenance.** When a finished workout is created, edited or deleted, locally or by a pull, the records service
recomputes, in the same transaction, the records of each exercise the workout contains (before and after the
change) and the `pr_count` of the workouts containing those exercises that started at or after the changed
workout. The computation is the shared implementation of BR-PR-01..09, the same rules as the server query
(schema.md §5.5). A `records_cache_version` value in `device_setting` lets an app update with a changed algorithm
drop and rebuild the caches in the background.

---

## 7. Sign-out and account switch

Sign-out (UC-04) is refused while a workout is in progress and warns when `outbox` is not empty (BR-ACC-06). It
revokes the session, closes the database, deletes the database file (with its WAL files) and the progress photo
files, and clears secure storage. Signing in as a different user after an expired session requires the same wipe
first. The next sign-in creates a new file with a new `device_id` and runs the initial catalog download and pull.

---

## 8. Device migrations

- **Generated and bundled.** Drizzle Kit generates SQL migrations from the TypeScript schema; they are bundled in
  the app and recorded in Drizzle's migrations table, so each runs once.
- **Run before any screen.** At start-up the app opens the database, applies pending migrations, and only then
  renders data. A splash state covers the few milliseconds this takes.
- **Safe on failure.** Before the first pending migration the app copies the database with `VACUUM INTO` to a
  backup file; each migration runs in a transaction; if one fails, the app restores the copy, reports the error
  (crash reporting) and shows an "update could not be applied" screen instead of opening with a broken schema
  (sync-architecture §10.1). The copy is deleted after a successful run.
- **Never lose pending work.** Migrations must keep `outbox`, `sync_unit_meta`, `local_tombstone` and the
  in-progress workout. SQLite's limited `ALTER TABLE` is handled the standard way (create the new table, copy,
  drop, rename) inside the migration transaction, with `PRAGMA foreign_keys = OFF` around it and
  `PRAGMA foreign_key_check` before commit.
- **Caches are disposable.** Derived caches are dropped and rebuilt rather than migrated.
- **New server data.** When a release adds a field that the server already holds (for example a new optional
  column from the web app), its migration sets `sync_state.resync_required = 1`; the next sync then pulls from
  cursor 0, which refreshes every unit without touching units with pending changes (sync-architecture §9.1).
- **Snapshot schema version.** Pushes declare the snapshot schema version the app was built with
  (sync-architecture §10.2); a device migration that changes a snapshot's shape bumps it.
- **Tested in CI.** For every released local schema version, a fixture database with representative data, a
  non-empty outbox and an in-progress workout is upgraded to the current schema and checked.
