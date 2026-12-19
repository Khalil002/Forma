# ADR-0007: expo-sqlite with Drizzle ORM for on-device storage

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

The offline-first app ([ADR-0002](0002-offline-first-client-with-local-database.md)) needs a durable on-device
database (SW-01) with transactions, reactive queries for the UI, versioned migrations, and freedom to implement
Forma's own sync protocol ([ADR-0003](0003-custom-state-based-sync-protocol.md)). Which storage library should it use?

## Decision drivers

- Transactions spanning domain tables and the outbox (NFR-01)
- Low write latency (NFR-02)
- Typed queries and migrations in TypeScript
- No imposed sync model
- Maintenance and licensing

## Considered options

1. expo-sqlite with Drizzle ORM
2. WatermelonDB
3. op-sqlite (with or without Drizzle)
4. expo-sqlite with raw SQL

## Decision outcome

Chosen option: **expo-sqlite with Drizzle ORM**. SQLite runs in WAL mode with full synchronous commits; Drizzle
provides the typed schema, generated SQL migrations bundled with the app and live queries for screens.

### Consequences

- Good, because expo-sqlite is first-party and upgraded with each Expo SDK.
- Good, because Drizzle's typed schema documents the local model and catches query errors at compile time.
- Good, because the sync tables (outbox, metadata, cursors) are ordinary tables under Forma's control.
- Bad, because Drizzle's live queries re-run on table-level changes; queries are kept narrow to stay within NFR-02.
- Bad, because Drizzle's mobile migration tooling is younger than server-side tools; migrations are tested from
  every released schema in CI.

### Confirmation

The migration test suite and the set-completion benchmark run in CI; if the benchmark fails on the reference
device, the driver can be swapped for op-sqlite under Drizzle without changing the schema or queries.

## Pros and cons of the options

### WatermelonDB

- Good, because it is mature, lazy-loading and reactive.
- Bad, because its sync design (timestamps, client-side merges) conflicts with BR-SYNC-02 and BR-SYNC-03, and its
  model layer adds decorators and a native adapter.

### op-sqlite

- Good, because it is the fastest binding and supports SQLCipher.
- Bad, because it is a third-party native module; kept as a fallback driver.

### Raw SQL on expo-sqlite

- Bad, because it means hand-written mapping and migrations, with no type checking.
