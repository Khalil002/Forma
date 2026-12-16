# Phase 4: System architecture design

This folder describes Forma's architecture: how the system is structured, which technologies it uses, how clients
talk to the server, how offline changes are synchronized, and how accounts and data are protected. It builds on the
[requirements analysis](../01-requirements/requirements.md) and the [specification](../02-specification/srs.md).

| Document | Contents |
|---|---|
| [Architecture overview](architecture-overview.md) | Architectural drivers and style (modular monolith with hexagonal modules; offline-first client), C4 context, container and component diagrams, repository layout, R1 deployment on a home server and the later VPS target, cross-cutting concerns, evolution by release, quality-attribute scenarios |
| [Technology stack](tech-stack.md) | Every technology with its version line, purpose, justification and rejected alternatives; licensing; CI/CD; observability; hosting and backups |
| [API design](api-design.md) | REST conventions and versioning, resource map, endpoint list with requirement traceability, authentication flows, concurrency and idempotency, RFC 9457 error model, pagination, rate limiting, contract-first workflow |
| [Sync architecture](sync-architecture.md) | Offline-first sync protocol: sync units, device outbox, push and pull, versions, conflict policies per BR-SYNC-01..09, deletion markers, batching, retries, recovery, schema evolution, security, sequence diagrams |
| [Security architecture](security-architecture.md) | Threat model, authentication and authorization, token storage, email-link tokens, rate limiting, secrets, TLS through the tunnel, home-server hardening, supply chain, security logging, privacy under Law 1581 of 2012 |
| [Architecture decision records](adr/README.md) | One record per significant decision (ADR-0001 to ADR-0015) |

## Architecture at a glance

- **Server:** one Spring Boot application (Java 25) split into domain modules, each with a framework-free domain core
  (ports and adapters), backed by PostgreSQL 18 with Flyway migrations.
- **Android app:** Expo and React Native; the on-device SQLite database is the source of truth for the UI; a sync
  engine pushes changed units from an outbox and pulls the server's per-user change feed.
- **Sync:** state-based snapshots per sync unit, server-assigned versions, conflicts resolved only on the server with
  the BR-SYNC rules (program conflict copies, last-arriving-wins with a sync log, edit beats delete).
- **API:** REST and JSON under `/api/v1`, defined first in an OpenAPI 3.1 contract from which the server interfaces
  and the TypeScript client are generated.
- **Hosting (R1–R3):** Docker Compose on a home laptop, reachable only through Cloudflare Tunnel, with daily encrypted
  off-site backups and external monitoring; portable to a small VPS without code changes.
- **Web (R3):** Next.js with a backend-for-frontend that keeps tokens out of the browser.

## Next phases

The domain model (Phase 3), database design (Phase 5) and detailed design (Phase 6) refine the modules, sync units,
tables and API schemas defined here.
