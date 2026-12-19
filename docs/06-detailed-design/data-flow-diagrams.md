# Forma: Data flow diagrams

Data flow diagrams (DFDs) show how data moves between external entities, processes and data stores, independent of
control flow. They complement the structural views (C4, class diagrams) and are the basis for the privacy data
inventory ([security-architecture §10](../04-architecture/security-architecture.md#10-privacy-and-law-1581-of-2012))
and the threat model's trust boundaries.

**Notation** (Mermaid flowcharts)

| Shape | Meaning |
|---|---|
| Rectangle | External entity (outside the system) |
| Circle | Process, numbered (1.0 at level 1; 7.1, 7.2 … at level 2) |
| Cylinder | Data store, numbered `D1`, `D2`, … |
| Labelled arrow | Data flow (what moves, not when) |
| Dotted box | Trust boundary (device, server) |

---

## 1. Level 0: context diagram (R1)

```mermaid
flowchart LR
  lifter["Lifter"]
  mail["Email provider"]
  dataset["Open exercise dataset"]
  media["Object storage and CDN<br/>exercise media"]
  os["Android OS<br/>notifications and alarms"]
  monitor["Uptime monitor"]
  operator["Operator"]

  forma(("0<br/>Forma system<br/>Android app + API"))

  lifter -->|"credentials, preferences, programs,<br/>logged sets, edits, commands"| forma
  forma -->|"screens: next workout, history,<br/>records, PR badges, sync status"| lifter
  forma -->|"verification, reset and<br/>email-change messages"| mail
  mail -->|"links with one-time tokens"| lifter
  lifter -->|"opened link token"| forma
  dataset -->|"built-in exercises,<br/>license and attribution"| forma
  forma -->|"exercise images at import"| media
  media -->|"exercise images on first view"| forma
  forma -->|"scheduled rest alert,<br/>countdown notification"| os
  os -->|"alert sound and vibration"| lifter
  monitor -->|"health probe"| forma
  forma -->|"UP or DOWN"| monitor
  operator -->|"catalog import, minimum app version,<br/>maintenance flag"| forma
```

Personal data crosses the system boundary only to the email provider (email address and the message) and, when the
user enables it, to crash reporting with personal data scrubbed. Training data never leaves Forma's own stores.

---

## 2. Level 1: Forma system (R1)

```mermaid
flowchart TB
  lifter["Lifter"]
  mail["Email provider"]
  os["Android OS"]
  dataset["Open exercise dataset"]

  subgraph device["Device trust boundary"]
    p1(("1.0<br/>Manage account<br/>and session"))
    p2(("2.0<br/>Manage exercise<br/>library and notes"))
    p3(("3.0<br/>Manage programs<br/>and training state"))
    p4(("4.0<br/>Log workouts"))
    p5(("5.0<br/>Compute<br/>records"))
    p6(("6.0<br/>Run rest<br/>timer"))
    d1[("D1 Local training data<br/>programs, workouts, exercises,<br/>notes, preferences, training state")]
    d2[("D2 Local sync state<br/>outbox, sync_unit_meta,<br/>local_tombstone, sync_state")]
    d3[("D3 Secure storage<br/>refresh token, registration ticket")]
    d8[("D8 Timer state")]
  end

  subgraph server["Server trust boundary"]
    p7(("7.0<br/>Synchronize<br/>units"))
    p8(("8.0<br/>Deliver<br/>catalog"))
    p9(("9.0<br/>Authenticate and<br/>send account emails"))
    d4[("D4 Accounts and sessions<br/>users, sessions, refresh tokens,<br/>one-time tokens, throttles")]
    d5[("D5 Server training units<br/>programs, workouts, custom exercises,<br/>notes, preferences, training state,<br/>skipped entries")]
    d6[("D6 Sync bookkeeping<br/>user_sync_state, sync_change, sync_batch,<br/>sync_log, device")]
    d7[("D7 Built-in catalog")]
  end

  lifter -->|"email, password, units, language"| p1
  p1 -->|"registration, sign-in, refresh, reset requests"| p9
  p9 -->|"tokens, problem codes"| p1
  p1 -->|"refresh token, ticket"| d3
  d3 -->|"refresh token"| p1
  p9 <-->|"credentials hash, sessions, token hashes"| d4
  p9 -->|"localized message with link"| mail
  mail -->|"link token"| lifter

  lifter -->|"custom exercise, note, search"| p2
  p2 <-->|"exercise and note rows"| d1
  p2 -->|"changed unit IDs"| d2

  lifter -->|"program edits, activation, skip"| p3
  p3 <-->|"program and position rows"| d1
  p3 -->|"changed unit IDs"| d2

  lifter -->|"set values, done taps,<br/>finish, discard"| p4
  p4 <-->|"in-progress workout,<br/>finished workout"| d1
  d1 -->|"planned exercises and sets,<br/>previous performance"| p4
  p4 -->|"finished workout and<br/>training state IDs"| d2
  p4 -->|"rest seconds, set done"| p6
  p6 <-->|"end time, paused remaining"| d8
  p6 -->|"alert at end time"| os

  d1 -->|"counted sets of history<br/>and current workout"| p5
  p5 -->|"PR badges, records, volume"| lifter

  d2 -->|"outbox entries, cursor"| p7
  d1 -->|"unit snapshots"| p7
  p7 -->|"outcomes, server snapshots,<br/>conflict copies, pulled changes"| d1
  p7 -->|"versions, cursor, cleared entries"| d2
  p7 <-->|"unit snapshots"| d5
  p7 <-->|"sequence, change feed, batches,<br/>sync log, device cursors"| d6
  d4 -->|"session validity"| p7

  dataset -->|"exercise records"| p8
  p8 <-->|"built-in exercises, catalog sequence"| d7
  p8 -->|"catalog changes"| d1
```

| Process | Responsibility | Components | Rules |
|---|---|---|---|
| 1.0 | Registration, verification, sign-in, sign-out, session refresh on the device | `auth` feature, `SessionManager` | BR-ACC-01..07 |
| 2.0 | Browse and search the library, custom exercises, personal notes | `exercises` feature | BR-EX-01..05 |
| 3.0 | Program editing, activation, skipping, position | `programs`, `today` features, `@forma/domain` position functions | BR-PROG-01..10 |
| 4.0 | Start, log, modify, finish, discard, auto-finish, edit history | `workout`, `history` features | BR-LOG-01..12 |
| 5.0 | Records and PR badges, derived, never stored | `PrTracker`, `RecordsService` | BR-PR-01..09 |
| 6.0 | Rest timer and its OS alert | `RestTimerService` | BR-TIMER-01..04 |
| 7.0 | Push, conflict resolution, pull (detailed in §3) | Device sync engine, server `sync` module and handlers | BR-SYNC-01..09 |
| 8.0 | Built-in catalog import and change feed | `catalog` module, `CatalogSyncer` | EXER-01..03 |
| 9.0 | Server-side authentication and account emails | `identity`, `notification` modules | BR-ACC-01..07 |

Notes:
- The in-progress workout flows only between 4.0 and D1. Nothing about it reaches D2 until it is finished
  (BR-SYNC-09); a discarded workout never leaves the device.
- Records (5.0) read D1 and write no store (INV-PR-01).
- Process 7.0 is the only flow of training data across the trust boundary, and it carries the user's identity only
  in the access token (security-architecture §4).

---

## 3. Level 2: process 7.0, synchronize units

```mermaid
flowchart TB
  feat["Processes 2.0, 3.0, 4.0<br/>feature services"]
  ui["Lifter: sync status,<br/>conflict notices"]

  subgraph device["Device"]
    s1(("7.1<br/>Record changed unit"))
    s2(("7.2<br/>Build batch from<br/>snapshots"))
    s8(("7.8<br/>Apply push<br/>outcomes"))
    s7(("7.7<br/>Apply pulled<br/>changes"))
    d1[("D1 Local training data")]
    d2a[("D2.1 outbox")]
    d2b[("D2.2 sync_unit_meta,<br/>local_tombstone")]
    d2c[("D2.3 sync_state<br/>cursor, epoch, status")]
  end

  subgraph server["Server"]
    s3(("7.3<br/>Authenticate and<br/>deduplicate batch"))
    s4(("7.4<br/>Resolve conflicts<br/>and apply changes"))
    s5(("7.5<br/>Assign versions and<br/>log replaced versions"))
    s6(("7.6<br/>Serve change feed"))
    s9(("7.9<br/>Purge deletion<br/>markers"))
    d4[("D4 Sessions")]
    d5[("D5 Server training units")]
    d6a[("D6.1 sync_batch")]
    d6b[("D6.2 user_sync_state,<br/>sync_change")]
    d6c[("D6.3 sync_log")]
    d6d[("D6.4 device")]
  end

  feat -->|"unit type, unit ID, operation"| s1
  s1 -->|"coalesced entry: base version,<br/>local revision, change ID"| d2a
  s1 -->|"tombstone on delete"| d2b
  d2a -->|"pending entries by push rank"| s2
  d1 -->|"current rows of each unit"| s2
  s2 -->|"batch ID persisted on entries"| d2a
  s2 -->|"push batch: changes with snapshots"| s3
  d4 -->|"session active"| s3
  s3 <-->|"stored response by batch ID"| d6a
  s3 -->|"new batch"| s4
  d5 -->|"current unit snapshot"| s4
  d6b -->|"current version, deleted flag,<br/>last change ID"| s4
  s4 -->|"validated, prepared snapshot<br/>or conflict copy"| d5
  s4 -->|"resolution per change"| s5
  s5 -->|"next sequence, change row"| d6b
  s5 -->|"replaced, rejected or copied snapshot"| d6c
  s5 -->|"batch response"| d6a
  s5 -->|"results: outcome, version,<br/>snapshot, copy, rejection"| s8
  s8 -->|"server snapshots, conflict copies,<br/>re-inserted units"| d1
  s8 -->|"versions"| d2b
  s8 -->|"cleared, re-pending or blocked entries"| d2a
  s8 -->|"conflict and rejection notices"| ui
  d2c -->|"cursor, device ID"| s6
  s6 -->|"acknowledged cursor"| d6d
  d6b -->|"rows after cursor"| s6
  d5 -->|"snapshots of changed units"| s6
  s6 -->|"page: changes, tombstones,<br/>next cursor, epoch, resetRequired"| s7
  d2a -->|"units with pending changes"| s7
  d2b -->|"known versions for echo check"| s7
  s7 -->|"replaced or deleted rows"| d1
  s7 -->|"versions, tombstones"| d2b
  s7 -->|"new cursor"| d2c
  s7 -->|"status synced"| ui
  d6d -->|"minimum acknowledged cursor<br/>of active devices"| s9
  s9 -->|"purged markers, purge horizon"| d6b
```

| Process | Input | Output | Rules |
|---|---|---|---|
| 7.1 Record changed unit | Unit changed by a feature service | Outbox entry in the same local transaction | BR-SYNC-01, 09; NFR-01 |
| 7.2 Build batch | Pending entries, current rows | Batch of ≤ 100 units / 1 MB, persisted batch ID | BR-SYNC-06 |
| 7.3 Authenticate and deduplicate | Batch, session | Stored response for a repeated batch, or the batch to apply | BR-SYNC-01 |
| 7.4 Resolve and apply | Change, current unit and version | Applied snapshot, conflict copy, or rejection | BR-SYNC-02, 03, 04 |
| 7.5 Assign versions and log | Resolutions | New sequence values, change rows, sync log entries, stored response | BR-SYNC-02, 03, 06 |
| 7.6 Serve change feed | Cursor, device | Page of units and deletion markers; device cursor recorded | BR-SYNC-05, 08 |
| 7.7 Apply pulled changes | Page | Local rows, versions and cursor in one transaction; echo and pending changes skipped | BR-SYNC-02 |
| 7.8 Apply push outcomes | Results | Local versions, replaced or re-inserted units, cleared or blocked entries, notices | BR-SYNC-03, 04 |
| 7.9 Purge deletion markers | Device cursors, marker age | Purged markers, raised purge horizon | BR-SYNC-05 |

---

## 4. Later releases

| Release | DFD change |
|---|---|
| R2 | New flows "body entry" from the lifter to 4.0-like process "Log body data" and through 7.0 as unit `body_entry`; progress photos stay in a device-only store and never cross the boundary (BODY-04) |
| R3 | New external entity "Web browser" with flows through the BFF to the resource endpoints, which write D5 through 7.4 (same conflict rules); new processes "Export data" (D5 → JSON/CSV file → lifter) and "Delete account" (removes D4, D5, D6 rows); public programs store |
| R4 | External entities "Trainer" and "Admin"; trainer reads of a trainee's D5 pass an access-policy check; admin flows read only aggregates (BR-OWN-07) |
