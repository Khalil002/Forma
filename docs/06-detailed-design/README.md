# Phase 6: Detailed software design

This folder refines the [architecture](../04-architecture/README.md) into the classes, interfaces, contracts and
interactions that the code will implement. It builds on the [domain model](../03-analysis/domain-model.md), the
[business rules](../02-specification/business-rules.md) and the
[information architecture](../07-ui-ux/information-architecture.md). R1 (Android core) is detailed fully; each
document ends with how the design extends to later releases.

| Document | Contents |
|---|---|
| [Server design](server-design.md) | Package conventions, shared kernel and platform; per module (identity, account, catalog, exercises, programs, training, records, sync, notification): packages, class diagrams, ports in Java, transaction boundaries, validation; error mapping to problem+json |
| [Android app design](mobile-design.md) | Source layout, Expo Router route tree mapped to SCR IDs, feature folders, composition root, state management, repositories and unit of work over Drizzle, sync engine (outbox writer, scheduler, push and pull, conflict notices), session manager, rest timer with notifications, PR calculation, event bus, localization, boot sequence |
| [Shared business rules](shared-domain.md) | The `@forma/domain` package: integer numeric model, unit conversion, set value rules, unilateral auto-fill, program position, records; Java equivalents; cross-language test vectors with examples |
| [Sequence diagrams](sequence-diagrams.md) | Class-level sequences: register and verify, token refresh with rotation, start programmed workout, complete set with PR check and rest timer, finish with position advance and outbox, server push batch, pull, auto-finish on app open |
| [API contract](api-contract.md) and [OpenAPI document](openapi/forma-api.yaml) | OpenAPI 3.1 contract for the R1 API (auth, me, catalog, sync, health and meta) and the R3 resource endpoints, with sync unit schemas, examples and problem responses |
| [Design patterns](design-patterns.md) | Patterns used, where, and why: hexagonal ports and adapters, repository, unit of work, strategy, outbox, command, observer, factory, specification, state, DTO mapping and supporting patterns |
| [Data flow diagrams](data-flow-diagrams.md) | DFD level 0 (context), level 1 for R1, level 2 for synchronization |
| [Interface specifications](interface-specifications.md) | Module-to-module interfaces and events on the server, client-to-server behaviour, device-internal interfaces, with pre- and postconditions and errors |

## Design at a glance

- **Server:** each module is a hexagon (`api`, `application` with `port.in`/`port.out`, `domain`, `infrastructure`)
  with a small published API. `sync` owns the protocol and calls data modules through the `SyncUnitHandler` SPI, so
  a device push and a web edit follow exactly the same rules.
- **Device:** routes are thin; feature services run one SQLite transaction per user action and write the outbox in
  the same transaction; screens read through live queries; the sync engine, rest timer and event bus live outside
  React.
- **Rules in two languages:** `@forma/domain` (TypeScript) and the server's domain classes (Java) compute on
  integers (grams, half RPE points) and are verified by the same JSON test vectors.
- **Contract first:** the OpenAPI document defines every payload, including one typed snapshot schema per sync unit.

## Traceability

| Area | Requirements and rules | Main sections |
|---|---|---|
| Accounts | ACC-01..07, 11 · BR-ACC-01..07 · UC-01..04 | server-design §3, sequence §1–2, mobile-design §8 |
| Exercises | EXER-01..05 · BR-EX-01..05 · UC-06..08 | server-design §5–6, mobile-design §3 |
| Programs | PROG-01..10 · BR-PROG-01..10 · UC-09..11, 19 | server-design §7, shared-domain §5 |
| Logging | LOG-01..15 · BR-LOG-01..12 · UC-12..18, 20, 23 | mobile-design §6, sequence §3–5, 8, shared-domain §4, 7 |
| Rest timer | TIMER-01..04 · BR-TIMER-01..04 · UC-16 | mobile-design §9, sequence §4 |
| Records | STAT-01, 02 · BR-PR-01..09 · UC-21 | shared-domain §6, mobile-design §10 |
| Sync | SYNC-01..04 · BR-SYNC-01..09 · UC-22 | server-design §9, mobile-design §7, sequence §6–7, DFD §3 |
| Quality | NFR-01, 02, 06, 08, 12, 13 | design-patterns §1, 4, 10; mobile-design §5, 12 |
