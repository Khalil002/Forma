# ADR-0004: PostgreSQL as the system database

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

The server needs a database for users, the exercise library, programs, workouts, the sync change feed and the sync
log. It must support atomic multi-table transactions (BR-SYNC-06), run in a container on a small host, and be
backed up and moved easily (NFR-10, NFR-11). PostgreSQL is the stated technology (CT-1); which version line, and
does it fit?

## Decision drivers

- Strong transactions and row locking for sync batches
- Relational integrity across exercises, programs and workouts
- JSON support for sync-log snapshots and stored batch responses
- Free, well-known, portable, with mature backup tooling

## Considered options

1. PostgreSQL 18
2. PostgreSQL 19
3. MySQL or MariaDB
4. A document database (MongoDB)

## Decision outcome

Chosen option: **PostgreSQL 18**, in the official container image, with Flyway migrations. Upgrade to 19 once it has
had its first minor releases and the tooling (Flyway, Testcontainers, backup images) has caught up.

### Consequences

- Good, because `SELECT … FOR UPDATE` on a per-user row serializes each user's pushes simply and correctly.
- Good, because `jsonb` stores sync-log snapshots and idempotent responses without extra tables per unit type.
- Good, because `pg_dump` and restic give simple, verifiable, encrypted backups.
- Bad, because one major-version upgrade (to 19) is planned during the project; it is a dump-and-restore or
  `pg_upgrade` step covered by the runbook.

### Confirmation

All integration tests run against the same PostgreSQL major version in Testcontainers; the monthly restore drill
restores a production backup into a fresh container.

## Pros and cons of the options

### PostgreSQL 19

- Good, because it is the newest release.
- Bad, because it was released in November 2026 and supporting tools may lag.

### MySQL or MariaDB

- Good, because it is widely hosted.
- Bad, because JSON, constraint and locking features are weaker for this use, and the stack constraint names PostgreSQL.

### MongoDB

- Good, because unit snapshots map naturally to documents.
- Bad, because relational integrity and reporting queries (records, rankings) are harder, and it is outside the stated stack.
