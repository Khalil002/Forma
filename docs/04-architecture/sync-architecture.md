# Forma: Sync architecture

This document specifies how the Android app and the server exchange changes: what is synchronized, how changes
are tracked on the device, the push and pull protocol, versioning, conflict handling, deletion markers, batching,
retries, local schema migrations, recovery and security. It implements requirements SYNC-01..04 and business rules
BR-SYNC-01..09, and use case UC-22.

Endpoint conventions are in [api-design.md](api-design.md); the decision to build a custom protocol is
[ADR-0003](adr/0003-custom-state-based-sync-protocol.md).

---

## 1. Principles

1. **The device's database is the source of truth for the UI.** Users never wait for sync (SYNC-01, NFR-02).
2. **The server is the only conflict resolver.** Devices send what they changed and which version it was based
   on; the server decides with the BR-SYNC rules and tells the device the outcome. No device clock is ever
   compared (BR-SYNC-02).
3. **State-based, per sync unit.** The device sends the full current snapshot of each changed **sync unit**
   (BR-SYNC-09), not a log of operations. A unit is small (a program, a workout, an exercise), so snapshots are
   cheap, idempotent and simple to reason about.
4. **Exactly-once effect.** IDs are created on the device (BR-SYNC-01), every push has a persisted batch ID and
   every unit change has a change ID, so any retry is harmless.
5. **Nothing is silently lost** (SYNC-03). Every overwritten server version is written to the sync log; every
   losing program version becomes a conflict copy; every rejected change is kept on the device and logged.

### 1.1 Rule traceability

| Rule | Mechanism | Section |
|---|---|---|
| BR-SYNC-01 Device-generated IDs, no duplicates | UUIDv7 created on the device; deterministic IDs for singleton units; batch ID and change ID idempotency | §2.2, §5.4 |
| BR-SYNC-02 Server versions; device clocks never decide | Per-user monotonic sequence assigns every unit version; push carries `baseVersion` | §4.1, §5 |
| BR-SYNC-03 Program: server keeps, conflict copy; workout and body: last-arriving wins with sync log | Conflict policy per unit type, applied in the push transaction | §6 |
| BR-SYNC-04 Edit beats delete | Edit-versus-delete matrix in every policy | §6.3 |
| BR-SYNC-05 Deletion markers until all devices synced and ≥ 90 days | Tombstones in the change feed; per-device acknowledged cursor; nightly purge; reset for stale devices | §7 |
| BR-SYNC-06 Batches, all or nothing, retried with increasing delays | One database transaction per batch; client backoff 30 s doubling to 15 min | §5, §8.3 |
| BR-SYNC-07 Workouts only conflict when a finished workout is edited in two places | Workouts enter the outbox only when finished | §3.3 |
| BR-SYNC-08 Sync triggers | Scheduler on foreground, connectivity, workout finish, 15-minute timer, manual | §8.1 |
| BR-SYNC-09 Unit of versioning; in-progress workout not uploaded | Sync unit catalogue | §2 |

---

## 2. Sync units

### 2.1 Unit catalogue

A **sync unit** is a group of records versioned, sent and resolved together. Its **root** carries the unit's ID
and version; its **members** are replaced as a whole with the root.

| Unit type | Root and members | Written by | Conflict policy | Push rank | Release |
|---|---|---|---|---|---|
| `preferences` | Weight unit, length unit, language, auto-finish period | Android, web | Last-arriving wins, logged | 1 | R1 |
| `custom_exercise` | Custom exercise (name, tracking type, unilateral flag, muscles, equipment, description, archived flag) | Android, web | Last-arriving wins, logged; name collision renamed | 1 | R1 |
| `exercise_note` | Personal note for one exercise | Android, web | Last-arriving wins, logged | 2 | R1 |
| `program` | Program, weeks, program workouts, planned exercises, planned sets | Android, web | Server keeps its version; conflict copy | 3 | R1 |
| `training_state` | Active program ID and, per program, the next program workout and completion flag | Android, web | Last-arriving wins, logged | 4 | R1 |
| `workout` | Finished workout, workout exercises, workout sets | Android (created), web (edits, R3) | Last-arriving wins, logged | 5 | R1 |
| `skipped_entry` | One skipped program workout with its date | Android | Create and delete only; edit beats delete | 5 | R1 |
| `body_entry` | One bodyweight or measurement entry | Android, web | Last-arriving wins, logged | 1 | R2 |

