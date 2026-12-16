# ADR-0001: Modular monolith with hexagonal modules on the server

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Forma's server provides accounts, the exercise library, programs, workouts, sync and, in later releases, public
programs, trainers, social features and billing. It is built and operated by one part-time developer on a home
laptop (CB-1, CI-1) for tens to hundreds of users (A4). Domain logic must be independent of frameworks and well
tested (NFR-12, NFR-13), and a sync batch must be applied atomically across several kinds of data (BR-SYNC-06).
How should the server be structured?

## Decision drivers

- Atomic sync batches spanning programs, workouts and exercises
- Low operational cost: one deployable, one database
- Clear boundaries so the code base stays understandable as releases R2 to R6 add features
- Framework-independent, fast-to-test domain logic (NFR-12)
- A credible, reviewable architecture for a public portfolio (O4)

## Considered options

1. Modular monolith, each module organized as ports and adapters (hexagonal)
2. Layered monolith (controller, service, repository) without module boundaries
3. Microservices per bounded context

## Decision outcome

Chosen option: **modular monolith with hexagonal modules**. One Spring Boot application is split into modules that
follow the domain (identity, account, catalog, exercises, programs, training, sync, notification; later records,
body, publishing, coaching, administration, social, billing). Each module has `api`, `application`, `domain` and
`infrastructure` packages. Modules interact through published application interfaces and domain events, never
through each other's tables. Spring Modulith and ArchUnit tests enforce these rules.

### Consequences

- Good, because a sync batch is a single local database transaction.
- Good, because there is one artifact to build, deploy, monitor and back up.
- Good, because the domain layer is plain Java and can be unit-tested without Spring or a database.
- Good, because module boundaries allow extracting a module into a service later if it ever needs separate scaling.
- Bad, because separating domain objects from JPA entities adds mapping code.
- Bad, because boundary discipline relies on automated architecture tests rather than process isolation.

### Confirmation

Spring Modulith's `ApplicationModules.verify()` and ArchUnit rules run in CI and fail the build on a forbidden
dependency (for example a `domain` package importing Spring or JPA).

## Pros and cons of the options

### Layered monolith

- Good, because it is the quickest to start.
- Bad, because domain logic tends to leak into services coupled to JPA and HTTP, conflicting with NFR-12.
- Bad, because nothing prevents cross-feature coupling as the product grows.

### Microservices

- Good, because services scale and deploy independently.
- Bad, because atomic sync batches would need distributed transactions or sagas.
- Bad, because several deployables, network failure modes and observability needs exceed a solo developer's budget.
