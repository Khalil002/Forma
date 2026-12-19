# Forma: Architecture overview

This document describes Forma's software architecture: the architectural style and why it fits, the C4 views
(context, containers, components), the deployment for releases R1 to R3 and the later VPS target, and how the
non-functional requirements are met by specific architectural tactics.

Related documents in this phase:
[technology stack](tech-stack.md) · [API design](api-design.md) · [sync architecture](sync-architecture.md) ·
[security architecture](security-architecture.md) · [architecture decision records](adr/README.md).

Requirement IDs refer to the [SRS](../02-specification/srs.md), rule IDs to the
[business rules catalog](../02-specification/business-rules.md) and use-case IDs to the
[use cases](../02-specification/use-cases.md).

---

## 1. Architectural drivers

The architecture is shaped mainly by these requirements and constraints:

| Driver | Source | Architectural consequence |
|---|---|---|
| Logging must work with no network, indefinitely | SYNC-01, ACC-06, O1 | The device holds a full copy of the user's data and is the source of truth for its UI |
| No confirmed change is ever lost | NFR-01, SYNC-03 | Every local write is a durable SQLite transaction; sync is idempotent; conflicts never discard data silently |
| Set editing feels instant | NFR-02 (≤ 100 ms p95) | The UI never waits for the network; reads and writes go to the local database |
| Conflicts follow fixed business rules | BR-SYNC-01..09 | A purpose-built sync protocol with server-assigned versions and per-unit conflict policies |
| Solo, part-time developer, ~$0 budget | CB-1, CB-2 | One deployable server, one database, managed free tiers for email, monitoring and backup storage |
| Home laptop hosting, later a small VPS | CI-1, NFR-09, NFR-11 | Containerized, stateless API; all state in PostgreSQL and off-site backups; inbound traffic only through a tunnel |
| Domain logic independent of frameworks | NFR-12, NFR-13 | Hexagonal modules with a pure domain core; business rules tested in isolation |
| Public repository, commercial-use licensing | CD-1 | No secrets in git; every dependency checked for a permissive license |
| Growth to web, trainers, social and paid plans | R2 to R6, NFR-17 | Module boundaries follow the domain; new releases add modules rather than rewrite existing ones |

---

## 2. Architectural style

Forma combines two styles, one per side of the network.

### 2.1 Server: modular monolith with hexagonal modules

The server is **one Spring Boot application** (one process, one database) split into **modules that follow the
domain's bounded contexts**. Each module is internally organized as a **hexagon** (ports and adapters):

```
module/
  api/             inbound adapters: REST controllers implementing the generated OpenAPI interfaces
  application/     use cases (commands and queries), inbound and outbound ports, transactions
  domain/          entities, value objects, domain services, business rules (plain Java, no Spring, no JPA)
  infrastructure/  outbound adapters: JPA persistence, email, clock, external services
```

Rules, enforced by tests (Spring Modulith verification and ArchUnit):
- `domain` depends on nothing outside the JDK and the shared kernel.
- `application` depends on `domain` and declares ports; it never imports adapters.
- Modules talk to each other only through their published application API or through domain events.
- No module reads another module's tables.

**Why a modular monolith.** At tens to hundreds of users (assumption A4) there is no scaling reason for
distributed services, and a solo developer cannot afford their operational cost (several deployables, network
failure modes, distributed transactions). A sync batch must be applied atomically across programs, workouts and
exercises (BR-SYNC-06), which is a single local database transaction in a monolith and a saga in microservices.
Module boundaries keep the code ready to split later if a part ever needs to scale on its own.
See [ADR-0001](adr/0001-modular-monolith-with-hexagonal-modules.md).

**Why hexagonal modules.** NFR-12 requires domain logic to be independent of frameworks and covered at 80 %.
Keeping PR rules, program position and sync conflict policies in plain Java makes them fast to unit-test and
lets the same rules be checked against shared test vectors also used by the TypeScript implementation
([ADR-0011](adr/0011-shared-business-rules-verified-by-test-vectors.md)).

### 2.2 Client: offline-first with a local database as the source of truth

The Android app follows an **offline-first** style:
- The **on-device SQLite database is the source of truth for the UI**. Screens read through reactive queries and
  every user action is a local transaction. The network is never on the path of a user action, except for
  registration, sign-in, password reset and (from R3) export and account deletion.
- A **sync engine** runs in the background of the app. It reads a local **outbox** of changed sync units, pushes
  them to the server in atomic batches and pulls the server's changes since its last cursor. Conflicts are decided
  **only on the server**, using the BR-SYNC rules; the device applies the outcome.
