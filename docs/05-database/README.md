# Phase 5: Database design

This folder specifies Forma's data storage: the PostgreSQL database of the API server and the SQLite database on
each Android device. It turns the [domain model](../03-analysis/domain-model.md) and the sync design
([sync-architecture.md](../04-architecture/sync-architecture.md)) into tables, constraints, indexes and
migrations, and states which business rules the database itself guarantees.

## Contents

| Document | Content |
|---|---|
| [schema.md](schema.md) | Every server table (columns, types, keys, constraints, indexes and the queries they serve), cross-cutting schema decisions, the query catalogue, and the R2–R6 extension tables |
| [erd.md](erd.md) | Entity–relationship diagrams: R1 overview, one diagram per area, R2–R6 extensions |
| [data-integrity.md](data-integrity.md) | Rule-by-rule enforcement (database, application or both), deletion and cascade semantics, tombstone and log retention, derived records, transactions and isolation |
| [device-schema.md](device-schema.md) | The on-device SQLite schema: mirrored tables, sync bookkeeping, the in-progress workout, local-only data, derived caches, device migrations |
| [migrations/V1__baseline.sql](migrations/V1__baseline.sql) | Flyway migration creating the R1 schema (PostgreSQL 18; runs on 16 and later) |
| [migrations/V2__seed_reference_data.sql](migrations/V2__seed_reference_data.sql) | Flyway migration inserting the muscle and equipment reference lists |

## Design principles

1. **Canonical units.** Every stored quantity is in kilograms, centimetres, seconds or metres (BR-OWN-04), as an
   exact `numeric` or integer, never floating point on the server. Unit preferences only change how values are
   displayed. Column names carry the unit (`weight_kg`, `duration_s`, `distance_m`). Weights are stored to the
   gram so that values entered in pounds survive the round trip (schema.md §3.4).
2. **UUID primary keys generated on the device.** Every synchronized record has a UUID created where it is
   created, UUIDv7 in general and UUIDv5 for units that exist once per user or per exercise (BR-SYNC-01,
   sync-architecture §2.2). The ID never changes, so uploading a record twice never duplicates it. The database
   generates no identifiers, only sequence numbers.
3. **Tombstones instead of soft-delete columns.** Deleting a sync unit removes its rows and leaves a deletion
   marker (tombstone) in the change feed (`sync_change.deleted`), kept until every device has synced it and at
   least 90 days (BR-SYNC-05). Domain tables have no `deleted_at`, so no query or unique index needs a "not
   deleted" filter. Exercises are never deleted while referenced: they are archived (`archived_at`) and can be
   restored (BR-EX-02).
4. **Versioning columns per sync unit.** Each unit root has a `version` assigned by the server from a per-user
   increasing sequence (`user_sync_state.last_seq`), the same number that orders the change feed and serves as the
   pull cursor (BR-SYNC-02). Members of a unit are versioned with it (BR-SYNC-09). No timestamp ever decides a
   conflict.
5. **UTC plus offset.** Instants are `timestamptz` in UTC; where the local time matters (workouts, skipped
   entries, body entries) the device's offset at that moment is stored in `utc_offset_minutes`, so history shows
   the time where the workout happened (BR-LOG-11).
6. **An ownership column on every user-owned row.** Every row of a user's data, including the members of an
   aggregate, has `user_id`. Members reference their parent with a composite foreign key that includes the
   aggregate root and the owner, so the database guarantees that an aggregate never mixes owners or parents
   (BR-OWN-01, INV-OWN-01), and every query can be filtered by owner (NFR-06).
7. **Aggregates map to table trees.** A sync unit is a root table with member tables, written as a whole in one
   transaction. Ordered children use contiguous integer positions (schema.md §3.2). References between units are
   weak IDs without foreign keys, except references to exercises (INV-SYNC-04).
8. **The database is a backstop, not the only guard.** The domain model enforces every rule first, on the device
   and on the server; the database enforces the rules that are local to a row or key and protect stored data
   (ranges, set shape, ownership, uniqueness, the exercise lock), so a defect cannot store invalid history
   ([data-integrity.md](data-integrity.md)).
9. **Derived data is not stored on the server.** Personal records are computed from the workout log when read
   (BR-PR-08); devices keep a rebuildable cache.
10. **Evolve by migration.** Flyway SQL migrations on the server and Drizzle migrations on the device, both tested
    in CI; later releases add tables without changing the meaning of existing ones (NFR-17).

## Verification

- The migrations are applied in CI to a PostgreSQL container by Flyway and exercised by repository tests
  (tech-stack §2.6). Constraint tests cover every rule the database enforces (data-integrity.md §2–3): for each
  constraint at least one accepted and one refused row.
- The R1 table reference in schema.md §4 lists exactly the columns, constraints and indexes of
  `V1__baseline.sql`; a change to either is made to both in the same pull request.