BR-SYNC-09 names programs, workouts, custom exercises, personal notes, preferences and body entries. Two further
units are needed for R1 data that the rule does not list: `training_state` holds the active program and program
positions (BR-PROG-02..06), and is kept separate from `program` so that finishing a workout never creates program
conflicts with edits made elsewhere; `skipped_entry` holds skips (BR-PROG-04). Both use the workout policy.

The built-in exercise library is not a user sync unit. It is read-only for users and arrives through its own
change feed (§5.6).

### 2.2 Identity of units

- Every unit root and member has a **UUIDv7** generated where it is created (BR-SYNC-01).
- Units that must exist at most once per user or per exercise use **deterministic UUIDv5 IDs**, so two offline
  devices that create "the same" unit produce the same ID and meet as a normal version conflict instead of a
  duplicate:
  - `preferences` and `training_state`: derived from the user ID and the unit type.
  - `exercise_note`: derived from the user ID and the exercise ID.
- Members keep their IDs across edits, so the server can update child rows in place and other units can refer to
  them (a workout exercise refers to the planned exercise it came from, BR-LOG-03).

### 2.3 References between units

- A workout, program or note refers to exercises (built-in or custom). These references are enforced on the
  server; the push rank guarantees that a custom exercise created offline is applied before the program or
  workout that uses it, in the same or an earlier batch.
- References from a workout to its program, program workout and planned exercise are **soft**: the workout keeps
  the IDs and the names it copied (BR-LOG-02, BR-PROG-08), and remains valid if the program is later edited or
  deleted.

---

## 3. Device design

### 3.1 Local sync tables

In addition to the domain tables (designed in Phase 5), the local database has:

| Table | Content | Purpose |
|---|---|---|
| `sync_unit_meta` | Unit type, unit ID, last known server version, deleted flag | Base version for the next push; echo suppression on pull |
| `outbox` | One row per changed unit: unit type, unit ID, operation (`upsert` or `delete`), base version, local revision, change ID, batch ID once assigned, attempt count, last error | The device's queue of pending changes; coalesced per unit |
| `local_tombstone` | Unit type, unit ID, version at deletion, deleted at | Re-sends deletions after a server restore (§9.2); kept 90 days |
| `sync_state` | Device ID, user ID, change-feed cursor, catalog cursor, server epoch, last successful sync, status, next retry time | Scheduler state and SYNC-04 status |

### 3.2 Change tracking: a coalescing outbox

Every user action is one SQLite transaction that changes the domain tables **and** upserts the outbox row for the
affected unit:

```
BEGIN
  write domain rows (e.g. edit a planned set)
  UPSERT outbox(unit_type='program', unit_id=P)
      operation   = 'upsert'
      base_version = sync_unit_meta.version of P   -- unchanged if the row already exists
      local_rev    = local_rev + 1
      change_id    = new UUID                       -- a new change replaces the pending one
COMMIT
```

- The outbox holds **one row per unit**, not one per keystroke: twenty edits to a program before the next sync
  produce one snapshot upload.
- Because the outbox row and the data change commit together, a confirmed change can never be missed by sync
  (NFR-01).
- Deleting a unit removes its domain rows, writes a `local_tombstone` and sets the outbox operation to `delete`.
  Deleting a unit that was never pushed simply removes its outbox row.
- Snapshots are built **at push time** from the current local rows, so the server always receives the newest
  state of the unit.

### 3.3 The in-progress workout

A workout in progress lives only on the device (BR-SYNC-09). It has no outbox row while in progress, so it is
never uploaded (AC-SYNC-02-4) and never conflicts (BR-SYNC-07). Finishing it (UC-17), or auto-finishing it
(BR-LOG-12), runs one transaction that applies BR-LOG-08, advances `training_state` (BR-PROG-05, 06), and adds
outbox rows for the `workout` and `training_state` units; then it triggers a sync (BR-SYNC-08). Discarding it
(UC-18) deletes it locally and nothing is ever sent.

### 3.4 Outbox entry lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: local change committed
    Pending --> Pending: further local edits
    Pending --> InFlight: included in a batch
    InFlight --> [*]: outcome applied and no edits during flight
    InFlight --> Pending: outcome applied but edited during flight
    InFlight --> InFlight: retry with the same batch ID
    InFlight --> Blocked: rejected by the server
    Blocked --> Pending: user edits the unit
    Blocked --> [*]: user discards the local version
