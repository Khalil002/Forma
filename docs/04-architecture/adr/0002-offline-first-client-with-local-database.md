# ADR-0002: Offline-first Android client with the local database as source of truth

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Lifters log workouts in gyms with poor or no signal. Every R1 feature except registration, sign-in and password
reset must work offline indefinitely (SYNC-01, ACC-06); no confirmed change may be lost (NFR-01); completing a set
must update the UI within 100 ms (NFR-02); and the home-hosted server may be down at times (NFR-09). How should the
Android app manage its data?

## Decision drivers

- Full functionality without a network, for any length of time
- Instant local writes and reads
- Durability across app kills and reboots
- Tolerance of server downtime

## Considered options

1. Offline-first: the on-device database is the source of truth for the UI; a sync engine exchanges changes in the
   background
2. Online-first with a cache and a queue of pending requests
3. Online-only

## Decision outcome

Chosen option: **offline-first**. The app keeps a complete copy of the user's data in SQLite. Screens read through
reactive queries; every user action is a local transaction that also records the change in an outbox. A sync
engine pushes outbox changes and pulls server changes when online. The server resolves conflicts
([ADR-0003](0003-custom-state-based-sync-protocol.md)).

### Consequences

- Good, because logging never waits for the network and keeps working during server outages.
- Good, because durability is that of a local database transaction.
- Good, because the same local data powers history, records and charts (R2) without server round trips.
- Bad, because business rules needed offline (PRs, program position, validation) also run on the device, in
  TypeScript, alongside the Java server ([ADR-0011](0011-shared-business-rules-verified-by-test-vectors.md)).
- Bad, because a sync protocol, local schema migrations and full-download on sign-in must be built and tested.

### Confirmation

End-to-end tests run the core flows in airplane mode, kill the app and reboot the emulator mid-workout, and check
that no confirmed change is lost (NFR-01, AC-SYNC-01-1).

## Pros and cons of the options

### Online-first with cache and request queue

- Good, because the server remains the only source of truth.
- Bad, because cached reads and queued writes diverge; screens must merge both, and queued requests replay against
  changed server state with unclear conflict semantics.

### Online-only

- Good, because it is simplest.
- Bad, because it fails the central objective O1.