- Business rules needed offline (PR detection, program position, value validation, unit conversion) run on the
  device, implemented in a shared TypeScript package.

See [ADR-0002](adr/0002-offline-first-client-with-local-database.md) and
[ADR-0003](adr/0003-custom-state-based-sync-protocol.md). The protocol is specified in
[sync-architecture.md](sync-architecture.md).

The **web app** (R3) is online-only (assumption A3, WEB-03): it calls the REST API directly and uses no local
database.

### 2.3 Contract-first integration

The REST API is described by an **OpenAPI document kept in the repository** (COM-02). Server interfaces and DTOs,
and the TypeScript client used by the Android and web apps, are generated from it. See
[ADR-0008](adr/0008-openapi-first-contract.md) and [api-design.md](api-design.md).

---

## 3. C4 model

The diagrams use C4 notation drawn as Mermaid flowcharts: each box states its name, its C4 element type in
square brackets, and its responsibility.

### 3.1 Level 1: system context

```mermaid
flowchart TB
    guest["Guest<br/>[Person]<br/>Registers, signs in, resets password"]
    lifter["Lifter<br/>[Person]<br/>Plans programs, logs workouts, reviews records"]
    trainer["Trainer and Admin<br/>[Person, R3 to R4]<br/>Program trainees, moderate public programs"]

    forma["Forma<br/>[Software system]<br/>Offline-first workout planning and logging<br/>for Android and the web"]

    email["Email provider<br/>[External system]<br/>Delivers verification and reset emails"]
    cloudflare["Cloudflare<br/>[External system]<br/>DNS, TLS termination, tunnel, edge cache"]
    objstore["Object storage<br/>[External system]<br/>Encrypted backups, exercise media"]
    monitor["Uptime and job monitors<br/>[External system]<br/>Health checks and alerts"]
    datasets["Open exercise datasets<br/>[External system]<br/>Commercially licensed exercise data"]
    play["Google Play<br/>[External system]<br/>App distribution"]

    guest -->|"Creates an account"| forma
    lifter -->|"Plans and logs training, offline or online"| forma
    trainer -->|"Uses web and mobile features"| forma
    forma -->|"Sends transactional email via SMTP"| email
    email -->|"Delivers links"| lifter
    cloudflare -->|"Routes HTTPS traffic"| forma
    forma -->|"Stores backups, serves media"| objstore
    monitor -->|"Probes public health endpoint"| forma
    datasets -->|"Imported by a repeatable process"| forma
    play -->|"Installs and updates the app"| lifter
```

| Element | Responsibility | Requirements |
|---|---|---|
| Guest | Registers (UC-01), signs in (UC-02), resets a password (UC-03) | ACC-01..04 |
| Lifter | All R1 use cases UC-04 to UC-23 | All R1 FRs |
| Trainer and Admin | Trainer, admin and moderation features | R3 to R4 (PROG-12..18, TRN, ADM) |
| Email provider | Delivers email verification and password reset messages | SW-03 |
| Cloudflare | Public DNS, TLS, the tunnel to the home server, optional caching and rate limiting | COM-01, RK-2 |
| Object storage | Off-site encrypted backups and public exercise media | NFR-10, EXER-02 |
| Uptime and job monitors | Alert when the API is down for 5 minutes or a backup job misses its schedule | NFR-09, NFR-14 |
| Open exercise datasets | Source of the built-in library, with license and attribution recorded per exercise | EXER-03, SW-04 |

### 3.2 Level 2: containers