```

`Blocked` entries are shown in the sync status screen with the reason, and the data stays on the device; the
server also stores the rejected snapshot in the sync log (§6.4).

---

## 4. Server design

### 4.1 Per-user change sequence

| Table | Content | Purpose |
|---|---|---|
| `user_sync_state` | User ID, `last_seq`, tombstone purge horizon, server epoch | Per-user monotonic counter; lock target that serializes a user's pushes |
| `sync_change` | User ID, unit type, unit ID, `seq`, deleted flag, last change ID, updated at | Change feed: one row per unit with its latest sequence number |
| `sync_batch` | User ID, batch ID, request hash, response, created at | Batch idempotency (kept 7 days) |
| `sync_log` | User ID, unit type, unit ID, replaced or rejected snapshot (`jsonb`), versions, reason, device ID, batch ID, created at | Recovery of losing versions (BR-SYNC-03), kept 90 days |
| `device` | Device ID, user ID, session, last acknowledged `seq`, last seen | Tombstone purge (BR-SYNC-05), session listing |

Every accepted change to a unit takes `seq = ++user_sync_state.last_seq` inside the push transaction and stores it
as the unit's **version** and in `sync_change.seq`. Consequences:

- Versions are assigned only by the server and are strictly increasing per user (BR-SYNC-02).
- The change feed for a user is `sync_change WHERE user_id = ? AND seq > :after ORDER BY seq`, served by one index.
- Because a push holds the lock on the user's `user_sync_state` row until it commits, sequence numbers become
  visible in order: a reader can never see `seq` 12 before 11 commits, so a cursor never skips a change.
- The feed is **state-based**: a unit changed ten times appears once, with its newest `seq`.

### 4.2 Module structure

The `sync` module owns the tables above and the protocol. Each data-owning module implements a handler port:

```java
public interface SyncUnitHandler<S extends UnitSnapshot> {
    UnitType type();
    ConflictPolicy policy();                       // SERVER_KEEPS_WITH_COPY or LAST_ARRIVAL_WINS
    Optional<S> load(UserId user, UnitId id);      // current server snapshot
    ValidationResult validate(UserId user, S snapshot);   // business rules of the module
    void save(UserId user, S snapshot, Version version);  // replace root and members
    void delete(UserId user, UnitId id, Version version);
    S copyAsConflictCopy(S snapshot, UnitId newId);       // programs only
}
```

`programs` registers handlers for `program` and `training_state`; `training` for `workout` and `skipped_entry`;
`exercises` for `custom_exercise` and `exercise_note`; `account` for `preferences`; `body` (R2) for `body_entry`.
The same handlers serve the R3 resource endpoints, so web writes and device pushes obey identical rules.

---

## 5. Push: applying a batch

### 5.1 Request and response (resource level)

```
POST /api/v1/sync/push
Idempotency-Key: <batchId>

{ "batchId": "…", "deviceId": "…", "schemaVersion": 1,
  "changes": [
    { "changeId": "…", "unitType": "program", "unitId": "…", "operation": "upsert",
      "baseVersion": 41, "snapshot": { …full program aggregate… } },
    { "changeId": "…", "unitType": "skipped_entry", "unitId": "…", "operation": "delete",
      "baseVersion": 37 }
  ] }

200 OK
{ "batchId": "…",
  "results": [
    { "unitId": "…", "outcome": "kept_server_created_copy", "version": 44,
      "snapshot": { …server version… }, "copy": { "unitId": "…", "version": 45, "snapshot": { … } } },
    { "unitId": "…", "outcome": "applied", "version": 46 }
  ] }
