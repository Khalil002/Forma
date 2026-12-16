# Forma: Data integrity

This document states where each business rule and domain invariant is enforced (database, application, or both),
what happens to related data when something is deleted, how long deletion markers and logs are kept, how derived
data (personal records) is produced, and which transactions and isolation levels protect concurrent changes.

Rule IDs (`BR-…`) refer to the [business rules catalog](../02-specification/business-rules.md), invariant IDs
(`INV-…`) to the [domain model §5](../03-analysis/domain-model.md#5-domain-invariants). Table and constraint names
refer to [schema.md](schema.md) and [migrations/V1__baseline.sql](migrations/V1__baseline.sql).

---

## 1. Enforcement layers

| Layer | Enforces | Why there |
|---|---|---|
| **Domain model** (Java on the server, the shared TypeScript rules package on the device, verified by the same test vectors, ADR-0011) | Every rule. It is the first and complete line: a change that breaks a rule is refused before it is written, with a stable error code the client can show. | Rules must hold offline on the device (NFR-06) and give meaningful errors; many rules span rows, units or time. |
| **Database constraints** (keys, CHECKs, deferred foreign keys, triggers) | Rules that are local to a row or a key and whose violation would corrupt stored data: ownership, aggregate structure, value ranges, set shape, uniqueness, the exercise lock. | Defence in depth against defects, scripts, migrations and future code paths (R3 web, R4 admin tools) that might bypass a check. |
| **Application only** | Rules about sequences, time, external state or other units: program position, auto-finish, session expiry, rate limits, conflict policies, derived records. | Not expressible as row constraints, or would need cross-unit triggers that make sync ordering fragile. |

**Constraint violations during sync.** Each unit of a push batch is applied inside a savepoint. After applying it,
the handler runs `SET CONSTRAINTS ALL IMMEDIATE` (which also checks the deferred foreign keys written so far) and
then `SET CONSTRAINTS ALL DEFERRED`. If the database refuses the unit, the transaction rolls back to the savepoint,
the unit gets the outcome `rejected` with the code `constraint_violation`, its snapshot goes to `sync_log`, and the
rest of the batch continues (sync-architecture §5.3). A violation at this level means the domain validation missed
something, so it is also logged as an error. Only infrastructure failures roll back the whole batch.

---

## 2. Business rules

"DB" lists the database mechanism; "App" the application responsibility. **Both** means the database is a backstop
for a rule the application checks first.

### 2.1 Accounts

| Rule | Enforced by | DB | App |
|---|---|---|---|
| BR-ACC-01 Credentials | Both | `uq_app_user_email` on `lower(email)` (case-insensitive uniqueness); `ck_app_user_email` length | Email syntax; password length 8–128 and breached-password list; Argon2id hashing |
| BR-ACC-02 Registration defaults | App | `preferences` columns and CHECKs | Region and language defaults |
| BR-ACC-03 Sessions | Both | `auth_session.expires_at`, `revoked_at`; refresh tokens stored as hashes, unique | 30-day sliding expiry, rotation, reuse detection, per-request session check |
| BR-ACC-04 Sign-in lockout | App | `sign_in_throttle` persists the counter across restarts | Count failures in the 15-minute window; refuse while `locked_until` is in the future |
| BR-ACC-05 Password reset | Both | Token hash unique; `used_at` makes a token single-use | 1-hour expiry; identical response for unknown emails; new hash and revocation of all sessions in one transaction |
| BR-ACC-06 Sign-out wipes local data | App (device) | – | [device-schema.md §7](device-schema.md#7-sign-out-and-account-switch) |
| BR-ACC-07 Email verification | Both | `ck_app_user_verified` (active ⇔ verified) | 24-hour expiry, resend at most once per minute, newest token only (`invalidated_at`) |

### 2.2 Exercises

| Rule | Enforced by | DB | App |
|---|---|---|---|
| BR-EX-01 Tracking type and unilateral locked once used | Both | `fk_workout_exercise_exercise` on `(exercise_id, tracking_type, unilateral)` refuses changing them while any workout references the exercise | Locks the fields in the UI; a pushed change is `rejected` with `exercise_tracking_type_locked` |
| BR-EX-02 Archive hides, history keeps | Both | `archived_at`; references stay valid; `uq_exercise_custom_name` ignores archived rows | Library and pickers filter `archived_at IS NULL`; history, programs and records do not |
| BR-EX-03 Edits apply everywhere | Schema shape | Workouts and programs store the exercise ID, never a copy of its name | – |
| BR-EX-04 Personal note and program note | Both | `uq_exercise_note_user_exercise`; `planned_exercise.program_note`, `workout_exercise.program_note_snapshot` | Display order |
| BR-EX-05 Custom name 1–80, unique ignoring case among active | Both | `ck_exercise_name`; partial unique index `uq_exercise_custom_name` | Check on create, rename and restore; offline duplicates from two devices are renamed "Name (2)" by the server when the later one arrives (sync-architecture §6.2) |

### 2.3 Programs

| Rule | Enforced by | DB | App |
|---|---|---|---|
| BR-PROG-01, BR-LOG-02 Workout and program independent | Schema shape | Workouts copy what they need; no foreign key from workout data to program data | Copy at start |
| BR-PROG-02 One active program, positions kept | Both | One `training_state` per user (`uq_training_state_user`) with a single `active_program_id`; one `program_position` per program | Activation logic |
| BR-PROG-03..06, 09, 10 Next workout and position | Both | `ck_program_position_next` (at a program workout or complete) | Sequence computation, advance on finish or skip, fallback index, completion and wrap-around |
| BR-PROG-07 Rest time | Both | `ck_planned_exercise_rest` | Effective rest time copied into the workout |
| BR-PROG-08 Delete program keeps workouts | Schema shape | Workout and skipped-entry program links are weak (no foreign key) with required name snapshots (`ck_workout_program_link`) | §4.2 |

### 2.4 Logging

| Rule | Enforced by | DB | App |
|---|---|---|---|
| BR-LOG-01 One workout in progress | Device DB + App | Device: partial unique index on the in-progress status (device-schema §4) | Start flow |
| BR-LOG-03 Link to planned exercise | App | `workout_exercise.planned_exercise_id` (weak) | Set only when copied from the plan |
| BR-LOG-07 Value ranges and steps | Both | `ck_workout_set_*`, `ck_planned_set_*`, `f_is_valid_weight_kg`, `f_is_valid_rpe`; `ck_workout_set_values` requires exactly the tracking type's values | Same checks in the shared rules package, including the lb-to-kg conversion |
| BR-LOG-08 Undone sets removed at finish | Both | Server sets must have all required values (`ck_workout_set_values`), so an undone set cannot be stored | Removes undone sets and empty exercises at finish; refuses a finished workout without exercises |
| BR-LOG-09 Previous performance | Query | `ix_workout_exercise_user_exercise` | [schema.md §5.4](schema.md#54-previous-performance-br-log-09) |
| BR-LOG-10 Workout name | Both | `ck_workout_name` (not blank) | Default names |
| BR-LOG-11 UTC plus offset | Both | `timestamptz`; `ck_workout_offset` | Captures the device offset |
| BR-LOG-12 Auto-finish | App (device) | `workout.auto_finished` | Device check at start-up and foreground |

### 2.5 Records, ownership and sync

| Rule | Enforced by | DB | App |
|---|---|---|---|
| BR-PR-01..09 Records | Derived | Indexes for the derivation query | §6 |
| BR-OWN-01 One owner | DB | `user_id NOT NULL` on every user row; composite member keys | Owner taken from the token only |
| BR-OWN-02 Copies are independent | Both | Copies get new IDs; provenance columns are weak references | Copy services |
| BR-OWN-03 Built-in exercises never deleted while referenced | DB | `NO ACTION` foreign keys to `exercise`; built-in rows have no owner (`ck_exercise_kind_shape`) | Importer archives instead of deleting |
| BR-OWN-04 Canonical units | DB | Column units in names and types (`*_kg`, `*_m`, `*_s`, `*_cm`) | Conversion only for display |
| BR-OWN-05 Account deletion | Both | `ON DELETE CASCADE` from `app_user`; `SET NULL` for public programs (R3) | §4.1 |
| BR-OWN-07 Admins see aggregates only | App | – | Authorization; admin queries return counts |
| BR-SYNC-01 Device IDs, no duplicates | DB | Primary keys on device-generated IDs; `sync_batch`, `sync_change.last_change_id` | Idempotent push |
| BR-SYNC-02 Server versions | Both | `version` columns; `user_sync_state` sequence and row lock | Version comparison |
| BR-SYNC-03 Conflict policies | App | `sync_log`; `program.origin`, `conflict_of_program_id` | Policies per unit type |
| BR-SYNC-04 Edit beats delete | App | Tombstone row in `sync_change` | Restore from the device snapshot |
| BR-SYNC-05 Tombstones | Both | `sync_change.deleted`, `device.last_ack_seq`, `user_sync_state.purge_horizon_seq` | §5 |
| BR-SYNC-06 Atomic batches | DB | One transaction per batch | §8 |
| BR-SYNC-09 Unit boundaries | Schema shape | Root and member tables per unit (schema.md §3.1) | Snapshot builders |

---

## 3. Domain invariants

| Invariant | Enforced by | Mechanism |
|---|---|---|
| INV-OWN-01 One owner, members share it | DB + App | `user_id` everywhere; composite foreign keys `(parent_id, root_id, user_id)` |
| INV-OWN-02 Built-in: no owner, has source; custom: owner, no source | DB | `ck_exercise_kind_shape`; `fk_exercise_source` |
| INV-OWN-03 Only built-in or own exercises referenced | DB + App | Trigger `f_check_exercise_reference` on `planned_exercise`, `workout_exercise`, `exercise_note` |
| INV-OWN-04 Shared programs are new aggregates | App | New IDs on copy; only weak provenance columns |
| INV-OWN-05 Canonical units | DB | Column types and ranges |
| INV-EX-01 Locked fields | DB + App | `fk_workout_exercise_exercise` |
| INV-EX-02 Never hard-deleted while referenced | DB | `NO ACTION` foreign keys to `exercise` |
| INV-EX-03 Custom name rule | DB + App | `ck_exercise_name`, `uq_exercise_custom_name`; server-side suffix on sync collisions |
| INV-EX-04 One note per user and exercise | DB | `uq_exercise_note_user_exercise`; deterministic note ID |
| INV-EX-05 No unilateral distance + duration | DB | `ck_exercise_unilateral`; `ck_workout_set_values` |
| INV-PROG-01 At least one week; contiguous order | App + DB | Positions unique and ≥ 1 in the database; "at least one week" and "no holes" checked by the aggregate |
| INV-PROG-02 Targets allowed by tracking type and in range | App + DB | Ranges and `min ≤ max` in `ck_planned_set_*`; target–tracking-type compatibility in the application |
| INV-PROG-03 Effective rest | DB + App | `ck_planned_exercise_rest` |
| INV-PROG-04 One active program among existing ones | DB + App | Single `active_program_id`; cleared when the program is deleted (§4.2); readers tolerate a dangling ID |
| INV-PROG-05 Position at a program workout or complete | DB + App | `ck_program_position_next`; "repeating is never complete" in the application |
| INV-PROG-06 Position changes only by defined events | App | Program progress service |
| INV-PROG-07 Conflict copy never active | App | Copies are created without a position or activation |
| INV-LOG-01 One in progress, device only | Device DB | Device partial unique index; server stores finished workouts only (`finished_at NOT NULL`) |
| INV-LOG-02 Workout and program independent | Schema shape | No foreign keys between them |
| INV-LOG-03 Planned link only when copied | App | – |
| INV-LOG-04 Done set values | DB + App | `ck_workout_set_values` and range CHECKs |
| INV-LOG-05 Finished workout content | App + DB | DB: every stored set is a valid done set; App: no empty exercises, at least one done set |
| INV-LOG-06 `started_at ≤ finished_at` | DB | `ck_workout_times` |
| INV-LOG-07 Auto-finish time = last activity | App (device) | – |
| INV-LOG-08 Set fields match the exercise | DB | Set `tracking_type`/`unilateral` tied to the workout exercise by `fk_workout_set_workout_exercise`, and to the exercise by `fk_workout_exercise_exercise` |
| INV-PR-01, 02 Records derived | Query | §6 |
| INV-SYNC-01 IDs forever, idempotent | DB + App | Primary keys; `sync_batch`; `last_change_id` |
| INV-SYNC-02 Versions only increase, server-assigned | DB + App | Per-user sequence under row lock; `ck_*_version` positive |
| INV-SYNC-03 Batch atomic | DB | Transaction (§8.1) |
| INV-SYNC-04 Cross-unit references are weak | Schema shape | No foreign keys between units except to `exercise` |
| INV-SYNC-05 Tombstones kept long enough | Job | §5 |
| INV-SYNC-06 Nothing lost silently | App + DB | Conflict copy or `sync_log` row for every losing version |

---

## 4. Deletion and cascade semantics

### 4.1 Account deletion (R3, BR-OWN-05)

`DELETE /me` runs one transaction:

1. Lock `user_sync_state` for the user (`FOR UPDATE`), so an in-flight push finishes first and no new one starts.
2. Delete the `app_user` row. Foreign keys cascade to every owned row: preferences, consent, throttle, tokens,
   devices, sessions and refresh tokens, custom exercises with their muscles and equipment, notes, programs and
   all members, training state and positions, skipped entries, workouts and all members, change feed, batch
   records, sync log, idempotency records, and from R2 on body entries, R3 profile, roles, likes and exports, R4
   applications, links and deliveries received, R5 follows, R6 subscriptions and entitlements.
3. Rows that belong to other people keep existing with the reference set to NULL: public programs (shown by
   "Deleted user", likes kept), reports filed, decisions recorded, programs delivered by this user as a trainer.
   Copies others made of this user's programs or exercises are independent rows and are not touched (BR-OWN-02).
4. Commit. The session cache is invalidated, so every token of the account stops working immediately.

Exercise references are deferred foreign keys (schema.md §3.3), so the cascade succeeds although programs,
workouts and the custom exercises they use are deleted in the same statement. Export files in object storage are
deleted by the same service after commit. Backups that still contain the account expire within 30 days. Removal
of unverified accounts after 7 days uses the same deletion.

### 4.2 Program deletion (BR-PROG-08, BR-PROG-09)

Deleting a program deletes its rows (members cascade) and turns its `sync_change` row into a tombstone. Nothing
else references the program by foreign key:

- Workouts and skipped entries keep their weak `program_id` / `program_workout_id` and the name snapshots, so
  history still shows the program and program workout names.
- The `training_state` unit is changed in the same transaction by the program-deletion use case (device or R3
  web): `active_program_id` is cleared if it was this program and its `program_position` row is removed; the
  training state gets a new version. Readers still tolerate a dangling reference that arrives from an older device.
- Conflict copies of the program are independent programs and stay.

Deleting a single program workout inside a program is an edit of the program unit; the position follows
BR-PROG-09 through the stored sequence index.

### 4.3 Other deletions

| What | Effect |
|---|---|
| Finished workout (LOG-13) | Rows deleted with their members; tombstone. Records change on the next read (BR-PR-08). The program position does not move back (INV-PROG-06). If it was the last workout using a custom exercise, the BR-EX-01 lock is released. |
| Skipped entry | Row deleted; tombstone; position unchanged (BR-PROG-04). |
| Personal note | Row deleted; tombstone. Saving an empty note is a deletion. |
| Custom exercise | Never deleted: archived (`archived_at`) and restorable (BR-EX-02). A pushed `delete` for a custom exercise is `rejected`. Only account deletion removes custom exercises. |
| Built-in exercise | Archived by the importer when a source withdraws it; a physical delete is refused by the foreign keys while any program, workout or note uses it (BR-OWN-03). |
| Preferences, training state | Never deleted while the account exists. |
| Device | Removed 30 days after its last session expired or was revoked; its sessions and refresh tokens cascade. |

---

## 5. Tombstones and retention

### 5.1 Tombstones (BR-SYNC-05)

A tombstone is the `sync_change` row of a deleted unit (`deleted = true`, with the `seq` of the deletion). It is
purged by the nightly job when **both** hold:

- it is older than 90 days (`changed_at`), and
- every active device of the user has pulled past it: `seq ≤ min(device.last_ack_seq)` over the user's Android
  devices with a non-revoked, unexpired session. Web clients (R3) do not pull the change feed and are not counted.

The job then raises `user_sync_state.purge_horizon_seq` to the highest purged `seq`. A device that returns with a
cursor below the horizon (its session had expired, so it was not counted) receives `resetRequired` and performs a
full resynchronization (sync-architecture §9.1). The purge statement is shown for all users; the job runs it
restricted to batches of user IDs, each in its own short transaction:

```sql
WITH active_cursor AS (
    SELECT d.user_id, min(d.last_ack_seq) AS min_ack
    FROM device d
    WHERE d.platform = 'android'
      AND EXISTS (SELECT 1 FROM auth_session s
                  WHERE s.user_id = d.user_id AND s.device_id = d.id
                    AND s.revoked_at IS NULL AND s.expires_at > now())
    GROUP BY d.user_id),
purged AS (
    DELETE FROM sync_change c
    WHERE c.deleted
      AND c.changed_at < now() - interval '90 days'
      AND c.seq <= coalesce((SELECT a.min_ack FROM active_cursor a WHERE a.user_id = c.user_id), c.seq)
    RETURNING c.user_id, c.seq)
UPDATE user_sync_state u
SET purge_horizon_seq = greatest(u.purge_horizon_seq, p.max_seq)
FROM (SELECT user_id, max(seq) AS max_seq FROM purged GROUP BY user_id) p
WHERE u.user_id = p.user_id;
```

A push that restores a tombstoned unit at the same moment updates the row (`deleted = false`, new `seq` and
`changed_at`); under `READ COMMITTED` the purge re-checks the row and no longer deletes it.

On the device, `local_tombstone` rows are kept 90 days for recovery after a server restore
(device-schema §3.2).

### 5.2 Retention jobs

All jobs run nightly at 03:00 (before the 03:30 backup), delete in chunks of a few thousand rows per transaction,
and report to the health monitor.

| Data | Kept | Rule |
|---|---|---|
| Tombstones (`sync_change` with `deleted`) | ≥ 90 days and until acknowledged | §5.1 (BR-SYNC-05) |
| `sync_log` | 90 days from `created_at` | SRS §6.2 |
| `sync_batch` | 7 days | sync-architecture §5.4; older retries are still recognized by `last_change_id` |
| `idempotency_record` | 24 hours | api-design §5.2 |
| Verification and reset tokens, registration tickets | Until 1 day after expiry | Expired tokens are useless; a day helps diagnose "link expired" reports |
| Sessions and refresh tokens | Until 30 days after expiry or revocation | Security inventory (security-architecture §10.1) |
| Devices | Until 30 days after their last session ended | Stops counting for tombstone purge as soon as the session ends |
| Unverified accounts | 7 days after registration | Frees mistyped or abandoned emails |
| `sign_in_throttle` | Reset after a successful sign-in or the window | – |
| Backups | ≤ 30 days | NFR-10, BR-OWN-05 |

---

## 6. Derived data: personal records

Records (BR-PR-01..09, STAT-01, STAT-02) are a pure function of finished workouts (INV-PR-01) and are never
synchronized.

- **Server (R3 web, R4 trainer views): computed on read**, with the query in [schema.md §5.5](schema.md#55-records-per-exercise-stat-01-br-pr-0108)
  and no stored table. Per exercise it reads one index range; for the all-exercises summary it aggregates the
  user's sets once. This avoids a cache that would have to be invalidated on every edit, delete and conflict of
  any workout (BR-PR-08).
- **If measurements before a release show the summary exceeding NFR-03** (p95 300 ms), the same query fills a
  cache table `exercise_record (user_id, exercise_id, metric, rep_count, value, workout_id, set_id)`, rebuilt for
  the affected (user, exercise) pairs in the same transaction as each workout write, and fully rebuildable from
  history at any time. No other design changes.
- **Device:** a rebuildable projection (`exercise_record_cache`, `workout_summary_cache`) keeps records, volume
  and PR counts ready for the history list and the PR badge during a workout; it is never synchronized and can be
  dropped and rebuilt ([device-schema.md §6](device-schema.md#6-derived-caches)).

The PR badge on a set during a workout (BR-PR-09) compares against the best values of all other finished workouts
plus earlier sets of the current one; ties are not records.

---

## 7. Versions, sequences and restore

- `user_sync_state.last_seq` is incremented inside the push transaction while the row is locked; every unit
  written takes the next value as its `version` and as `sync_change.seq`. Because a user's pushes are serialized,
  sequence numbers commit in order and a pull cursor can never skip a change (sync-architecture §4.1).
- The root `version` and `sync_change.seq` are written together by the sync module through the handler; an
  integration test and a nightly consistency query (`root.version <> sync_change.seq`) guard the duplication.
- `catalog_seq` is a PostgreSQL sequence used only by the importer, which runs alone under an advisory lock, so
  feed positions also become visible in order.
- **Restore from backup** (sync-architecture §9.2): after restoring, the runbook executes
  `UPDATE user_sync_state SET last_seq = last_seq + 1000000000, epoch = <new UUID>` so that every version issued
  after the restore is greater than any version a device saw before, and devices detect the new epoch.

---

## 8. Transactions and isolation

The application uses PostgreSQL's default `READ COMMITTED` isolation unless stated otherwise, with explicit row
locks where order matters. `SERIALIZABLE` is not used: the per-user lock already serializes every write to a
user's sync units, and serialization failures would add retries without benefit.

### 8.1 Sync push (BR-SYNC-06)

| Step | Statement | Purpose |
|---|---|---|
| 1 | Look up `sync_batch (user_id, batch_id)` | Replay a stored response without a transaction |
| 2 | `BEGIN` | One transaction per batch |
| 3 | `SELECT … FROM user_sync_state WHERE user_id = ? FOR UPDATE` | Serializes all pushes and R3 resource writes of the user; makes sequence numbers commit in order |
| 4 | Per unit, in push-rank order: `SAVEPOINT`; `SELECT … FROM sync_change … FOR UPDATE`; resolve; write rows; `SET CONSTRAINTS ALL IMMEDIATE`; `SET CONSTRAINTS ALL DEFERRED`; `RELEASE` | Owner check, conflict policy, version assignment; a constraint violation rejects only this unit (§1) |
| 5 | `INSERT INTO sync_batch …` | Idempotent replay of this response |
| 6 | `COMMIT` | All or nothing for the batch |

- `lock_timeout` of 5 s for the push transaction: a second push of the same user waits for the first instead of
  failing, but never hangs; on timeout the device retries with backoff.
- Pushes of different users touch disjoint rows. They share only reads of `exercise` rows (foreign-key checks
  take `KEY SHARE` locks), which the importer updates only during its own short transactions.

### 8.2 Sync pull

The pull runs in a `REPEATABLE READ, READ ONLY` transaction: the change-feed page and the unit snapshots loaded
for it come from one database snapshot, so a unit modified by a concurrent push is never returned with a newer
snapshot under its older version. Updating `device.last_ack_seq` (the cursor the device sent) is a separate short
write before the read.

### 8.3 Other transactions

| Operation | Transaction |
|---|---|
| Registration (UC-01) | One transaction: `app_user`, `user_consent`, `preferences` (version 1), `user_sync_state`, its `sync_change` row, `device`, verification token, registration ticket. The verification email is sent after commit (event published after commit). |
| Sign-in (UC-02) | `sign_in_throttle` updated with a single atomic `UPDATE … RETURNING`; session, device and first refresh token created in one transaction. |
| Token refresh | The presented token row is locked `FOR UPDATE`, so two concurrent refreshes with the same token are ordered: one rotates, the other is handled by the grace rule or reuse detection. |
| Password reset confirm | New hash, token `used_at`, revocation of all sessions in one transaction (BR-ACC-05). |
| R3 resource writes (`PUT /programs/{id}` etc.) | Same as one unit of a push: user lock, savepoint not needed, version from the sequence. |
| Account deletion | §4.1. |
| Catalog import | Advisory lock; one transaction per exercise batch; touches `exercise` rows so `catalog_seq` advances. |
| Retention jobs | Chunks of a few thousand rows per transaction, never one long transaction. |

Connection settings for the API role: `statement_timeout = 5s` (longer for jobs and exports),
`idle_in_transaction_session_timeout = 30s`, and a HikariCP pool sized to the host (tech-stack §2.2).