```mermaid
flowchart TB
    lifter["Lifter<br/>[Person]"]

    subgraph device["Android phone"]
        app["Android app<br/>[Container: React Native, Expo, TypeScript]<br/>All lifter features, works offline"]
        localdb[("Local database<br/>[Container: SQLite]<br/>Full copy of the user's data,<br/>outbox, sync state")]
        secure["Secure storage<br/>[Container: Android Keystore]<br/>Refresh token"]
    end

    browser["Web app<br/>[Container: Next.js, TypeScript, R3]<br/>History, records, charts, program editing,<br/>public programs"]

    subgraph edge["Cloudflare edge"]
        cfedge["Edge proxy<br/>[Container: Cloudflare]<br/>TLS, WAF, rate limits"]
    end

    subgraph server["Server host: Docker Compose"]
        tunnel["Tunnel connector<br/>[Container: cloudflared]<br/>Outbound-only connection to Cloudflare"]
        api["API application<br/>[Container: Spring Boot, Java]<br/>REST API, auth, sync, business rules"]
        db[("System database<br/>[Container: PostgreSQL]<br/>Users, training data, change feed,<br/>sync log")]
        backup["Backup job<br/>[Container: pg_dump and restic]<br/>Daily encrypted off-site backup"]
        web["Web server<br/>[Container: Next.js server, R3]"]
    end

    email["Email provider<br/>[External]"]
    objstore["Object storage<br/>[External]"]
    monitor["Uptime monitor<br/>[External]"]

    lifter --> app
    lifter --> browser
    app <-->|"Reads and writes, reactive queries"| localdb
    app --> secure
    app -->|"HTTPS JSON, /api/v1, sync push and pull"| cfedge
    app -->|"HTTPS, exercise images"| objstore
    browser -->|"HTTPS"| cfedge
    cfedge -->|"Tunnel"| tunnel
    tunnel -->|"HTTP on the internal network"| api
    tunnel -->|"HTTP, R3"| web
    web -->|"HTTP JSON, server side"| api
    api -->|"JDBC"| db
    api -->|"SMTP over TLS"| email
    backup -->|"pg_dump"| db
    backup -->|"restic over HTTPS"| objstore
    monitor -->|"HTTPS health probe"| cfedge
```

| Container | Technology | Responsibility | Key requirements |
|---|---|---|---|
| Android app | React Native, Expo, TypeScript | UI, local business rules, rest timer, sync engine | All R1 FRs, NFR-01, 02, 08, 15, 16 |
| Local database | SQLite (expo-sqlite, Drizzle ORM) | Durable local store, outbox, sync cursors | SW-01, NFR-01, LOG-09 |
| Secure storage | expo-secure-store (Android Keystore) | Refresh token and device key material | SEC-02 |
| Web app (R3) | Next.js | Online web client; server-side rendering of public program pages | WEB-01, 02, PROG-11, 17 |
| Edge proxy | Cloudflare | TLS 1.2+, DDoS protection, coarse rate limiting | COM-01, NFR-05 |
| Tunnel connector | cloudflared | Outbound-only tunnel: no open inbound ports on the home network | RK-2 |
| API application | Spring Boot, Java | REST API, authentication, authorization, sync protocol, server-side business rules | All server-side FRs, NFR-03, 05, 06, 12, 14 |
| System database | PostgreSQL | System of record for all users | NFR-10, NFR-11 |
| Backup job | pg_dump, restic, cron | Daily encrypted backups with retention to object storage | NFR-10, BR-OWN-05 |

The R1 deployment has no web container; it is added in R3 without changing the API.

### 3.3 Level 3: API application components

```mermaid
flowchart TB
    clients["Android and web clients"]

    subgraph apiapp["API application [Spring Boot]"]
        subgraph platform["Platform (cross-cutting)"]
            web["HTTP layer<br/>generated OpenAPI interfaces,<br/>problem+json errors, validation"]
            sec["Security<br/>JWT validation, session check,<br/>rate limiting"]
            obs["Observability<br/>JSON logs, Actuator, metrics"]
        end

        identity["identity<br/>registration, email verification,<br/>sign-in, sessions, password reset"]
        account["account<br/>profile, preferences,<br/>devices, R3 export and deletion"]
        catalog["catalog<br/>built-in exercises, import,<br/>catalog change feed"]
        exercises["exercises<br/>custom exercises,<br/>personal exercise notes"]
        programs["programs<br/>program aggregate,<br/>program progress, active program"]
        training["training<br/>workouts, skipped entries,<br/>history"]
        records["records<br/>PR computation for web and<br/>trainer views, R3"]
        sync["sync<br/>push and pull orchestration,<br/>change feed, conflict policies,<br/>batch idempotency, sync log, tombstones"]
        notify["notification<br/>localized email templates,<br/>SMTP adapter"]
        kernel["shared kernel<br/>IDs, units, versions, clock,<br/>domain event types"]
    end

    db[("PostgreSQL")]
    smtp["Email provider"]

    clients --> web
    web --> sec
    sec --> identity
    sec --> account
    sec --> catalog
    sec --> exercises
    sec --> programs
    sec --> training
    sec --> records
    sec --> sync
    sync -->|"SyncUnitHandler port"| exercises
    sync -->|"SyncUnitHandler port"| programs
    sync -->|"SyncUnitHandler port"| training
    sync -->|"SyncUnitHandler port"| account
    sync -->|"catalog changes"| catalog
    records -->|"reads history via query API"| training
    identity -->|"UserRegistered, PasswordResetRequested events"| notify
    notify --> smtp
    identity --> db
    account --> db
    catalog --> db
    exercises --> db
    programs --> db
    training --> db
    sync --> db
```