```

`baseVersion` is absent for a unit the device has never pushed. The detailed schemas are part of the OpenAPI
contract (Phase 6).

### 5.2 Outcomes

| Outcome | Meaning | Device action |
|---|---|---|
| `applied` | The change was based on the current version (or the unit is new) and was applied | Store the new version |
| `applied_replaced_server` | Conflict under last-arriving-wins: the device's snapshot was applied and the server's previous version was written to the sync log | Store the new version |
| `kept_server_created_copy` | Program conflict: the server kept its version; the device's snapshot was saved as a new program "<name> (conflict copy)" | Replace the local program with the server snapshot, insert the copy, show a notice (AC-SYNC-03-1) |
| `restored` | The device edited a unit that had been deleted on the server: the edit wins and the unit exists again | Store the new version |
| `delete_superseded` | The device deleted a unit that was edited on the server after the device's base version: the edit wins | Re-insert the unit from the returned snapshot (AC-SYNC-03-3) |
| `already_deleted` | Both sides deleted the unit | Drop the outbox row |
| `duplicate` | This change ID was already applied (retry beyond the batch record's lifetime) | Treat as `applied` |
| `rejected` | The snapshot violates a business rule (for example BR-EX-01, BR-LOG-07); the server state is unchanged and the snapshot is written to the sync log | Mark the outbox entry `Blocked`, keep the local data, show the reason; if a server snapshot is returned, offer to replace the local version with it |

### 5.3 Server algorithm

```
handle push(user, batch):
  validate request against the contract                  -- malformed: 400, nothing applied
  if sync_batch(user, batch.batchId) exists: return its stored response
  BEGIN
    lock user_sync_state(user) FOR UPDATE                -- serializes this user's pushes
    for change in batch.changes ordered by push rank:
      row = sync_change(change.unitType, change.unitId) FOR UPDATE
      if row exists and row.user != user: ABORT (security event, 404 for the whole batch)
      if row exists and row.lastChangeId == change.changeId: result duplicate; continue
      handler = handlers[change.unitType]
      result = resolve(handler, row, change)             -- §6, may write sync_log
      if result writes: seq = ++last_seq; persist via handler; upsert sync_change(seq, deleted, changeId)
    store sync_batch(user, batchId, hash, response)
  COMMIT                                                  -- all or nothing (BR-SYNC-06)
  log batch summary: batch ID, unit counts per outcome, duration
```

- **Atomicity.** The whole batch is one PostgreSQL transaction. Any infrastructure error (database failure,
  timeout, bug) rolls everything back and returns `5xx`; the device retries the same batch (UC-22 2c).
- **Business-rule violations do not fail the batch.** They are resolved deterministically inside it (outcome
  `rejected`), so one bad unit cannot block a user's sync forever, and the batch remains all-or-nothing for
  everything else.
- **Order.** Changes are applied by push rank (§2.1) so referenced custom exercises exist first. A reference to
  an exercise that does not exist even after ordering produces `rejected` for the referring unit.

### 5.4 Idempotency

- The device assigns the batch ID and writes it to the outbox rows **before** the first send. A retry after a lost
  response re-sends the same batch ID; the server returns the stored response without applying anything again
  (UC-22 1a, AC-SYNC-02-2).
- Each change also carries a change ID that the server stores on the unit (`sync_change.lastChangeId`). Even
  after the batch record has expired, a re-sent change is recognized as `duplicate`, so a program never gets a
  spurious conflict copy and a workout is never stored twice (US-03).

### 5.5 Batching and limits

- The device builds batches of at most 100 units and 1 MB, filling them in push-rank order.
- Several batches are pushed one after another in a sync cycle; each is atomic on its own.
- A single unit larger than the limit (only possible with extreme programs) is sent alone; BR-LIM-01 will bound
  sizes before the public release.

### 5.6 Catalog feed

Built-in exercises have their own global sequence. `GET /catalog/exercises/changes?after=` returns changed or
archived built-in exercises with media URLs and attribution. The device keeps a separate `catalog cursor`. The
first download happens right after sign-in (UC-01 step 8, UC-02 step 3); later updates are checked in every sync
cycle. Images are not part of the feed: they are downloaded and cached on first display.

---

## 6. Conflict handling

A **conflict** exists when a change's `baseVersion` differs from the unit's current version on the server (or the
unit exists on the server and the device thinks it is new). The handler's policy decides.

### 6.1 Programs: the server keeps its version, the device's version becomes a copy (BR-SYNC-03)

1. The server's program is unchanged.
2. The device's snapshot is saved as a **new program** with:
   - a new ID derived deterministically from the original unit ID and the change ID (so a retry produces the same
     copy), and new member IDs derived the same way;
   - the name "<name> (conflict copy)", with the suffix in the user's language;
   - no active state and no position (the copy is never active).
3. Both the server version and the copy are returned to the device; the app shows a notice so the user can compare
   and keep either one.

### 6.2 Workouts, skipped entries, training state, custom exercises, notes, preferences, body entries: last arriving wins

1. The device's snapshot replaces the server's version, with a new version number.
2. The replaced server snapshot is written to the **sync log** with both versions, the device and batch IDs
   (AC-SYNC-03-2). It is not shown in the app in R1 and is kept 90 days for recovery (SRS §6.2).
3. Because the unit ID is the same, a workout is never duplicated and PRs are never double-counted.

Rules specific to some units:
- **Custom exercise name collision (BR-EX-05).** Two devices may create active custom exercises with the same name
  offline. The second to arrive is saved with a numeric suffix ("Cable Y-raise 2") and returned to the device, so
  uniqueness holds without losing either exercise.
- **Locked fields (BR-EX-01).** A snapshot that changes the tracking type or unilateral flag of an exercise already
  used in a workout is `rejected`; the server returns its version.
- **Training state.** Last arriving wins. If two devices advance the same program offline, the later sync decides
  the position; the user can still start any program workout (LOG-01).

### 6.3 Edit versus delete (BR-SYNC-04)

| Server state | Device change | Result |
|---|---|---|
| Current version = base | Upsert | `applied` |
| Current version = base | Delete | Unit deleted, tombstone written, `applied` |
| Newer version (edited elsewhere) | Upsert | Unit policy (§6.1 or §6.2) |
| Newer version (edited elsewhere) | Delete | **Edit wins**: delete ignored, `delete_superseded`, server snapshot returned |
| Tombstone (deleted elsewhere) | Upsert | **Edit wins**: unit restored from the device snapshot, `restored` |
| Tombstone (deleted elsewhere) | Delete | `already_deleted` |
| Does not exist | Upsert | Created, `applied` |

### 6.4 Rejected changes

A rejected change leaves the server unchanged, stores the submitted snapshot in the sync log with the reason, and
returns the server's current snapshot if one exists. The device keeps its local version in a `Blocked` state until
the user edits it or accepts the server version. Rejections indicate a client defect or a rule added after the
client was built, and are logged as warnings for investigation.

---

## 7. Pull and deletion markers

### 7.1 Pull algorithm

```
GET /api/v1/sync/pull?after=<cursor>&limit=500
→ { "epoch": "…", "changes": [ { unitType, unitId, version, deleted, snapshot? } ],
    "nextCursor": 1234, "hasMore": false }
