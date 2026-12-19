# ADR-0003: Custom state-based sync protocol with a per-user change feed

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

The offline-first app ([ADR-0002](0002-offline-first-client-with-local-database.md)) must exchange changes with the
server under fixed business rules: device-generated IDs (BR-SYNC-01), server-assigned versions with no device
clocks (BR-SYNC-02), different conflict policies for programs and for workouts (BR-SYNC-03), edit beats delete
(BR-SYNC-04), deletion markers (BR-SYNC-05), atomic batches with retries (BR-SYNC-06) and specific units of
versioning (BR-SYNC-09). Which sync mechanism should Forma use?

## Decision drivers

- Exact implementation of BR-SYNC-01..09, including program conflict copies
- No lost data and no duplicates under retries
- Works with Spring Boot and PostgreSQL, the fixed server stack
- No vendor lock-in or recurring cost
- Testable by property-based and scenario tests

## Considered options

1. Custom protocol: state-based snapshots per sync unit, push with base versions, pull from a per-user monotonic
   change feed, conflicts resolved only on the server
2. WatermelonDB's sync protocol (timestamp-based pull and push, client-side merging)
3. A hosted sync platform (for example PowerSync, ElectricSQL, Firebase, Couchbase)
4. CRDT-based replication

## Decision outcome

Chosen option: **custom state-based protocol**, specified in [sync-architecture.md](../sync-architecture.md):
- the device records changed units in a coalescing outbox and pushes full unit snapshots with their base version
  in idempotent, atomic batches;
- the server serializes each user's pushes, applies each unit's conflict policy, assigns versions from a per-user
  sequence and keeps losing versions in a sync log or as conflict copies;
- the device pulls the user's change feed after its cursor, including deletion markers.

### Consequences

- Good, because every BR-SYNC rule maps to an explicit, testable mechanism.
- Good, because state-based snapshots make retries and re-ordering harmless and keep the protocol small.
- Good, because the protocol runs on the existing server and database at no cost.
- Bad, because the protocol must be built and maintained in-house; it is the highest-risk part of R1 (RK-3) and is
  built first in the R1 vertical slice with extensive automated tests.
- Bad, because snapshots send whole units even for small edits; units are small, so this is acceptable.

### Confirmation

Property-based tests replay random multi-device histories against the server and check convergence and that every
losing version is retrievable; scenario tests cover AC-SYNC-02-1..4 and AC-SYNC-03-1..3.

## Pros and cons of the options

### WatermelonDB sync

- Good, because client-side plumbing exists.
- Bad, because it relies on timestamps and client-side per-field merging, which contradicts BR-SYNC-02 and cannot
  express program conflict copies.

### Hosted sync platform

- Good, because replication is handled for you.
- Bad, because conflict semantics are generic (usually last-write-wins per row or per field), the services add cost
  or self-hosting complexity, and several require a specific backend or database setup.

### CRDTs

- Good, because merges are automatic and always converge.
- Bad, because automatic merging is not what the rules ask for (programs must keep the server version and create a
  copy), and CRDT metadata complicates the relational model.