| Module | Owns (data and rules) | Release |
|---|---|---|
| identity | Users' credentials, email verification and reset tokens, sessions and refresh tokens, sign-in lockout (BR-ACC-01, 03, 04, 05, 07) | R1 |
| account | Display name, preferences sync unit (BR-OWN-04), registered devices, export and deletion (BR-OWN-05, 06) | R1 (export and deletion R3) |
| catalog | Built-in exercises with source and license (EXER-03, SW-04), media references, catalog change feed | R1 |
| exercises | Custom exercises (BR-EX-01..05), personal exercise notes (BR-EX-04) | R1 |
| programs | Program aggregate (Program, Week, ProgramWorkout, PlannedExercise, PlannedSet), program progress and active program (BR-PROG-01..10) | R1 |
| training | Workout aggregate (Workout, WorkoutExercise, WorkoutSet), skipped entries, history queries (BR-LOG) | R1 |
| records | Server-side PR computation (BR-PR) for the web and trainer views | R3 |
| sync | Push and pull endpoints, per-user change sequence, batch idempotency, conflict policies, sync log, tombstone purge (BR-SYNC-01..09) | R1 |
| notification | Email composition (EN and ES) and delivery | R1 |
| body | Bodyweight and measurement entries (sync units) | R2 |
| publishing | Public programs, likes, reports, ranking (BR-PUB) | R3 |
| coaching | Trainer applications, trainer–trainee links, sending programs, trainee data access (TRN) | R4 |
| administration | Admin approvals, aggregate statistics (ADM-01, BR-OWN-07) | R4 |
| social | Follows, profile visibility (SOC) | R5 |
| billing and entitlements | Plans, subscriptions, feature access decisions (NFR-17) | R6 |