```

Server side: record `after` as the device's acknowledged cursor (`device.lastAckSeq`); read the next page from the
change feed; load snapshots through the handlers; return deletions as `deleted: true` without a snapshot. If
`after` is below the user's purge horizon, or the epoch differs, answer with `resetRequired` (§9).

Device side, one local transaction per page:

```
for change in page:
  if sync_unit_meta(change.unit).version == change.version: skip          -- echo of our own push
  if outbox has a row for change.unit: skip                                -- local edits pending;
                                                                           -- the next push resolves on the server
  if change.deleted: delete local rows, write local_tombstone
  else: replace root and members from the snapshot
  sync_unit_meta(change.unit).version = change.version
sync_state.cursor = page.nextCursor
COMMIT
```

Skipping units with pending local changes is safe because their base version is unchanged: the next push will be
a conflict and the server applies the rules. Pages are applied atomically, and the cursor only moves when its page
is committed, so an interrupted pull simply resumes.

### 7.2 Tombstones (BR-SYNC-05)

- Deleting a unit removes its data (or marks it deleted, as Phase 5 decides per table) and leaves its
  `sync_change` row with `deleted = true` and a new `seq`: this is the deletion marker.
- A nightly job purges markers that are **older than 90 days and acknowledged by every active device** of the
  user (`seq ≤ min(device.lastAckSeq)` over devices with a live session). It then raises the user's **purge
  horizon** to the highest purged `seq`.
- A device whose session had expired is not "active" and does not hold markers forever. If it comes back with a
  cursor below the horizon, it is told to resynchronize (§9.1).

---

## 8. Scheduling, retries and status (device)

### 8.1 Triggers (BR-SYNC-08)

| Trigger | Source |
|---|---|
| App comes to the foreground | AppState change |
| Connectivity returns | NetInfo listener; also resets the backoff (NFR-04) |
| A workout is finished or auto-finished | Feature service after its transaction |
| Every 15 minutes while the app is open | Foreground timer |
| User taps "Sync now" | Sync status screen (AC-SYNC-04-2) |

Sync is **single-flight**: a trigger while a cycle runs sets a "run again" flag instead of starting a second
cycle. No background sync runs while the app is closed in R1.

### 8.2 A sync cycle

```mermaid
sequenceDiagram
    autonumber
    participant UI as App UI
    participant E as Sync engine
    participant L as SQLite
    participant S as API
    participant D as PostgreSQL

    UI->>E: Trigger
    E->>E: Ensure access token, refresh if needed
    E->>L: Read outbox, build batch by push rank
    E->>L: Persist batch ID on the outbox rows
    E->>S: POST /sync/push with Idempotency-Key
    S->>D: BEGIN, lock user, resolve each change, assign versions
    S->>D: Store batch response, COMMIT
    S-->>E: 200 results per unit
    E->>L: Apply outcomes, clear or keep outbox rows
    loop Until hasMore is false
        E->>S: GET /sync/pull?after=cursor
        S-->>E: Changes page and nextCursor
        E->>L: Apply page and cursor in one transaction
    end
    E->>S: GET /catalog/exercises/changes?after=catalogCursor
    E->>L: Apply catalog changes
    E->>UI: Status synced
