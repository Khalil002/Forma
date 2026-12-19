# Forma: Technology stack

This document lists every technology Forma uses, with its version line, purpose, the reason it was chosen and the
alternatives that were rejected. The core stack (Spring Boot, PostgreSQL, React Native with Expo, Next.js,
OpenAPI) is a constraint of the project (CT-1, SRS §2.5); this document justifies it and selects the supporting
technologies.

Version lines are those current in December 2026. Patch versions are not pinned here: they are pinned in the build
files and updated by automated dependency pull requests.

**Licensing.** The repository is public and the product may become commercial (CD-1, O5). Every technology below
is under a license that allows commercial use (Apache 2.0, MIT, BSD, PostgreSQL License or similar). Tools that are
only run, never distributed with Forma (for example k6, AGPL-3.0), are acceptable. CI runs a license report for
both the Gradle and the pnpm dependency trees and fails on copyleft licenses in shipped code.

---

## 1. Summary

| Layer | Choice |
|---|---|
| Server language and runtime | Java 25 (LTS), Eclipse Temurin |
| Server framework | Spring Boot 4.2 line: Spring Web MVC, Spring Security, Spring Data JPA, Spring Modulith |
| Database | PostgreSQL 18 |
| Migrations | Flyway (open-source edition) |
| Server build | Gradle with Kotlin DSL and version catalog |
| Server tests | JUnit Jupiter, AssertJ, Mockito, Testcontainers, ArchUnit, Spring Modulith tests, jqwik |
| Mobile | Expo SDK 58 (React Native 0.88, New Architecture), TypeScript |
| Mobile storage | expo-sqlite with Drizzle ORM |
| Mobile state | Database live queries, Zustand for UI state, TanStack Query for online-only calls |
| Navigation | Expo Router |
| Localization | i18next, react-i18next, expo-localization, `Intl` |
| Notifications | expo-notifications plus a small local Expo module for the countdown notification |
| Secure storage | expo-secure-store |
| Web (R3) | Next.js (current stable major at the start of R3), React, TanStack Query |
| Monorepo | pnpm workspaces, Turborepo |
| API contract | OpenAPI 3.1, Spectral, oasdiff |
| Code generation | openapi-generator (server interfaces and DTOs), openapi-typescript and openapi-fetch (TypeScript client) |
| Email | Transactional email provider over SMTP (Resend; Brevo as fallback) |
| CI/CD | GitHub Actions, GitHub Container Registry, EAS Build |
| Observability | Spring Boot Actuator, Micrometer, structured JSON logs, UptimeRobot, Healthchecks.io, Sentry |
| Hosting | Docker Engine and Compose, Cloudflare Tunnel, Ubuntu Server LTS |
| Backups | pg_dump and restic to Cloudflare R2 |

---

## 2. Server

### 2.1 Java 25 (LTS)

| | |
|---|---|
| Version line | Java 25 LTS (Eclipse Temurin builds) |
| Purpose | Server language and runtime |
| Why | The current long-term-support release. Virtual threads (stable since 21) let the API use simple blocking code with high concurrency on a small host; records, sealed interfaces and pattern matching keep the domain model concise (for example, sync outcomes as a sealed hierarchy). Spring Boot 4 supports it fully. A five-year-plus support horizon covers all planned releases. |
| Rejected | **Java 21 LTS**: fully supported, but starting a new project on the older LTS only shortens its support window. **Kotlin**: excellent with Spring, but Java is the stated constraint (CT-1) and the more common skill for the portfolio's audience. |

### 2.2 Spring Boot 4.2 line

| | |
|---|---|
| Version line | Spring Boot 4.2.x (Spring Framework 7, Spring Security 7, Hibernate ORM 7, Jackson 3) |
| Purpose | Application framework: HTTP, dependency injection, configuration, persistence, security, observability |
| Why | Current stable line. Spring Boot is the stated constraint; the 4.x generation brings first-class API versioning support, JSpecify null-safety, built-in structured logging and modular auto-configuration. The project follows each new minor release while it is in open-source support. |
| Rejected | **Spring Boot 3.5**: in maintenance only; would force a major migration soon after R1. **Quarkus, Micronaut**: good fits for small containers, but not the chosen stack, and Spring's ecosystem (Security, Modulith, Data) covers every need here. |

Key Spring modules:

| Module | Purpose |
|---|---|
| Spring Web MVC | REST endpoints on virtual threads; `ProblemDetail` support for RFC 9457 errors |
| Spring Security (OAuth2 Resource Server) | JWT validation for access tokens; method-level authorization |
| Spring Data JPA (Hibernate ORM) | Persistence adapters; aggregates mapped to normalized tables |
| Spring Modulith | Declares and verifies module boundaries, publishes domain events between modules, documents modules |
| Spring Boot Actuator | Health, liveness, readiness, metrics |
| Spring Mail | SMTP delivery for transactional email |
| Bean Validation (Hibernate Validator) | Request validation from the generated DTO constraints |

Supporting server libraries:

| Library | License | Purpose |
|---|---|---|
| Nimbus JOSE + JWT (via Spring Security) | Apache 2.0 | Signing (ES256) and validating access tokens |
| Bouncy Castle | MIT-style | Argon2id implementation for Spring Security's `Argon2PasswordEncoder` |
| Bucket4j | Apache 2.0 | In-process token-bucket rate limiting |
| Caffeine | Apache 2.0 | In-memory caches: session status, catalog snapshot |
| MapStruct | Apache 2.0 | Mapping between API DTOs, domain objects and JPA entities |
| uuid-creator (or Hibernate's UUIDv7 generator) | MIT | UUIDv7 for server-created records |
| Thymeleaf (text and HTML templates) | Apache 2.0 | Localized email bodies and the minimal email-link pages of R1 |

### 2.3 PostgreSQL 18

| | |
|---|---|
| Version line | PostgreSQL 18.x (official Docker image); upgrade to 19 planned once its first minor releases are out |
| Purpose | System of record |
| Why | Reliable, free, standard SQL with strong transactional guarantees, which the atomic sync batches need (BR-SYNC-06). `jsonb` stores sync-log snapshots and idempotent batch responses; row locks (`SELECT … FOR UPDATE`) serialize each user's pushes; native UUID type with good index locality for UUIDv7. Version 18 is mature, well supported by Flyway, Testcontainers and hosting providers. |
| Rejected | **PostgreSQL 19**: released in November 2026; adopting it once tooling has caught up carries less risk and costs one in-place upgrade. **MySQL/MariaDB**: weaker JSON and constraint features for this use. **MongoDB**: documents fit the sync snapshots, but relational integrity across exercises, programs and workouts and the stated constraint favour PostgreSQL. **SQLite on the server**: single-writer limits and weaker backup tooling. See [ADR-0004](adr/0004-postgresql-as-system-database.md). |

### 2.4 Flyway

| | |
|---|---|
| Version line | Flyway open-source edition, version managed by Spring Boot |
| Purpose | Versioned, repeatable database migrations, run at application start-up |
| Why | Plain SQL migrations reviewed in pull requests; integrates with Spring Boot and Testcontainers; the same migrations run in tests, CI and production (NFR-11). |
| Rejected | **Liquibase**: more abstraction (XML/YAML changelogs) than needed. **Hibernate schema generation**: not controllable or reviewable. |

### 2.5 Build: Gradle (Kotlin DSL)

| | |
|---|---|
| Purpose | Server build, code generation from the OpenAPI contract, test and coverage tasks, container image build |
| Why | Version catalogs, incremental builds and build cache speed up CI; the OpenAPI generator, JaCoCo and Jib-style image building are available as plugins. |
| Rejected | **Maven**: equally viable and simpler, but slower incremental builds and more verbose plugin configuration for code generation. |

### 2.6 Server testing

| Tool | Purpose |
|---|---|
| JUnit Jupiter (managed by Spring Boot), AssertJ, Mockito | Unit tests of domain and application layers |
| jqwik | Property-based tests: PR rules, program position, and multi-device sync convergence |
| Testcontainers (2.x) | Integration tests against a real PostgreSQL 18 container (no in-memory database substitutes) |
| Spring Boot test slices, `MockMvcTester` | API tests against the generated contract |
| ArchUnit (1.x) | Layering rules inside each module (domain has no Spring or JPA imports; adapters are not referenced by the application layer) |
| Spring Modulith verification | Module dependency rules and event publication tests |
| JaCoCo | Coverage reporting; CI gate of ≥ 80 % on domain packages (NFR-12) |
| k6 | Load tests before each release (NFR-03); run as a tool only |
| OWASP ZAP baseline | Automated security scan of the running stack (NFR-05) |

---

## 3. Mobile app

### 3.1 React Native with Expo

| | |
|---|---|
| Version line | Expo SDK 58 (React Native 0.88, React 19, New Architecture), TypeScript in strict mode |
| Purpose | Android app (and iOS in R6 from the same code base) |
| Why | One TypeScript code base shared with the web app (types, API client, business rules, translations). Expo provides maintained native modules (SQLite, notifications, secure storage, localization), config plugins instead of hand-edited native projects, development builds, and over-the-air updates for JavaScript-only fixes. The New Architecture (JSI) gives synchronous, low-latency access to SQLite for NFR-02. |
| Rejected | **Native Kotlin (Jetpack Compose, Room)**: best Android integration, but no code sharing with the web app and a second language for a solo developer; iOS later would mean a third code base. **Flutter**: strong offline story, but Dart shares nothing with the TypeScript web app and the OpenAPI TypeScript client. **Bare React Native without Expo**: more native maintenance for no benefit. See [ADR-0006](adr/0006-react-native-with-expo.md). |

### 3.2 On-device database: expo-sqlite with Drizzle ORM

| | |
|---|---|
| Version line | expo-sqlite (bundled with the Expo SDK), Drizzle ORM and drizzle-kit (current stable) |
| Purpose | The local source of truth: domain tables, outbox, sync state, timer state |
| Why | expo-sqlite is first-party, released in lockstep with the SDK, supports WAL mode, synchronous and asynchronous APIs, change listeners, and an optional SQLCipher build. Drizzle adds typed schema and queries in TypeScript, generated SQL migrations bundled into the app, and `useLiveQuery` for reactive screens. Using plain SQLite tables leaves the sync protocol fully under Forma's control. |

Alternatives compared:

| Option | Strengths | Weaknesses for Forma | Verdict |
|---|---|---|---|
| **expo-sqlite + Drizzle ORM** | First-party driver; typed queries and migrations; live queries; no imposed sync model; Apache 2.0/MIT | Drizzle's migration tooling for Expo is younger than server-side tools; reactive queries are table-level | **Chosen** |
| WatermelonDB | Mature lazy-loading, reactive models; built-in sync primitives | Its sync protocol is timestamp-based with client-side per-column merges, which conflicts with BR-SYNC-02 (server versions, no device clocks) and BR-SYNC-03 (program conflict copies); needs a native adapter and Babel decorators; slower release cadence | Rejected |
| op-sqlite | Fastest JSI SQLite binding; SQLCipher, extensions | Third-party native module; raw SQL without types unless combined with an ORM (Drizzle supports it, so this is a possible later swap) | Kept as a fallback driver if performance requires it |
| expo-sqlite with raw SQL | No extra dependency | No typed queries or migration tooling; more hand-written mapping code | Rejected |
| Realm / Atlas Device Sync | Built-in sync | Device Sync has been deprecated by its vendor; proprietary sync service | Rejected |

See [ADR-0007](adr/0007-expo-sqlite-with-drizzle.md).

### 3.3 State management

| Kind of state | Tool | Reason |
|---|---|---|
| Persistent domain data (programs, workouts, exercises) | SQLite via Drizzle live queries | The database is the source of truth; no second copy in memory to keep consistent |
| Ephemeral UI state (current set focus, open sheets, rest-timer tick, sync status banner) | Zustand | Tiny, unopinionated, MIT; stores live outside React so the sync engine and timer service can update them |
| Online-only server calls (sign-in, account settings, R3 web data) | TanStack Query | Caching, retries and request de-duplication for calls that have no local copy |

**Rejected:** Redux Toolkit (more ceremony than this app needs; would duplicate the database), MobX (implicit
reactivity is harder to trace), TanStack Query as the store for synced data (its cache is not a durable offline
store).

### 3.4 Navigation: Expo Router

File-based routing on top of React Navigation, bundled with the Expo SDK. It gives typed routes and built-in deep
linking, which the email verification and password reset links need (Android App Links). **Rejected:** React
Navigation configured by hand (equivalent capabilities, more boilerplate, deep links configured separately).

### 3.5 Localization: i18next

| | |
|---|---|
| Libraries | i18next, react-i18next, expo-localization, the platform `Intl` APIs |
| Why | Mature, MIT, works identically in the mobile app and Next.js, supports plurals, interpolation, namespaces and runtime language switching without restart (AC-ACC-05-2). expo-localization supplies device language and region for BR-ACC-02. `Intl.NumberFormat` and `Intl.DateTimeFormat` format numbers, dates and units (UI-04). Translation files live in `packages/i18n` and are checked in CI for missing keys (NFR-08). |
| Rejected | **FormatJS / react-intl**: ICU message syntax is powerful but heavier; **Lingui**: compile step and smaller ecosystem. |

### 3.6 Notifications and the rest timer

| | |
|---|---|
| Libraries | expo-notifications; a small local Expo module (Kotlin) for the ongoing countdown notification |
| Why | expo-notifications schedules the end-of-rest alert with the OS at the timer's end time, so the alert fires when the app is in the background or the screen is locked (TIMER-04, BR-TIMER-03), uses notification channels for sound and vibration, and handles the Android 13+ notification permission. Android's native chronometer notification (a countdown rendered by the system) is not exposed by expo-notifications, so a ~100-line local module shows and cancels it. When the user allows exact alarms, the alert uses an exact alarm; otherwise it falls back to the OS's inexact scheduling and the app explains the limitation (BR-TIMER-03). |
| Rejected | **Notifee**: covers both needs, but adds a large third-party native dependency for one notification; **a foreground service** that keeps the JavaScript timer running: heavier, needs a special foreground-service type and Play policy justification, and is unnecessary because the alert time is known in advance. |

The timer's state (end time, paused remaining time, source set) is stored in SQLite so it survives app restarts
(BR-TIMER-01, 02). An early technical spike validates alert timing on phones from several vendors (RK-4).

### 3.7 Secure storage: expo-secure-store

Stores the refresh token (SEC-02) using the Android Keystore. The access token is kept only in memory.
**Rejected:** AsyncStorage or SQLite for tokens (not encrypted with hardware-backed keys).

### 3.8 Other mobile libraries

| Library | Purpose |
|---|---|
| expo-image | Cached exercise images with placeholders offline (AC-EXER-02-2) |
| @react-native-community/netinfo | Connectivity changes that trigger sync (BR-SYNC-08) |
| uuid (v7) | Client-generated record IDs (BR-SYNC-01) |
| React Native Reanimated, Gesture Handler | Drag-to-reorder sets, exercises, weeks (PROG-05, LOG-06) |
| Jest, React Native Testing Library | Unit and component tests |
| Maestro | End-to-end tests on an Android emulator, including kill-and-restore and reboot scenarios (NFR-01) |
| Sentry React Native SDK | Crash and error reporting, with personal data scrubbing (optional, see §7) |

---

## 4. Web app (R3)

| | |
|---|---|
| Version line | Next.js, current stable major at the start of R3 (App Router), React, TypeScript |
| Purpose | Online web client: history, records, charts, program editing, public program pages |
| Why | Stated constraint; server-side rendering for public program pages (search visibility); route handlers make a backend-for-frontend for cookie-based authentication; reuses `@forma/api-client`, `@forma/domain` and `@forma/i18n`. Self-hosted as a container in the same Compose project. |
| Rejected hosting | **Vercel Hobby**: its terms do not allow commercial use. A Cloudflare deployment of Next.js remains an option if the home host becomes a bottleneck. |
| Rejected framework | **Vite SPA**: simpler, but no server rendering for public pages and no natural place for the cookie-holding BFF. |

---

## 5. Monorepo and contract tooling

### 5.1 pnpm workspaces and Turborepo

| | |
|---|---|
| Purpose | Manage the TypeScript packages (`app`, `web`, `packages/*`) in one repository with shared configuration |
| Why | pnpm is fast and disk-efficient, with strict dependency resolution that catches undeclared imports; Turborepo caches and orders tasks (`generate`, `lint`, `typecheck`, `test`, `build`) across packages, so CI only rebuilds what changed. Expo supports pnpm monorepos; the app uses the `node-linker=hoisted` setting if a native module requires it. The Gradle server lives in the same repository and is built by its own CI job, triggered by path filters. |
| Rejected | **Nx**: more powerful but heavier and more opinionated than four packages need. **npm or Yarn workspaces without a task runner**: no task caching. **Separate repositories**: the contract, client and rules would drift between them. See [ADR-0009](adr/0009-monorepo-with-pnpm-and-turborepo.md). |

### 5.2 OpenAPI contract and code generation

| Tool | Purpose | Why | Rejected |
|---|---|---|---|
| OpenAPI 3.1 (`packages/api-contract/openapi.yaml`) | Single source of truth for the API (COM-02) | Language-neutral; drives both server and clients | Code-first generation from annotations (springdoc): the contract would follow the code instead of being designed and reviewed first |
| Spectral | Lints the contract against a project ruleset (naming, problem+json responses, pagination, security on every operation) | Apache 2.0, CI-friendly | Redocly CLI lint (good alternative; kept for documentation rendering) |
| oasdiff | Detects breaking changes between the contract on `main` and the pull request | Enforces COM-03 versioning rules automatically | Manual review only |
| openapi-generator (Spring generator, `interfaceOnly`) | Generates Java interfaces and DTOs with validation annotations; controllers implement them | Contract violations become compile errors | Hand-written DTOs. If the generator lags behind a Spring Boot release, only models are generated and the interfaces are hand-written and checked by contract tests |
| openapi-typescript + openapi-fetch | Generates TypeScript types and a typed, ~6 KB fetch client for the app and web | Types only, no runtime framework lock-in; works for the sync engine (not React-bound) and with TanStack Query on the web | **orval**: generates TanStack Query hooks and mocks, convenient for the web but couples generated code to one data-fetching library, while most mobile calls come from the non-React sync engine. **openapi-generator typescript-fetch**: verbose classes |

Generated code is not committed; it is produced by the `generate` task before `typecheck` and `build`, and CI fails
if the contract and generated code are out of date.

---

## 6. External services

### 6.1 Transactional email

The server sends email through plain SMTP (Spring Mail), so the provider can be changed by configuration only.
Free-tier figures below are those published by the providers in December 2026 and are checked again before R1.

| Provider | Free tier | Notes | Verdict |
|---|---|---|---|
| **Resend** | 3,000 emails/month, 100/day | Simple domain setup (SPF, DKIM, DMARC), SMTP and HTTP API, good deliverability, clear dashboard | **Chosen** |
| Brevo | 300 emails/day | Generous daily limit; marketing-oriented product | Fallback |
| Amazon SES | Very low per-email price after the free period | Requires an AWS account and sandbox exit; more setup | Considered for higher volumes |
| Postmark | 100 emails/month on the developer plan | Excellent deliverability; tiny free tier | Rejected for cost |
| Self-hosted SMTP from the home connection | Free | Residential IPs are blocked by most receivers | Rejected |

Forma's R1 volume (verification, re-sends, resets for tens to hundreds of users) is well within any of these
free tiers. A domain name is needed for email authentication and for the tunnel's hostnames.

### 6.2 Object storage

| | |
|---|---|
| Choice | Cloudflare R2 (S3-compatible) |
| Purpose | restic backup repository (private bucket); exercise media (public bucket behind Cloudflare's cache) |
| Why | 10 GB free, no egress fees (restore drills and media downloads cost nothing), S3 API supported by restic. |
| Rejected | **Backblaze B2**: also suitable (10 GB free); kept as the alternative if a second provider is wanted for backups. **AWS S3**: egress charges. |

### 6.3 Monitoring services

| Service | Purpose | Free tier |
|---|---|---|
| UptimeRobot | HTTPS probe of the public health endpoint every 5 minutes; email and app alerts | 50 monitors, 5-minute interval |
| Healthchecks.io | Dead-man's switch for the nightly backup and the disk-space check | 20 checks |
| Sentry | Error and crash reporting for the app and server | Developer plan |

Free plans' terms (including any limits on commercial use) are checked before the public launch in R3; Better Stack is an equivalent alternative for uptime monitoring.

---

## 7. Operations and observability

| Concern | Technology | Detail |
|---|---|---|
| Health | Spring Boot Actuator | Liveness and readiness groups (database included in readiness) on the management port, reachable only inside the Docker network. A public `GET /api/v1/health` returns only `UP` or `DOWN` for the external monitor. |
| Logs | Spring Boot structured logging (ECS JSON format) to stdout; Docker `json-file` driver with size rotation | Every line has timestamp, level, logger, request ID, user ID (opaque UUID, never email) and, for sync, batch ID and outcome counts. Authentication events (sign-in success and failure, lockout, refresh-token reuse, password reset) and every sync batch are logged at INFO (NFR-14). Logs are kept 14 days on the host. |
| Metrics | Micrometer, exposed on the management port | HTTP latency histograms (NFR-03), sync batch sizes and durations, conflict counts by policy, database pool usage. Scraping by an external Grafana stack is optional and can be added without code change. |
| Tracing | Micrometer Tracing (W3C `traceparent`) | Trace and span IDs are added to logs; no trace exporter in R1. |
| Error tracking | Sentry SDKs (MIT) for Spring Boot and React Native | `sendDefaultPii` off; request bodies and breadcrumbs with user data scrubbed; can be disabled by configuration. |
| Alerts | UptimeRobot (API down 5 minutes), Healthchecks.io (backup late, disk above 80 %) | Delivered by email and mobile push to the operator |

---

## 8. Hosting, deployment and backups

| Technology | Version line | Purpose | Why | Rejected |
|---|---|---|---|---|
| Ubuntu Server | Current LTS | Host OS on the laptop and later the VPS | Long support, unattended security upgrades, widely documented | Debian stable (equally good; Ubuntu chosen for TPM-based disk unlock tooling and VPS image availability) |
| Docker Engine and Compose plugin | Current stable | Runs `api`, `postgres`, `backup`, `cloudflared` and later `web` | Reproducible environment on any host (NFR-11) | Kubernetes or k3s: unnecessary operational weight for one host |
| Cloudflare Tunnel (`cloudflared`) | Current stable | Exposes the API without open inbound ports; TLS at Cloudflare's edge | Free, no static IP needed, works behind carrier-grade NAT; adds WAF and rate-limiting rules (RK-2) | Port forwarding with a reverse proxy and dynamic DNS (exposes the home IP and router); Tailscale Funnel (bandwidth and hostname limits); ngrok (free tier limits) |
| Eclipse Temurin JRE 25 base image | 25 | API container | Small, maintained images; runs as a non-root user | Distroless Java images (good alternative; harder to debug) |
| GitHub Container Registry | n/a | Stores versioned API (and later web) images | Free for public repositories, integrated with Actions | Docker Hub (pull-rate limits) |
| pg_dump + restic | PostgreSQL 18 client, restic current stable | Daily logical backups, encrypted and deduplicated, with retention | restic encrypts client-side (AES-256), supports S3, has built-in retention (`forget --keep-daily 7 --keep-weekly 4`) and integrity checks | pgBackRest or WAL-G for point-in-time recovery: more setup than an RPO of 24 h needs; can be added at the VPS stage |

See [ADR-0010](adr/0010-home-hosting-behind-cloudflare-tunnel.md) and
[ADR-0013](adr/0013-encrypted-offsite-backups-with-restic.md).

---

## 9. CI/CD: GitHub Actions

| Workflow | Trigger | Jobs |
|---|---|---|
| `contract` | Changes under `packages/api-contract` | Spectral lint, oasdiff breaking-change check against `main`, regenerate clients and fail on drift |
| `server` | Changes under `server/`, `test-vectors/` or the contract | Gradle build, unit tests, Testcontainers integration tests, ArchUnit and Modulith checks, JaCoCo gate (≥ 80 % domain), test-vector suite, container image build |
| `clients` | Changes under `app/`, `web/`, `packages/` or `test-vectors/` | pnpm install with cache, Turborepo `lint`, `typecheck`, `test`; i18n missing-key and hard-coded-string checks; test-vector suite for `@forma/domain`; Drizzle migration test (upgrade from every released schema) |
| `security` | Every pull request and weekly | CodeQL (Java, TypeScript), dependency review, Trivy scan of the API image, gitleaks secret scan, license report |
| `e2e` | Nightly and before release | Maestro flows on an Android emulator against the Compose stack; OWASP ZAP baseline scan of the API |
| `release` | Merge to `main` (server), version tag (app) | Publish the API image to GHCR; Android release build (EAS Build free tier or local Gradle build) to a Play testing track |

Dependency updates come from Dependabot (Gradle, npm, GitHub Actions, Docker base images), grouped weekly.
`main` is protected: pull requests only, required checks, squash merge, Conventional Commits (CD-2).