**Sync as an orchestrator, not an owner.** The `sync` module owns the protocol (sequence numbers, cursors, batch
records, the sync log and tombstone bookkeeping) but not the training data. Each data-owning module implements a
`SyncUnitHandler` port for its unit types (program, workout, custom exercise, note, preferences, and later body
entries). The handler validates a unit snapshot against its module's business rules, applies it through its own
repository and declares its conflict policy. Adding a synchronized entity in a later release means adding one
handler, with no change to the protocol. See [sync-architecture.md §4](sync-architecture.md#4-server-design).

### 3.4 Level 3: Android app components

```mermaid
flowchart TB
    user["Lifter"]

    subgraph appc["Android app [Expo, React Native]"]
        ui["Screens and navigation<br/>Expo Router, components,<br/>theme, accessibility"]
        i18n["Localization<br/>i18next, locale and unit formatting"]
        state["UI state stores<br/>Zustand: workout screen,<br/>rest timer, sync status"]
        features["Feature services<br/>use cases: logging, programs,<br/>library, history, records, settings"]
        domain["Domain rules<br/>@forma/domain package: PRs, program position,<br/>value rules, unit conversion"]
        repos["Repositories<br/>Drizzle ORM queries,<br/>live queries, transactions"]
        outbox["Outbox writer<br/>marks changed sync units<br/>in the same transaction"]
        syncengine["Sync engine<br/>scheduler, push, pull, apply,<br/>backoff, status"]
        auth["Session manager<br/>tokens, refresh, sign-out wipe"]
        apiclient["API client<br/>@forma/api-client, generated from OpenAPI"]
        timer["Rest timer service<br/>timer state, scheduled alert,<br/>ongoing notification"]
        migrations["Schema migrations<br/>run at start-up, before any query"]
    end

    sqlite[("SQLite")]
    securestore["Secure storage"]
    notif["Android notifications<br/>and alarms"]
    apiserver["Forma API"]

    user --> ui
    ui --> state
    ui --> i18n
    ui --> features
    features --> domain
    features --> repos
    features --> timer
    repos --> outbox
    repos --> sqlite
    outbox --> sqlite
    migrations --> sqlite
    syncengine --> sqlite
    syncengine --> apiclient
    syncengine --> auth
    auth --> apiclient
    auth --> securestore
    apiclient -->|"HTTPS"| apiserver
    timer --> notif
    state --> ui
```

| Component | Responsibility | Requirements |
|---|---|---|
| Screens and navigation | File-based routes, deep links for email verification and password reset, one-handed workout screen | UI-01..06, NFR-15, NFR-16 |
| Localization | Translation resources (EN, ES), locale-aware number, date and unit formatting | NFR-08, UI-03, UI-04 |
| UI state stores | Short-lived UI state that does not belong in the database (open sheets, timer tick) | NFR-02 |
| Feature services | Use cases from UC-04 to UC-23; each runs one local transaction | All R1 FRs |
| Domain rules | Pure TypeScript implementation of BR-PR, BR-PROG-03..09, BR-LOG-06..12, BR-OWN-04 | STAT-01, 02, PROG-09, LOG-04..15 |
| Repositories | Typed SQL through Drizzle; reactive queries re-render screens after writes | SW-01, NFR-02 |
| Outbox writer | Records each changed sync unit in the same transaction as the data change | NFR-01, BR-SYNC-09 |
| Sync engine | Triggers (BR-SYNC-08), batching, retries (BR-SYNC-06), applying server changes, sync status | SYNC-01..04 |
| Session manager | Access token in memory, refresh token in secure storage, refresh with rotation, local data wipe on sign-out | ACC-03, 06, 07, SEC-02 |
| Rest timer service | Persisted timer state, end-of-rest alert scheduled with the OS, ongoing countdown notification | TIMER-01..04, BR-TIMER-01..04 |
| Schema migrations | Versioned local schema; migrations in a transaction, with a pre-migration copy of the database file | NFR-01 |

**Write path of a user action** (for example completing a set, UC-14): the screen calls a feature service; the
service validates with the domain rules, then in one SQLite transaction writes the set and (for finished
workouts and every non-workout unit) upserts the unit's outbox row; the reactive query re-renders the screen.
The in-progress workout is never added to the outbox until it is finished (BR-SYNC-09). The network is not
involved.

### 3.5 Web app (R3) components

The Next.js web app is online-only. It uses the same generated API client and the same `@forma/domain` package
for formatting and units. Authentication uses a backend-for-frontend pattern: the Next.js server holds the
refresh token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie and calls the API on behalf of the browser,
so tokens are never readable by page scripts. Public program pages (PROG-11, PROG-17) are rendered on the server
for search-engine visibility. The web app is detailed in Phase 6 before R3.

---

## 4. Repository and code organization

The repository is a monorepo. TypeScript packages are managed with pnpm workspaces and Turborepo; the server is a
Gradle build in the same repository ([ADR-0009](adr/0009-monorepo-with-pnpm-and-turborepo.md)).

```
forma/
├─ app/                      Android app (Expo, React Native)
├─ web/                      Web app (Next.js), from R3
├─ server/                   Spring Boot application (Gradle, Kotlin DSL)
├─ packages/
│  ├─ api-contract/          openapi.yaml (source of truth), lint rules, examples
│  ├─ api-client/            TypeScript types and fetch client generated from the contract
│  ├─ domain/                Shared TypeScript business rules (PR, program position, value rules, units)
│  ├─ i18n/                  Shared translation resources (EN, ES) and locale helpers
│  └─ config/                Shared TypeScript, ESLint and Prettier configuration
├─ test-vectors/             Language-neutral JSON test cases for business rules and sync scenarios
├─ infra/                    Docker Compose files, tunnel configuration, backup scripts, runbooks
└─ docs/                     Design documentation
```

The server reads `packages/api-contract/openapi.yaml` at build time to generate its interfaces, and runs the
`test-vectors/` cases against its Java implementation of the same rules (see §6, NFR-13).

---

## 5. Deployment

### 5.1 R1 to R3: home server behind a tunnel

```mermaid
flowchart LR
    subgraph phone["Android phone"]
        appnode["Forma app<br/>SQLite"]
    end

    subgraph cf["Cloudflare (free plan)"]
        dns["DNS and TLS<br/>api.domain, app.domain"]
        waf["WAF and rate limiting rules"]
        cftun["Tunnel endpoint"]
    end

    subgraph home["Home network: old laptop, Ubuntu Server LTS"]
        subgraph compose["Docker Compose project: forma"]
            cfd["cloudflared<br/>outbound only"]
            apic["api<br/>Spring Boot, JRE 25<br/>non-root, read-only FS"]
            pg[("postgres<br/>PostgreSQL 18<br/>named volume")]
            bk["backup<br/>cron, pg_dump, restic"]
            webc["web<br/>Next.js, from R3"]
        end
        disk[("Encrypted disk<br/>pgdata volume, local dump cache")]
    end

    subgraph ext["External services (free tiers)"]
        mail["Email provider<br/>SMTP"]
        r2["Object storage<br/>backups bucket, media bucket"]
        up["Uptime monitor<br/>5 min HTTPS probe"]
        hc["Job monitor<br/>backup heartbeat"]
        ghcr["Container registry<br/>GHCR"]
    end

    appnode -->|"HTTPS 443"| dns
    dns --> waf --> cftun
    cfd -->|"Outbound QUIC or HTTP2 over TLS"| cftun
    cfd -->|"http://api:8080"| apic
    cfd -.->|"http://web:3000, R3"| webc
    apic -->|"jdbc, internal network"| pg
    bk -->|"pg_dump"| pg
    bk -->|"restic, HTTPS"| r2
    bk -->|"heartbeat ping"| hc
    apic -->|"SMTP 587 STARTTLS"| mail
    up -->|"GET /api/v1/health"| dns
    pg --- disk
    appnode -->|"exercise images, HTTPS"| r2
    apic -.->|"pulls image on deploy"| ghcr
```

| Node | Details |
|---|---|
| Host | The old laptop runs Ubuntu Server LTS with Docker Engine and the Compose plugin. Its battery acts as a small UPS; the BIOS is set to power on after AC loss and the lid switch is ignored. Hardening is in [security-architecture.md §8](security-architecture.md#8-home-server-hardening). |
| `cloudflared` | Opens an outbound-only connection to Cloudflare. The router has no port forwarding, which also removes the need for a static IP or dynamic DNS (CI-1). |
| `api` | Stateless Spring Boot container built in CI and published to the GitHub Container Registry. Flyway migrations run at start-up. Only the internal Docker network can reach it; the management port (Actuator) is not routed through the tunnel. |
| `postgres` | PostgreSQL on a named volume, reachable only on the internal network. Tuned for a small host (shared buffers ~25 % of the RAM given to it). |
| `backup` | A small image with `pg_dump` and `restic`. Daily at 03:30 local time: `pg_dump -Fc`, then `restic backup` to object storage, then `restic forget --keep-daily 7 --keep-weekly 4 --prune`, then a heartbeat ping. A missing heartbeat raises an alert. |
| `web` | Added in R3. The Next.js server is self-hosted in the same Compose project. |
| Object storage | Two buckets: a private one for restic repositories, and a public, cache-fronted one for exercise media so that images do not use the home uplink. |
| Monitors | An external uptime monitor probes the public health endpoint every 5 minutes through the whole chain (Cloudflare, tunnel, API, database) and alerts by email and mobile push after it fails for 5 minutes (NFR-14). A job monitor alerts when the backup heartbeat is late. |

**Deployment process.** CI builds, tests and publishes a versioned API image to the container registry on every
merge to `main`. Deployment is pull-based and needs no inbound access: on the host, a script pulls the tagged
image, takes a pre-deploy database dump, runs `docker compose up -d` and waits for the readiness check, and rolls
back to the previous tag if readiness fails. CI never holds credentials for the home server.

**Android distribution.** Release builds are produced by CI (EAS Build or a Gradle build after `expo prebuild`)
and published to Google Play testing tracks during R1 and R2 (no public launch before R3).

### 5.2 Later target: small VPS

The same Compose project runs on a $5–15/month VPS (2 vCPU, 2–4 GB RAM, Linux LTS) with no code change (NFR-11).

```mermaid
flowchart LR
    users["Android and web clients"]
    subgraph cf2["Cloudflare"]
        edge2["DNS, TLS, WAF"]
    end
    subgraph vps["VPS: Linux LTS, Docker Compose"]
        cfd2["cloudflared"]
        api2["api"]
        web2["web"]
        pg2[("postgres")]
        bk2["backup"]
    end
    r22["Object storage<br/>backups, media"]
    mail2["Email provider"]

    users --> edge2 --> cfd2
    cfd2 --> api2
    cfd2 --> web2
    api2 --> pg2
    bk2 --> pg2
    bk2 --> r22
    api2 --> mail2
```

Migration runbook (target ≤ 2 hours, NFR-11):
1. Provision the VPS, install Docker, apply the same hardening baseline, copy the `infra/` Compose files.
2. Place the environment and secret files (kept in the operator's password manager, never in git).
3. Put the home server in maintenance mode (the app keeps working offline, NFR-09), take a final backup.
4. Restore the latest restic snapshot into the new `postgres` volume and start the stack.
5. Move the tunnel: install the existing tunnel credentials on the VPS and stop `cloudflared` at home. DNS does
   not change, so clients need no update.
6. Verify the health endpoint, a test sign-in and a test sync; re-enable the monitors.

Keeping the tunnel on the VPS is optional: the VPS could expose ports 80 and 443 directly with a reverse proxy,
but keeping the tunnel preserves the zero-open-port posture and the same TLS setup.

**Scaling beyond one host** (not planned before R6): the API is stateless except for in-memory rate-limit buckets
and the session cache, which would move to PostgreSQL or a shared cache; the database would move to a managed
PostgreSQL service. The architecture does not depend on either change.

---

## 6. Cross-cutting concerns

| Concern | Approach | Detail |
|---|---|---|
| Identifiers | UUIDv7 generated by the device for every synchronized record (BR-SYNC-01); time-ordered for index locality. Server-created records also use UUIDv7. | [sync-architecture.md](sync-architecture.md) |
| Units and values | Canonical storage in kg, cm, s and m (BR-OWN-04); weights stored as exact decimals to the gram, on the 0.25 kg or the 0.5 lb grid (BR-LOG-07); conversion only at display time | Phase 5 |
| Time | Instants in UTC plus the device's time-zone offset at the time (BR-LOG-11). The server clock assigns nothing that decides a conflict (BR-SYNC-02). | Phase 5 |
| Business rules in two languages | Rules needed offline are implemented in TypeScript (`@forma/domain`) and the ones the server needs in Java. Both run the same `test-vectors/` cases in CI, so they cannot drift. | [ADR-0011](adr/0011-shared-business-rules-verified-by-test-vectors.md) |
| Localization | Clients own all user-facing text (NFR-08). The API returns machine-readable error codes that clients translate. Emails are rendered by the server in the user's language. | [api-design.md §6](api-design.md#6-error-model) |
| Validation | Clients validate for fast feedback; the server re-validates every request against the contract and the business rules (SEC-03). | [security-architecture.md](security-architecture.md) |
| Authorization | Every request is scoped to the authenticated user; ownership is checked in the application layer of each module; roles and entitlements are claims evaluated by one policy component (NFR-06, NFR-17). | [security-architecture.md §4](security-architecture.md#4-authorization) |
| Observability | Structured JSON logs with request and batch IDs, Actuator health, Micrometer metrics, external monitors | [tech-stack.md §7](tech-stack.md#7-operations-and-observability) |
| Feature access (R6) | An `entitlements` component answers "can this user use feature X" from their plan; paid features never change the data model (NFR-17). | §7 |

---

## 7. Evolution by release

| Release | Architectural changes | What stays the same |
|---|---|---|
| R2 | `body` module and body-entry sync unit; charts computed on the device from local history; progress photos stored only in app storage (never synced, BODY-04) | Sync protocol, API style, deployment |
| R3 | `web` container (Next.js) and BFF authentication; resource endpoints for programs, workouts, history and records; `records` and `publishing` modules; export and account deletion in `account`; privacy policy | Android app, sync protocol |
| R4 | `coaching` and `administration` modules; role claims (trainer, admin); trainer read access through an explicit access policy that checks the trainer–trainee link; programs sent as copies (BR-OWN-02) through the existing program sync unit | Ownership model: every record still has exactly one owner |
| R5 | `social` module; follow graph; profile visibility | Stats stay private (SOC-01) |
| R6 | Google and Apple sign-in in `identity` (OpenID Connect), iOS build of the same Expo app, `billing` and `entitlements` modules, more locales | Data model (NFR-17), sync protocol |

---

## 8. Quality-attribute scenarios

Each scenario maps a non-functional requirement to the architectural tactics that satisfy it and the way it is
verified.

| NFR | Scenario (source, stimulus, environment, response, measure) | Tactics |
|---|---|---|
| NFR-01 Data durability | The OS kills the app (or the phone reboots) one second after the lifter marks a set done in airplane mode. On restart, the in-progress workout shows that set as done. 0 lost confirmed changes. | A change is "confirmed" only after its SQLite transaction commits; WAL journal mode with `synchronous=FULL`, so a committed transaction survives power loss; outbox written in the same transaction; migrations transactional with a pre-migration copy; idempotent, atomic sync batches; server never deletes a losing version (sync log, conflict copy). |
| NFR-02 Local responsiveness | The lifter taps "done" on a pre-filled set during a workout with 40 sets on the reference device. The set is saved and the UI updated in ≤ 100 ms p95. | Local-first writes; no network on the action path; small single-row transactions; indexes on workout and exercise keys; reactive queries scoped to the visible workout; PR check against a precomputed per-exercise best-values table instead of scanning history. |
| NFR-03 API latency | 20 concurrent users sync and browse on the home server. Standard requests respond in ≤ 300 ms p95 at the server. | Stateless API on virtual threads; HikariCP pool sized to the host; indexed per-user change feed (`user_id, seq`); bounded batch and page sizes; catalog changes cached; JSON payloads per unit rather than per row. Verified by k6 before each release. |
| NFR-04 Sync latency | Connectivity returns while the app is in the foreground with 3 finished workouts pending. They reach the server within 30 s. | Connectivity listener triggers sync immediately and resets the backoff; single-flight sync loop; batches sized to finish in one request each; no polling delay on the trigger path. |
| NFR-05 Authentication security | An attacker tries passwords against one account from many IPs. After 10 failures in 15 min the account's sign-in is blocked for 15 min; all traffic is TLS. | Argon2id hashing; per-account lockout stored in the database; per-IP token buckets in the API and at the edge; TLS at Cloudflare and inside the tunnel; refresh token rotation with reuse detection; revocable sessions. |
| NFR-06 Authorization | A signed-in user requests or pushes a record that belongs to another user. The request is rejected and logged; no data is returned or changed. | User identity taken only from the validated token; every query scoped by owner; ownership check on every pushed unit ID; per-endpoint authorization tests generated from the contract's operation list. |
| NFR-07 Privacy | A user's training data is requested by anyone other than its owner (including an admin, BR-OWN-07). It is not returned. | Owner-scoped access; admin features use aggregates only; minimal personal data; log redaction; privacy controls described in [security-architecture.md §10](security-architecture.md#10-privacy-and-law-1581-of-2012). |
| NFR-08 Localization | A Spanish-speaking user switches the language. Every screen is in Spanish without a restart. | All strings in translation files; i18next runtime language switch; server returns codes, not sentences; CI checks for missing keys and hard-coded strings. |
| NFR-09 Availability | The home server loses power for 6 hours. Lifters keep logging; changes sync after recovery; monthly uptime ≥ 95 %. | Offline-first client; automatic container restart; host powers on after AC loss; tunnel reconnects automatically; external monitor alerts the operator. |
| NFR-10 Backup and recovery | The laptop's disk fails. Service is restored on another machine from the last nightly backup, losing at most 24 h, within 48 h. | Daily encrypted restic backups off-site; 7 daily and 4 weekly snapshots; backup heartbeat monitoring; monthly restore drill into a scratch container; devices re-push changes made after the backup, because the server's lower cursor triggers a full resync (see [sync-architecture.md §9](sync-architecture.md#9-recovery-and-resynchronization)). |
| NFR-11 Portability | The operator moves the server to a VPS by following the runbook, in ≤ 2 h, without code changes. | Everything in containers; configuration and secrets only in environment files; migrations applied at start-up; tunnel decouples DNS from the host's IP. |
| NFR-12 Maintainability | A developer changes the e1RM rule. Only the domain package of each side changes, and domain coverage stays ≥ 80 %. | Hexagonal modules with a pure domain core; module boundaries verified by tests; OpenAPI contract as the single API definition. |
| NFR-13 Test automation | A pull request breaks BR-PROG-09. CI fails and merging is blocked. | Every BR has tests in the domain layer; shared test vectors run on both implementations; required status checks on `main`. |
| NFR-14 Observability | The database container stops at 02:00. An alert is sent within 5 minutes of continuous health-check failure. | Health endpoint includes a database check; external probe every 5 minutes; structured logs for errors, authentication events and sync batches. |
| NFR-15, NFR-16 Accessibility and usability | A lifter completes a pre-filled set with one thumb tap of a ≥ 48 dp target. | Design system tokens enforce contrast and target size; workout screen primary action placed in the thumb zone; accessibility checks in component tests. |
| NFR-17 Extensibility for paid features | A paid feature is introduced in R6. No existing table or sync unit changes. | Entitlement checks behind one policy interface; plans stored separately from training data. |

---

## 9. Architectural risks and mitigations

| Risk | Relation | Mitigation in the architecture |
|---|---|---|
| Sync defects corrupt or lose data | RK-3 | Server-side conflict resolution only; state-based full-unit snapshots; property-based tests that replay random multi-device histories and check convergence; sync log keeps every overwritten version for 90 days |
| Business rules drift between TypeScript and Java | NFR-13 | Shared JSON test vectors executed by both test suites |
| Rest-timer alerts delayed by Android power management | RK-4 | Alert scheduled with the OS at the timer's end time, exact alarms when the user allows them, ongoing notification; an early spike tests the approach on several vendors' phones |
| Home host compromise | RK-2 | No inbound ports, non-root containers, internal-only database, encrypted disk, encrypted backups, patching, monitoring |
| Home host failure | RK-1 | Offline-first client, off-site backups, tested restore, portable Compose deployment |
| Free-tier changes at providers | CB-2 | Every external service sits behind a standard protocol (SMTP, S3 API, HTTPS probes), so providers are interchangeable |