```

Push runs before pull (UC-22), so a device first learns the outcome of its own changes, then everything else.

### 8.3 Retries and backoff (BR-SYNC-06)

| Failure | Handling |
|---|---|
| No connectivity | Status `pending`; wait for a trigger (UC-22 1b) |
| Timeout, `5xx`, `429` | Status `failed`; retry the same batch after 30 s, 1 min, 2 min, 4 min, 8 min, then every 15 min, each with ±20 % jitter; honour `Retry-After` (UC-22 2c, AC-SYNC-04-1) |
| `401` access token expired | Refresh once and retry immediately |
| `401` session expired or revoked | Status `sign_in_required`; stop syncing; local use continues (ACC-06, UC-22 2d) |
| `426` app update required | Status `update_required`; stop syncing until the app is updated |
| `400`, `413` | Client defect: split the batch (413) or block the entry and report it (400); other entries continue |

A connectivity change, foreground event or manual "Sync now" resets the backoff and runs immediately.

### 8.4 Sync status (SYNC-04)

| Status | Shown when |
|---|---|
| `synced` | Outbox empty and last cycle succeeded |
| `pending` | Outbox not empty and no failure yet (for example offline) |
| `failed` | Last attempt failed; next retry time shown; "Sync now" available |
| `sign_in_required` | Session expired; pending changes are kept until the user signs in |
| `update_required` | App version no longer supported |
| `blocked` items | Count of rejected units with their reasons |

### 8.5 Sign-out and account changes

Sign-out (UC-04) is blocked while a workout is in progress, warns when the outbox is not empty, revokes the
session and deletes the local database file and secure-storage entries (BR-ACC-06). After an expired session,
signing in as a **different** user first requires the same wipe, with the same warning about unsynced changes.

---

## 9. Recovery and resynchronization

### 9.1 Full resynchronization (`resetRequired`)

Triggered when the device's cursor is below the user's purge horizon. The device:

1. pushes its outbox as usual (local changes are never dropped);
2. pulls from cursor 0, which returns every live unit;
3. deletes local units that were not in the full download and have no pending outbox entry;
4. stores the new cursor.

### 9.2 Server restored from a backup (epoch change)

If the server is restored from a backup (NFR-10), it has lost up to 24 hours of changes that devices may still
hold. The restore runbook:

1. restores the database and generates a new **server epoch**;
2. raises every user's `last_seq` by a large fixed gap, so every version assigned after the restore is greater than
   any version a device saw before it.

When a device sees a new epoch on pull, it enters **recovery mode**: it queues every local unit (and every local
tombstone) whose known version is newer than the version the server now reports, with `recovery: true`. For those
changes the server applies the device's snapshot without a conflict when the device's base version is greater
than the server's current version (the server lost that version). Normal conflict rules apply to everything else.
This re-uploads the lost changes from devices instead of losing them.

### 9.3 Device-side failures

| Failure | Protection |
|---|---|
| App killed during a write | SQLite transaction rolls back; the last confirmed state remains (NFR-01) |
| App killed during push | Batch ID persisted; retry is idempotent |
| App killed during pull | Page and cursor commit together; pull resumes |
| Failed local schema migration | Migration runs in a transaction after a copy of the database file is taken; on failure the app restores the copy and reports the error (§10) |

---

## 10. Schema evolution

### 10.1 Local database migrations

- The local schema is versioned with Drizzle migrations bundled in the app and applied at start-up, before any
  screen reads data.
- Before migrating, the app copies the database file (`VACUUM INTO`); each migration runs in a transaction; on
  failure the copy is restored and the app reports the problem instead of opening with a broken schema.
- CI tests upgrading from every released local schema to the current one with representative data, including a
  non-empty outbox and an in-progress workout.
- Migrations never drop pending outbox data or the in-progress workout.

### 10.2 Snapshot schema versions

- Every push states the snapshot `schemaVersion` the app was built with. The server accepts the current and
  previous snapshot versions and up-converts older ones in the handler.
- **Fields newer than the client's schema are preserved.** When an older app pushes a snapshot, properties that
  did not exist in its schema version keep their current server values, so an old app cannot erase data written
  by a newer app or the web.
- Pull responses use the newest schema; apps ignore properties they do not know (api-design §1).
- When a change cannot be expressed compatibly, the minimum app version is raised and older apps receive
  `426 app_update_required` (they keep working offline and their outbox is kept until they update).

---

## 11. Security

| Threat | Control |
|---|---|
| Writing another user's data by guessing a unit ID | The user is taken only from the access token; every existing unit's owner is checked inside the transaction; a mismatch aborts the batch and is logged as a security event (NFR-06) |
| Reading another user's data | Change feed and snapshots are always filtered by the token's user |
| Malformed or oversized payloads | Contract validation with unknown properties rejected (SEC-03); 1 MB body limit; 100 units per batch; business validation per unit |
| Replay of an old batch | Batch and change IDs make replays no-ops; requests need a valid, unexpired access token |
| Flooding the server | Per-user rate limits on push and pull (api-design §8) |
| Sensitive data in logs | Batch logs contain IDs and counts, never snapshots; the sync log is user data, covered by retention (90 days), backups and account deletion (BR-OWN-05) |

---

## 12. Scenarios

### 12.1 Retry after a lost response (AC-SYNC-02-2)

```mermaid
sequenceDiagram
    autonumber
    participant E as Sync engine
    participant S as API
    participant D as PostgreSQL

    E->>S: POST /sync/push batch B1 with workout W
    S->>D: Apply W as version 51, store B1 response, COMMIT
    S--xE: Response lost, connection drops
    Note over E: Outbox rows still carry batch ID B1
    E->>S: POST /sync/push batch B1 again, after backoff
    S->>D: Find stored response for B1
    S-->>E: 200 same results, W applied at version 51
    E->>E: Clear outbox, exactly one copy of W on the server
