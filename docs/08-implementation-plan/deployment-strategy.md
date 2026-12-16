# Forma: Deployment strategy

This document describes how Forma moves from a pull request to users: environments, versioning, the GitHub
Actions pipelines, pull-based deployment to the home server, database and device migrations, Android release
tracks, backups and restore drills, monitoring, rollback and the release checklist. It implements the deployment
view of [architecture-overview §5](../04-architecture/architecture-overview.md#5-deployment), the hardening and
secrets rules of [security-architecture §8–9](../04-architecture/security-architecture.md#8-home-server-hardening)
and NFR-09, NFR-10, NFR-11 and NFR-14.

---

## 1. Environments

| Environment | Where | Purpose | Data | Reachable from |
|---|---|---|---|---|
| Local | Developer machine: Docker Compose (PostgreSQL, API, Mailpit), Expo development build on an emulator or phone | Development | Synthetic seed | The machine and the local network |
| CI | GitHub-hosted runners | Automated tests: Testcontainers for the server, a Compose stack plus an Android emulator for end-to-end tests | Fixtures and synthetic data, discarded after each job | Nowhere |
| Rehearsal | Home server, separate Compose project `forma-rehearsal`, started on demand, not connected to the tunnel | Migration rehearsals, release-candidate checks, k6 load tests on production hardware, restore drills | A restored backup (destroyed after use) or the synthetic seed | The local network only, through an SSH port forward |
| Production | Home server (R1–R3), later a VPS; Compose project `forma` | Real use: the developer from M6, beta testers from M8 | Real user data | The internet, only through Cloudflare Tunnel |

**No permanent staging server.** A second always-on stack would take a second JVM and PostgreSQL on an old
laptop, and there is no team or customer who needs a stable pre-production system. CI covers integration on every
change; the rehearsal stack covers the checks that need production hardware or production-shaped data, only when
they are needed.

**Configuration.** Each environment has its own `.env` file built from `infra/compose/.env.example`. Production
secrets live in files on the host (mode 600, owned by the `forma` user) and in the operator's password manager,
never in git (SEC-04). The app's API base URL comes from the build profile (`EXPO_PUBLIC_API_URL`).

## 2. Versioning

| Artifact | Scheme | Source of truth |
|---|---|---|
| Server | SemVer, tags `server-vX.Y.Z` | release-please from Conventional Commits under `server/`, `packages/api-contract/` and `test-vectors/` |
| API image | `ghcr.io/<owner>/forma-api:X.Y.Z`, plus `sha-<commit>`; every `main` build is also tagged `edge` (never deployed) | Release workflow |
| API contract | Path major version `/api/v1`; `info.version` equals the server version | api-design §1.1; oasdiff blocks breaking changes |
| Android app | SemVer `versionName`, tags `app-vX.Y.Z`; `versionCode` is a monotonically increasing integer managed by EAS (remote auto-increment) | release-please for `app/` and `packages/` |
| OTA runtime | Fingerprint-based runtime version: an over-the-air update only reaches binaries with identical native code | EAS Update |
| Local database | Drizzle migration sequence bundled in the app | `app/src/core/db/migrations` |
| Snapshot schema | Integer `schemaVersion` sent with every push; the server accepts the current and previous versions | sync-architecture §10.2 |
| Server database | Flyway `V<n>__<description>.sql` | `server/src/main/resources/db/migration` |
| Minimum app version | Server configuration, exposed by `/meta`; older apps get `426 app_update_required` | api-design §1.1 |

**Before the public launch** both components stay at `0.y.z`; minor versions add features, patches fix bugs, and
breaking changes are still avoided because testers' data is real. Both become `1.0.0` at the R3 public launch.
A product release (R1, R2, …) is a GitHub release note named after the release that lists the server and app
versions it consists of.

## 3. CI/CD pipelines (GitHub Actions)

| Workflow | Trigger | Jobs |
|---|---|---|
| `pr-title` | Pull request | Conventional Commits title check |
| `contract` | Changes under `packages/api-contract/` | Spectral and Redocly lint, oasdiff against `main`, regenerate clients and fail on drift |
| `clients` | Changes under `app/`, `packages/`, `test-vectors/` | pnpm install with cache; Turborepo `generate`, `lint`, `typecheck`, `test`; TypeScript vectors; localization checks; device-migration upgrade tests; coverage gates |
| `server` | Changes under `server/`, `packages/api-contract/`, `test-vectors/` | Gradle build with code generation; unit, slice and integration tests on Testcontainers; Modulith and ArchUnit; Java vectors; migration test; JaCoCo gate; container image build (not pushed) |
| `security` | Every pull request and weekly | CodeQL (Java, TypeScript), dependency review, gitleaks, licence report, Trivy on the built image |
| `e2e-nightly` | Nightly on `main` | Compose stack and Android emulator (API 36); Maestro suite with the force-stop durability set; OWASP ZAP baseline; k6 smoke for trends; opens an issue on failure |
| `e2e-weekly` | Weekly | Maestro on API 29; full durability matrix with reboots and fault hooks |
| `release-please` | Push to `main` | Maintains one release pull request per component with the changelog and version bump |
| `release-server` | Tag `server-v*` (created when the release pull request merges) | Runs in the `release` environment: rebuild and test, build the image, SBOM, Trivy gate, push to GHCR, keyless cosign signature, then publish the GitHub release (the release is published only after the image is signed) |
| `release-app` | Tag `app-v*` | Runs in the `release` environment: EAS Build `production` profile (AAB), EAS Submit to the Play internal testing track, release notes attached |
| `docs` | Push to `main` changing the contract or `docs/` | Renders the API reference from the contract and publishes it with the documentation |

All third-party actions are pinned to commit SHAs, `GITHUB_TOKEN` permissions are minimal per job, and the
`release` environment holds the only deployment secrets (EAS token, Sentry release token) behind a required
approval by the maintainer. CI never holds credentials for the home server.

```mermaid
flowchart LR
    pr["Pull request"] --> checks["Required checks<br/>contract, clients, server,<br/>security, PR title"]
    checks --> main["Squash merge to main"]
    main --> edge["edge image (not deployed)<br/>nightly E2E, ZAP"]
    main --> rp["release-please<br/>release pull request"]
    rp -->|"merge"| tags["Tags server-vX.Y.Z<br/>and/or app-vX.Y.Z"]
    tags --> rs["release-server<br/>image, SBOM, Trivy,<br/>cosign, GHCR"]
    rs --> ghr["GitHub release published"]
    ghr -.->|"polled every 5 min"| agent["Deploy agent on the home server"]
    agent --> prod["Production api container"]
    tags --> ra["release-app<br/>EAS Build and Submit"]
    ra --> internal["Play internal testing"]
    internal --> closed["Closed testing (R3 lead-up)"]
    closed --> production["Production track (R3)"]
```

## 4. Server deployment: pull-based agent

### 4.1 Choice

The server is deployed by a **pull-based deploy agent** on the host: a root-owned script run by a systemd timer
every 5 minutes. It deploys only GitHub releases whose image carries a valid signature from Forma's release
workflow.

| Option | Why not chosen |
|---|---|
| Self-hosted GitHub Actions runner on the laptop | The repository is public: workflows triggered from forks could reach a self-hosted runner, and the runner needs Docker access, which is root-equivalent on the host. It would turn CI into a remote shell on the home machine. |
| Watchtower or a similar auto-updater | Needs the Docker socket mounted into a container (forbidden by the hardening rules), follows image tags without verifying signatures, and has no pre-deploy dump or readiness-based rollback. |
| CI pushes over SSH through Cloudflare Access | CI would hold credentials for the home server; a leaked secret or compromised workflow would give shell access. |

The agent needs no inbound access and no credentials: the GitHub releases API and the public GHCR image are
read anonymously, and trust comes from the signature, not from the network path.

### 4.2 Deploy sequence

```mermaid
sequenceDiagram
    autonumber
    participant T as systemd timer
    participant A as Deploy agent
    participant GH as GitHub releases API
    participant R as GHCR
    participant DB as postgres container
    participant API as api container
    participant HC as Job monitor
    T->>A: run every 5 minutes
    A->>A: exit if HOLD file present or inside quiet hours
    A->>GH: list releases (conditional request)
    GH-->>A: newest published server-vX.Y.Z
    A->>A: exit with heartbeat if already deployed
    A->>R: resolve the image digest for X.Y.Z
    A->>A: cosign verify (release workflow identity, GitHub OIDC issuer)
    A->>DB: pg_dump -Fc to the local pre-deploy cache
    A->>API: compose up -d with the new digest (Flyway migrates at start-up)
    A->>API: wait for readiness (up to 3 minutes)
    alt ready and the public health check reports the new version
        A->>HC: success ping with version
    else not ready
        A->>API: compose up -d with the previous digest
        A->>HC: failure ping with log excerpt (alert)
    end
```

- **Inputs are validated.** The tag must match `^server-v\d+\.\d+\.\d+$`; the image is deployed by digest, never
  by tag; the signature check pins the certificate identity to the repository's `release-server` workflow on a
  tag ref.
- **Operator controls.** A `HOLD` file pauses deployments (maintenance, investigations); `forma-deploy --pin X.Y.Z`
  deploys a specific signed version; quiet hours (default 17:00–21:00 local, the busiest gym hours) delay
  automatic deploys.
- **Order.** The server is always released and healthy before an app release that relies on it (api-design
  §1.1).
- **Downtime.** A deploy restarts the single `api` container (tens of seconds). Clients keep working offline and
  retry sync with backoff, so no maintenance notice is needed for ordinary releases.

## 5. Database migrations

- **Flyway at start-up** with a dedicated migration role; the application role has data rights only
  (security-architecture §8). V1 and V2 are the baseline from the [database design](../05-database/README.md).
- **Never edit an applied migration.** `flyway validate` runs at start-up and in CI.
- **Expand and contract.** A schema change that would break the running version is split across releases:
  (1) add the new structure in a backward-compatible way and deploy code that writes both shapes; (2) backfill;
  (3) remove the old structure in a later release, once no deployable version reads it. The previous server version
  therefore always runs on the new schema, which keeps image rollback safe.
- **No long locks.** Indexes on large tables are created concurrently in their own non-transactional migration;
  data backfills run in batches.
- **Tested three times.** On an empty database and on the last released schema with synthetic data in every pull
  request (testing-strategy §2.1), and on a restored production backup in the rehearsal stack before each release
  that contains migrations. If the rehearsal takes more than 30 seconds, the release sets the maintenance flag in
  `/meta` during the deploy.
- **PostgreSQL major upgrades** (18 to 19 is planned in R2) are dump-and-restore into a new volume, rehearsed in
  the rehearsal stack first, with the pre-upgrade backup kept until the next monthly drill.

## 6. Device migrations and over-the-air updates

- **Local schema.** Drizzle migrations are bundled in the app and run at start-up before any screen reads data,
  after a `VACUUM INTO` copy; on failure the copy is restored and the app shows an "update could not be applied"
  screen ([device-schema §8](../05-database/device-schema.md#8-device-migrations)). Migrations never drop the
  outbox, sync metadata, tombstones or the in-progress workout.
- **Upgrade tests.** Each released local schema has a fixture that CI upgrades to the current schema; before each
  release the previous APK is upgraded in place on the emulator (testing-strategy §3.4).
- **Server-held fields.** A migration that adds a field the server already holds sets `resync_required`, so the
  next sync refreshes every unit without touching pending changes.
- **Snapshot shape changes** bump `schemaVersion`; the server release that understands the new version ships
  first.
- **Minimum version.** Raised only when a change cannot be made compatibly; older apps keep working offline, keep
  their outbox and ask the user to update.
- **Over-the-air updates (EAS Update)** are reserved for JavaScript-only fixes. An update never contains a local
  database migration, a snapshot schema change, a new native module or a new permission; those always ship as a
  store build. Each Play track has its own update channel, and a faulty update is rolled back by republishing the
  previous one.

## 7. Android release

### 7.1 Build profiles

| Profile | Built by | Output | Points to | Use |
|---|---|---|---|---|
| `development` | EAS Build (occasionally) or locally | Development client APK | Local stack | Daily development |
| `e2e` | GitHub Actions (`expo prebuild` and Gradle) | APK with test hooks | CI Compose stack | Maestro suites; does not use EAS build quota |
| `preview` | EAS Build | Internal-distribution APK | Production | The developer's own use from M6 |
| `production` | EAS Build in `release-app` | Signed AAB, code shrinking on, clear-text traffic off, no test hooks | Production | Google Play tracks |

Signing uses Play App Signing; the upload key is held in EAS credentials and the EAS token only in the `release`
environment. Builds target API 36 with a minimum of API 29 (SRS §2.4).

### 7.2 Tracks

| Track | When | Audience | Notes |
|---|---|---|---|
| Internal testing | From M8 (R1 beta) through R2 | The developer and up to 100 invited testers | No public listing. Testers accept the beta privacy notice (FORMA-903) |
| Closed testing | Lead-up to R3 | A larger tester group | Google Play currently requires new personal developer accounts to run a closed test with a minimum number of opted-in testers for a continuous period before production access (at the time of writing, 12 testers for 14 days). The requirement is checked when R3 planning starts and the test is scheduled at least four weeks before the launch |
| Production | R3 public launch | Everyone | Staged rollout (for example 10 %, 50 %, 100 % over a week), halted on a crash-rate increase in Sentry or Play vitals |

**Play policy items.** Store listing, content rating, target API level, the Data safety form, a privacy policy URL
and app-access instructions for review are maintained in the Play Console. Apps that let users create accounts
must also let them request account deletion: during R1 and R2 the beta notice explains how to request deletion
by email (handled manually by the operator), and in-app and web account deletion (ACC-08) ships early in R3,
before the closed test.

## 8. Backups and restore drills

| Item | Design (NFR-10, ADR-0013) |
|---|---|
| Schedule | Daily at 03:30 local time in the `backup` container |
| Steps | `pg_dump -Fc`; row counts of the main tables written next to the dump; `restic backup` to the private object-storage bucket (client-side encrypted); `restic forget --keep-daily 7 --keep-weekly 4 --prune`; heartbeat ping |
| Integrity | `restic check` weekly, reading a 10 % data subset |
| Pre-deploy dumps | Kept locally for 7 days by the deploy agent; not a substitute for off-site backups |
| Targets | RPO ≤ 24 h, RTO ≤ 48 h; backup copies expire within 30 days, as BR-OWN-05 requires from R3 |
| Secrets | The restic password and storage keys are in the backup container's environment file and in the operator's password manager; without the password backups cannot be restored |

**Monthly restore drill** (first operations slot of each month, about 45 minutes):

1. Pick a snapshot from the last seven days at random.
2. Restore it into the rehearsal stack's own volume and start the API on it.
3. Check: `flyway validate`, row counts against the counts stored with the dump, a sync pull for the operator's
   own account, and the integrity queries of the data-integrity design.
4. Record the snapshot ID, duration and result in `infra/runbooks/restore-drill-log.md`; destroy the restored
   copy.

Once per release, the drill is replaced by a full recovery onto a different machine (the VPS dry run in M8),
which measures the real RTO. After any real restore, the restore runbook moves the sync sequence and epoch forward
([data-integrity §7](../05-database/data-integrity.md#7-versions-sequences-and-restore)) so that devices re-push
changes made after the backup (sync-architecture §9.2).

## 9. Monitoring and alerting

| Signal | Tool | Alert condition | Channel |
|---|---|---|---|
| Public health through tunnel, API and database (`/api/v1/health`) | UptimeRobot, 5-minute probe | Down for 5 minutes (NFR-14) | Email and mobile push |
| Nightly backup | Healthchecks.io | Missing or failed heartbeat by 04:30 | Email and mobile push |
| Deploy agent | Healthchecks.io | Failure ping (rollback happened) or no heartbeat for an hour | Email |
| Disk usage | Host script reporting to Healthchecks.io | Above 80 % | Email |
| Security events | Nightly log summary job reporting to Healthchecks.io | Any refresh-token reuse or cross-user access attempt; lockouts above a threshold (security-architecture §11) | Email |
| Errors and crashes | Sentry (server and app, personal data scrubbed) | New issue or spike | Email |
| Logs | Structured JSON logs, 14 days on the host | Read during incident analysis and the weekly operations slot | – |
| Metrics | Micrometer on the internal management port | Read during load tests and incidents; an external dashboard can be added later without code changes | – |
| Availability (NFR-09) | UptimeRobot monthly report | Below 95 % triggers a review of the host-migration triggers (§11) | Monthly |

## 10. Rollback strategy

| What failed | Detection | Rollback |
|---|---|---|
| New server version does not become ready | Deploy agent | Automatic: previous image digest; alert sent |
| Server bug found after a successful deploy | Sentry, tests, users | Set `HOLD`, pin the previous signed version with `forma-deploy --pin`; safe because of expand-and-contract; then fix forward with a patch release |
| Migration fails | Flyway at start-up | PostgreSQL rolls back the transactional migration, the container is not ready, the agent restores the previous image |
| A release corrupted data | Integrity checks, users | Restore the pre-deploy dump (or the nightly backup), then advance the sync sequence and epoch so devices re-push their changes; severity 1 incident |
| Breaking API change | oasdiff in CI (prevention) | Revert the release; older apps receive `426` only if the minimum version was raised deliberately |
| App release with a crash or data bug | Sentry, Play vitals, testers | Halt the staged rollout; JavaScript-only: republish the previous over-the-air update; otherwise ship a fixed build with a higher `versionCode` (Play does not allow downgrades) |
| Device migration fails on a phone | App start-up | The app restores its pre-migration copy automatically and asks for an update; fix in a new build |
| Configuration or secret change | Health check | Restore the previous `.env` from the password manager; restart |
| Host failure | Uptime probe | Restore on another machine or a VPS following the host-migration runbook (RTO ≤ 48 h) |

## 11. Host migration

The step-by-step runbook (target ≤ 2 hours, NFR-11) is in
[architecture-overview §5.2](../04-architecture/architecture-overview.md#52-later-target-small-vps) and becomes
`infra/runbooks/vps-migration.md` in M3. It is rehearsed in M8 (FORMA-811) and its timing recorded.

**Triggers to move off the home laptop** (evaluated at each milestone review and at the start of R3): monthly
uptime below 95 % twice in a row; hardware failure; NFR-03 p95 above 300 ms under normal load; the public launch in
R3 if the home connection's reliability is in doubt; or the first paying users.

## 12. Release checklist

Kept as `docs/release-checklist.md` in the repository and copied into the release issue each time.

**Before the release**
- [ ] All must requirements of the release pass their verification method; every should requirement is done or
      has a recorded decision (SRS §7).
- [ ] Traceability report at 100 % for the release's acceptance criteria and business rules (NFR-13).
- [ ] Green nightly end-to-end run less than 24 hours old; weekly API 29 run green.
- [ ] NFR measurements recorded: NFR-02 benchmark on the reference device, NFR-03 k6 on the home server, NFR-04
      latency runs, durability suite with reboots (NFR-01).
- [ ] OWASP ZAP API scan with no open high or medium findings; Trivy and dependency alerts triaged.
- [ ] Accessibility pass and Spanish language check done; rest-alert protocol run on the vendor phones.
- [ ] Migration rehearsal on a restored backup; restore drill less than 30 days old.
- [ ] Store listing, Data safety form and the privacy notice or policy match the data actually collected
      (including Sentry as a processor).
- [ ] Release notes generated and edited for users.

**Privacy before the public launch (R3, NFR-07)**
- [ ] Privacy policy written, checked against Colombian Law 1581 of 2012 (purposes, data subject rights,
      processors, international transfers, retention, contact), published on the public domain and linked from
      the app, the web app and the store listing.
- [ ] Account deletion (ACC-08) and export (ACC-09) available in the app and on the web; backup expiry within 30
      days verified.
- [ ] Monitoring and email providers' free-plan terms checked for commercial use.

**Release**
- [ ] Merge the server release pull request; the agent deploys; `/meta` shows the new version.
- [ ] Merge the app release pull request; the build reaches the internal track; smoke test on a physical phone.
- [ ] Promote to the target track (staged rollout in production from R3).

**After the release**
- [ ] Watch Sentry, uptime and sync rejections for 48 hours.
- [ ] Publish the product release note (R1, R2, …) listing component versions.
- [ ] Close the milestone and update the forecast.

## 13. Later releases

- **R2.** Adds the `body_entry` unit (a new handler and adapter, no pipeline change) and the PostgreSQL 19
  upgrade (§5).
- **R3.** Adds a `web` container (Next.js) to the Compose project behind the same tunnel, its own `release-web`
  workflow, image signing and agent support for a second service; Playwright end-to-end tests in CI; the closed
  test and production track on Google Play; the host-migration decision (§11).
- **R6.** Adds iOS builds and App Store submission through EAS, and payment-provider webhooks, which need an
  inbound path: they arrive through the same tunnel with signature verification at the API.
