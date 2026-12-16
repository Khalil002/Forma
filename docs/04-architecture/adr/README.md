# Architecture decision records

Forma records significant architecture decisions as Architecture Decision Records (ADRs) in the
[MADR](https://adr.github.io/madr/) format. Each record states the context, the drivers, the options considered,
the decision and its consequences. A record that is replaced later is marked "Superseded by ADR-NNNN" and kept.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-modular-monolith-with-hexagonal-modules.md) | Modular monolith with hexagonal modules on the server | Accepted |
| [0002](0002-offline-first-client-with-local-database.md) | Offline-first Android client with the local database as source of truth | Accepted |
| [0003](0003-custom-state-based-sync-protocol.md) | Custom state-based sync protocol with a per-user change feed | Accepted |
| [0004](0004-postgresql-as-system-database.md) | PostgreSQL as the system database | Accepted |
| [0005](0005-jwt-access-tokens-with-rotating-refresh-tokens.md) | JWT access tokens with rotating opaque refresh tokens | Accepted |
| [0006](0006-react-native-with-expo.md) | React Native with Expo for the Android app | Accepted |
| [0007](0007-expo-sqlite-with-drizzle.md) | expo-sqlite with Drizzle ORM for on-device storage | Accepted |
| [0008](0008-openapi-first-contract.md) | OpenAPI-first API contract with generated server interfaces and clients | Accepted |
| [0009](0009-monorepo-with-pnpm-and-turborepo.md) | Monorepo with pnpm workspaces and Turborepo | Accepted |
| [0010](0010-home-hosting-behind-cloudflare-tunnel.md) | Home hosting with Docker Compose behind Cloudflare Tunnel | Accepted |
| [0011](0011-shared-business-rules-verified-by-test-vectors.md) | Business rules in TypeScript and Java, verified by shared test vectors | Accepted |
| [0012](0012-java-25-and-spring-boot-4.md) | Java 25 LTS and the Spring Boot 4 line | Accepted |
| [0013](0013-encrypted-offsite-backups-with-restic.md) | Encrypted off-site backups with pg_dump and restic | Accepted |
| [0014](0014-transactional-email-over-smtp.md) | Transactional email through an SMTP provider | Accepted |
| [0015](0015-nextjs-web-app-with-bff.md) | Next.js web app with a backend-for-frontend for authentication (R3) | Accepted |

New records use the next free number and the file name pattern `NNNN-short-title.md`.