```

### 12.2 Program conflict (AC-SYNC-03-1)

```mermaid
sequenceDiagram
    autonumber
    participant P as Phone, offline
    participant W as Web app or second device
    participant S as API

    Note over P,S: Program PPL is at version 40 everywhere
    P->>P: Edit PPL offline, outbox baseVersion 40
    W->>S: Save PPL with If-Match 40
    S-->>W: 200, PPL now version 41
    P->>S: POST /sync/push PPL baseVersion 40
    S->>S: Version 41 differs from 40, policy keeps server version
    S->>S: Save phone snapshot as new program PPL conflict copy, version 42
    S-->>P: kept_server_created_copy with server PPL and the copy
    P->>P: Replace PPL with version 41, insert copy, show notice
```

### 12.3 Same finished workout edited on two devices (AC-SYNC-03-2)

```mermaid
sequenceDiagram
    autonumber
    participant A as Device A
    participant B as Device B
    participant S as API
    participant L as Sync log

    Note over A,S: Workout W is at version 60
    A->>A: Edit W offline, base 60
    B->>B: Edit W offline, base 60
    A->>S: Push W base 60
    S-->>A: applied, version 61
    B->>S: Push W base 60
    S->>L: Store A's version 61 snapshot as replaced
    S-->>B: applied_replaced_server, version 62
    A->>S: Pull after its cursor
    S-->>A: W version 62, B's edit
```

### 12.4 Delete on one device, edit on another (AC-SYNC-03-3)

```mermaid
sequenceDiagram
    autonumber
    participant A as Device A
    participant B as Device B
    participant S as API

    Note over A,S: Program PPL at version 70
    A->>S: Push delete PPL base 70
    S-->>A: applied, tombstone version 71
    B->>S: Push upsert PPL base 70 with edits
    S->>S: Server has a tombstone, edit wins
    S-->>B: restored, version 72
    A->>S: Pull
    S-->>A: PPL version 72, program reappears
```
