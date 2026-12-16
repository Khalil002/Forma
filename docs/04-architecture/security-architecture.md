# Forma: Security architecture

This document describes how Forma protects its users' accounts and data: the threat model, authentication and
authorization, token handling, email-link tokens, rate limiting, secrets, transport security, hardening of the
home server, supply-chain controls, security logging and privacy under Colombian Law 1581 of 2012.

It implements NFR-05, NFR-06, NFR-07, SEC-01..05, COM-01 and the account rules BR-ACC-01..07, BR-OWN-05..07, and
mitigates risk RK-2. Sync-specific controls are in [sync-architecture.md §11](sync-architecture.md#11-security).

---

## 1. Assets and security objectives

| Asset | Why it matters | Objective |
|---|---|---|
| Account credentials (passwords, refresh tokens, email-link tokens) | Account takeover gives access to all of a user's data | Never stored or logged in plain text; revocable; short-lived where possible |
| Training data (programs, workouts, notes, records; body data from R2) | Personal, potentially health-related data | Visible only to its owner (and, from R4, a linked trainer); never to admins individually (BR-OWN-07) |
| Email addresses | Personal data; target for enumeration and spam | Minimal exposure; enumeration limited |
| Signing keys and service credentials | Forge tokens, send email, read backups | Kept outside the repository, readable only by the services that need them |
| Backups | Contain every user's data | Encrypted before leaving the host; access limited to the operator |
| Home server | Physically and logically in the operator's home network | No inbound exposure; compromise must not reach the rest of the home network |

---

## 2. Threat model (STRIDE-lite)

### 2.1 Trust boundaries

```mermaid
flowchart LR
    subgraph untrusted["Untrusted"]
        dev["Android app<br/>on the user's phone"]
        brow["Browser, R3"]
        attacker["Internet clients"]
    end
    subgraph edgeb["Boundary 1: Cloudflare edge"]
        edge["TLS termination,<br/>WAF, edge rate limits"]
    end
    subgraph hostb["Boundary 2: home host, Docker network"]
        tun["cloudflared"]
        api["API<br/>authN, authZ, validation"]
        db[("PostgreSQL")]
        bk["Backup job"]
    end
    subgraph thirdb["Boundary 3: third-party services"]
        mail["Email provider"]
        store["Object storage"]
    end

    dev -->|"HTTPS"| edge
    brow -->|"HTTPS"| edge
    attacker -->|"HTTPS"| edge
    edge -->|"Encrypted tunnel"| tun
    tun -->|"HTTP, internal network"| api
    api --> db
    bk --> db
    api -->|"SMTP over TLS"| mail
    bk -->|"Client-side encrypted backups"| store
```

The app and browser are **untrusted**: everything they send is validated on the server, and the server never
relies on client-side checks. The internal Docker network is trusted only in the sense that it is not reachable
from outside the host.

### 2.2 Threats and mitigations

| STRIDE | Threat | Mitigations | Requirements |
|---|---|---|---|
| Spoofing | Credential stuffing or brute force against sign-in | Per-account lockout (10 failures in 15 min), per-IP limits at edge and API, breached-password check at registration and reset, Argon2id | BR-ACC-01, 04, NFR-05 |
| Spoofing | Stolen refresh token reused | Rotation on every use with reuse detection that revokes the whole session; sessions listed and revocable by the user | BR-ACC-03, NFR-05 |
| Spoofing | Forged access token | Asymmetric signatures (ES256) with keys kept outside the repository; issuer, audience and expiry validated | SEC-04 |
| Spoofing | Email-link token intercepted or guessed | 256-bit random tokens stored hashed, single-use, 24 h (verification) or 1 h (reset); consumed only by an explicit `POST` | BR-ACC-05, 07 |
| Tampering | Pushing changes to another user's records | Owner checked for every unit inside the push transaction; user only from the token | NFR-06, BR-OWN-01 |
| Tampering | Malformed or malicious payloads, mass assignment | Contract-generated DTOs; unknown properties rejected; business validation per unit; parameterized SQL only | SEC-03 |
| Tampering | Modified app binary sending crafted data | Same server-side validation; the server never trusts derived values (for example PRs are recomputed server-side when needed) | SEC-03 |
| Repudiation | User or operator actions cannot be traced | Structured security event log: sign-in, failures, lockouts, token reuse, password reset, email change, session revocation, account deletion, sync batch summaries | NFR-14 |
| Information disclosure | Account enumeration | Password reset always gives the same answer; registration conflicts are disclosed as required by AC-ACC-01-3 but rate-limited per IP | BR-ACC-05 |
| Information disclosure | Probing other users' resource IDs | Unknown and foreign IDs both return `404` | NFR-06 |
| Information disclosure | Data exposure from the home host or backups | Encrypted disk, encrypted backups, database not exposed outside the Docker network, no personal data in logs | NFR-10, NFR-07 |
| Information disclosure | Data on a lost phone | Android file-based encryption and app sandbox; refresh token in hardware-backed secure storage; sign-out wipes local data | SEC-02, ACC-07 |
| Denial of service | Request floods or expensive hashing abuse | Cloudflare DDoS protection, edge rate-limiting rules, API token buckets, body-size limits, bounded pages and batches | NFR-03, NFR-09 |
| Denial of service | Home server outage | Offline-first app; monitoring; backups; portable deployment | NFR-09, NFR-10, NFR-11 |
| Elevation of privilege | User gains admin or trainer rights (R3+) | Roles stored server-side and issued in tokens only by `identity`; every privileged endpoint checks roles; admin endpoints separated under `/admin`; tests per endpoint and role | NFR-06 |
| Elevation of privilege | Container escape or lateral movement in the home network | Non-root containers, read-only file systems, dropped Linux capabilities, no Docker socket in any container, host firewall denies inbound, host on a separate network segment where possible | RK-2 |

---

## 3. Authentication

### 3.1 Passwords (SEC-01, BR-ACC-01)

- **Hashing:** Argon2id through Spring Security's `Argon2PasswordEncoder`, with parameters at or above the OWASP
  minimum (19 MiB memory, 2 iterations, parallelism 1), tuned so one hash takes roughly 100–250 ms on the host.
  Hashes are stored in the self-describing `{argon2}` format behind a `DelegatingPasswordEncoder`, so parameters
  or algorithms can be upgraded with re-hashing at the next successful sign-in.
- **Policy:** 8 to 128 characters, no composition rules, and rejection of passwords on a list of the most common
  and breached passwords (NIST SP 800-63B). The list (on the order of 100,000 entries) is bundled with the server
  and checked locally, so no password or password hash prefix leaves the server. The same list is used for
  registration, reset and email-change confirmation.
- Passwords never appear in logs, error messages, traces or Sentry events; request logging excludes bodies of
  `/auth/*` and `/me*` endpoints.

### 3.2 Access tokens

| Property | Value |
|---|---|
| Format | JWT, signed with ES256 (ECDSA P-256) |
| Lifetime | 15 minutes (BR-ACC-03) |
| Claims | `iss`, `aud` (`forma-api`), `sub` (user ID), `sid` (session ID), `roles`, `iat`, `exp`, `jti` |
| Keys | Private key provided as a secret file; key ID (`kid`) in the header; the API accepts the current and the previous public key, so keys can be rotated without signing users out |
| Validation | Spring Security resource server: signature, `kid`, `iss`, `aud`, `exp` with 30 s clock skew |
| Revocation | Every request also checks that the `sid` session is still active, through a small in-memory cache that is invalidated immediately when this instance revokes a session. Revocation (sign-out, password reset, account deletion) is therefore immediate rather than waiting up to 15 minutes (BR-ACC-05, BR-OWN-05). |

Asymmetric signing keeps the door open for other services (for example the Next.js server in R3) to verify tokens
with only the public key.

### 3.3 Refresh tokens and sessions

- A **session** is created at sign-in for one device: session ID, user, device ID and name, created, last used,
  expiry, revoked flag.
- The **refresh token** is an opaque 256-bit random value. Only its SHA-256 hash is stored, linked to the session.
- **Rotation:** each successful refresh marks the presented token as used, issues a new one and extends the session
  to 30 days from now (BR-ACC-03). A session not refreshed for 30 days expires.
- **Reuse detection:** presenting an already-used token revokes the whole session and logs a security event; the
  device must sign in again.
- **Lost-response grace:** mobile networks drop responses. If the token used just before is presented again within
  60 seconds and its successor has not been used yet, the server returns that same successor instead of treating
  it as theft. This keeps rotation strict without signing users out on flaky connections.
- Sessions can be listed and revoked by the user (`/me/sessions`). Password reset revokes all sessions
  (BR-ACC-05); account deletion revokes all and deletes them (BR-OWN-05).
- An expired session only stops syncing on the device (ACC-06): the app keeps working and asks the user to sign in
  when online.

### 3.4 Sign-in lockout (BR-ACC-04)

Failed attempts are counted per account in the database (so restarts do not reset them). After 10 failures within
15 minutes, sign-in for that account answers `429 sign_in_locked` with `Retry-After` for 15 minutes, even with the
right password (AC-ACC-03-3). The lockout response is the same for registered and unregistered emails, so it does
not reveal which emails exist. Lockouts are logged.

### 3.5 Email verification, reset tokens and registration tickets

| Token | Lifetime | Use | Notes |
|---|---|---|---|
| Email verification | 24 hours | Single use | Re-send at most once per minute; a new token invalidates the previous ones (BR-ACC-07) |
| Password reset | 1 hour | Single use | Request answer identical for every email; success revokes all sessions (BR-ACC-05) |
| Email change verification | 24 hours | Single use | Sent to the new address; a notice is sent to the old address; the change applies only after verification (ACC-11) |
| Registration ticket | 24 hours | Single use | Returned to the registering app only, kept in secure storage, exchanged for the first session after verification (api-design §4.1) |

All are 256-bit random values from a cryptographically secure generator, stored as SHA-256 hashes, compared in
constant time, and never logged. Emailed links carry the token in the query string of a page that requires an explicit `POST` to consume
it, so mail scanners that prefetch links cannot use them. Link pages send
`Referrer-Policy: no-referrer` so the token is not leaked to other sites.

---

## 4. Authorization

- **Identity comes only from the token.** No endpoint accepts a user ID from the client to decide whose data is
  read or written.
- **Ownership scoping (NFR-06, BR-OWN-01).** Every query for user data is filtered by the owner. Application
  services check ownership before writes; sync checks it per unit inside the transaction. A resource owned by
  someone else is answered with `404`, the same as a missing one.
- **Roles (R3 to R4).** `lifter` for every account, plus `admin` and `trainer` once those releases exist. Roles are
  issued in the access token and checked with method-level security. Admin operations live under `/api/v1/admin`
  and use aggregate queries only, never individual training data (BR-OWN-07, ADM-01).
- **Trainer access (R4).** A single access-policy component answers "may actor A read data of user B": true only for
  B themselves or B's currently linked trainer (TRN-03, TRN-04). All modules call this policy, so trainer access
  is not scattered across controllers.
- **Entitlements (R6).** Feature access by plan is decided by one `entitlements` component, separate from roles and
  ownership (NFR-17).
- **Verification.** For every operation in the OpenAPI contract, an automated test checks the unauthenticated case,
  the other-user case and each role, generated from the contract's operation list so that a new endpoint cannot be
  added without its authorization tests (NFR-06: 0 cross-user access).

---

## 5. Token and data storage on clients

| Client | Item | Storage |
|---|---|---|
| Android | Refresh token, registration ticket | expo-secure-store (Android Keystore-backed encryption), only after first unlock (SEC-02) |
| Android | Access token | Memory only; re-obtained by refresh after app start |
| Android | Training data | App-private SQLite database, protected by Android file-based encryption and the app sandbox; deleted on sign-out (BR-ACC-06) |
| Android | Progress photos (R2) | App-private storage only; never uploaded (BODY-04) |
| Web (R3) | Refresh token | `HttpOnly`, `Secure`, `SameSite=Strict` cookie held by the Next.js server (backend for frontend); page scripts never see tokens |
| Web (R3) | Access token | Memory of the Next.js server process for the request |

The local SQLite database is not additionally encrypted in R1: the data is not more sensitive than the phone's own
storage, which Android encrypts at rest, and sign-out removes it. The decision is revisited in R2, when body
measurements are added; expo-sqlite's SQLCipher build allows enabling encryption with a key held in the Keystore.

Certificate pinning is not used: Cloudflare rotates edge certificates, and pinning would risk locking out every
installed app. Android's network security configuration disallows clear-text traffic and user-installed CAs in
release builds.

---

## 6. Input handling and HTTP security

- Requests are validated against the OpenAPI contract (types, formats, lengths, ranges) with unknown properties
  rejected (SEC-03), then against business rules in the domain layer.
- Persistence uses JPA and parameterized queries only; no SQL is built by string concatenation (an ArchUnit and
  static analysis check).
- Error responses never contain stack traces, SQL or internal identifiers (problem+json with a `traceId`).
- Response headers: `Cache-Control: no-store` on authenticated responses; `X-Content-Type-Options: nosniff`;
  HSTS (one year, including subdomains) set at Cloudflare; a strict Content-Security-Policy on the R1 email-link
  pages and, from R3, on the web app.
- CORS: the API allows no browser origins in R1 (the app is not a browser). From R3 the web app calls the API from
  its server side, so CORS stays closed.
- The Spring Boot management port (Actuator) is bound to the internal network and not routed through the tunnel;
  the public health endpoint returns only `UP` or `DOWN`.

---

## 7. Rate limiting and abuse prevention

Rate limits are listed in [api-design.md §8](api-design.md#8-rate-limiting). Two layers apply:
- **Edge (Cloudflare):** DDoS protection and a rate-limiting rule on `/api/v1/auth/*` per IP, which stops floods
  before they reach the home connection.
- **API (Bucket4j):** precise per-account, per-session, per-user and per-IP buckets, plus the persistent sign-in
  lockout. Client IPs come from `CF-Connecting-IP`, trusted because the API has no other ingress.

Expensive operations (password hashing, exports in R3) are rate-limited before any work is done.

---

## 8. Home server hardening

The R1–R3 server is an old laptop on a residential network (CI-1). The tunnel removes inbound exposure, but is not
enough on its own (RK-2).

| Area | Control |
|---|---|
| Network | No port forwarding on the router; host firewall (ufw) denies all inbound except SSH from the local network; the laptop on a separate guest or IoT network segment when the router supports it |
| Remote administration | SSH with keys only, password and root login disabled; remote access, if needed, through Cloudflare Access with an identity check rather than open ports |
| OS | Ubuntu Server LTS, minimal install, unattended security upgrades with automatic reboot in a nightly window, time synchronization |
| Disk | Full-disk encryption (LUKS) unlocked by the TPM at boot when the laptop has a TPM 2.0, so unattended restarts after power loss still work; without a TPM, only the data volume is encrypted and unlocked by the operator after a reboot, accepting longer recovery |
| Users | A dedicated non-admin `forma` user owns the Compose project and secret files; the operator's admin account is separate |
| Docker | Containers run as non-root users with read-only root file systems, `no-new-privileges`, all capabilities dropped except those required, memory and CPU limits; no container mounts the Docker socket; only `cloudflared` has outbound internet access besides the API's SMTP and the backup job's object storage |
| Database | PostgreSQL listens only on the internal Docker network; the application connects with a least-privilege role (no superuser, no DDL), and Flyway runs migrations with a separate migration role |
| Physical | Laptop in a private room; BIOS password; boot from external media disabled |
| Patching | Base images rebuilt weekly by CI; Dependabot pull requests for images and dependencies; Trivy scan before deployment |
| Monitoring | External uptime probe, backup heartbeat, disk-space check; security events in logs |

---

## 9. Secrets management (SEC-04, CD-1)

| Secret | Where it lives | Rotation |
|---|---|---|
| JWT signing key pair | File on the host (`/srv/forma/secrets`, mode 600, owner `forma`), mounted read-only as a Docker secret | Yearly or on suspicion; old public key accepted for 15 minutes after rotation |
| Database passwords (application and migration roles) | Environment file on the host, mode 600 | On host migration or suspicion |
| SMTP credentials | Environment file | Yearly |
| restic repository password and object storage keys | Backup container's environment file; a copy of the restic password kept offline by the operator, since backups are unrecoverable without it | Storage keys yearly; repository password only with a new repository |
| Cloudflare tunnel credentials | `cloudflared` credentials file | On host migration |
| CI secrets (Play upload key, EAS token, Sentry tokens) | GitHub Actions encrypted secrets, scoped to the `release` environment with required approval | Per provider policy |

- The repository contains only `.env.example` files with placeholder values.
- gitleaks runs in CI and GitHub push protection for secrets is enabled.
- The operator keeps every production secret in a password manager, which is part of the host migration runbook
  (NFR-11).

---

## 10. Privacy and Law 1581 of 2012

Forma processes personal data of users in Colombia, so it follows Law 1581 of 2012 and Decree 1377 of 2013
(incorporated in Decree 1074 of 2015). The privacy policy is published before the public launch in R3 (NFR-07);
the architecture implements the principles from R1.

### 10.1 Data inventory

| Data | Purpose | Where | Retention |
|---|---|---|---|
| Email address | Account identity, verification, password reset, service notices | Server | Until account deletion |
| Password hash | Authentication | Server | Until changed or account deleted |
| Display name (R3) | Author name on public programs | Server | Until deletion; public programs then show "Deleted user" (BR-OWN-05) |
| Preferences | Units, language, auto-finish | Device and server | Until deletion |
| Training data (exercises, notes, programs, workouts, records) | The service itself | Device and server | Until the user deletes it or the account (SRS §6.2) |
| Body data (R2) | Progress tracking; may be health data | Device and server | Until deletion |
| Progress photos (R2) | Progress tracking | Device only | User-controlled |
| Sessions and devices | Security, sync | Server | Until expiry plus 30 days |
| Sync log entries | Recovery of overwritten versions | Server | 90 days |
| IP addresses and request logs | Security and operations | Server logs | 14 days |
| Crash reports | Reliability | Error-tracking service, scrubbed of personal data | Per provider default, at most 90 days |
| Backups | Disaster recovery | Object storage, encrypted | At most ~30 days (7 daily, 4 weekly), matching BR-OWN-05 |

No advertising or analytics SDKs are included. Data collection is limited to what features need (NFR-07).

### 10.2 How the principles are met

| Principle or right | Implementation |
|---|---|
| Purpose and prior consent (*finalidad*, *libertad*) | Registration requires accepting the terms and privacy policy (UC-01 step 3); the consent record (policy version, timestamp) is stored with the account |
| Sensitive data | If body measurements (R2) are treated as health data, they are optional, explained before first use and collected with explicit consent; no feature requires them |
| Access and portability | Data export in JSON and CSV (ACC-09, BR-OWN-06, R3) |
| Rectification | Every record is editable by the user; email change with verification (ACC-11) |
| Deletion and revocation of consent | Account deletion removes all server data immediately, revokes sessions and wipes the device; backups expire within 30 days (ACC-08, BR-OWN-05) |
| Restricted circulation | Training data visible only to its owner (and a linked trainer from R4); stats never public (SOC-01); admins see aggregates only (BR-OWN-07) |
| Security (*seguridad*) | Controls in this document |
| Confidentiality | No personal data in logs beyond IDs and IPs; processors bound by their data processing terms |
| Data processors and international transfer | Cloudflare (network and TLS termination, object storage), the email provider and the error-tracking service process data outside Colombia; the privacy policy names them and the transfer, and providers are chosen with standard data processing agreements |
| Inquiries and complaints | A contact address in the app and privacy policy; requests answered within the legal deadlines (10 business days for inquiries, 15 for claims) |
| Database registration | Whether the National Register of Databases (RNBD) applies is assessed before R3 based on the operator's legal form and assets |

### 10.3 Security incidents

Security events are logged and alerted (§11). If a breach affecting personal data occurs, the operator follows an
incident runbook: contain, assess scope from logs, rotate secrets, notify the Superintendence of Industry and
Commerce (SIC) as required, and inform affected users.

---

## 11. Security logging and monitoring

| Event | Logged fields |
|---|---|
| Sign-in success and failure, lockout | User ID (if known), hashed email for unknown accounts, IP, device ID, outcome |
| Refresh, refresh reuse detected, session revoked | Session ID, user ID, reason |
| Registration, verification, password reset request and completion, email change | User ID, outcome |
| Authorization failure, cross-user access attempt | User ID, operation, target ID |
| Sync batch | User ID, device ID, batch ID, counts per outcome, duration, rejected reasons |
| Account deletion and export (R3) | User ID, outcome |

Logs never contain passwords, tokens, email-link tokens, full email addresses for known users, or training data.
Repeated security events (for example token reuse or cross-user attempts) raise an alert to the operator.

---

## 12. Supply chain and security testing

| Control | Tool | When |
|---|---|---|
| Dependency vulnerabilities | Dependabot alerts and update PRs; GitHub dependency review on PRs; Trivy for container images | Every PR, weekly, before deploy (SEC-05) |
| Static analysis | CodeQL for Java and TypeScript | Every PR |
| Secret scanning | gitleaks in CI, GitHub push protection | Every push |
| License compliance | Gradle and pnpm license reports; copyleft in shipped code fails the build | Every PR (CD-1) |
| Pinned CI actions | Third-party GitHub Actions pinned to commit SHAs; minimal `GITHUB_TOKEN` permissions | Always |
| Authentication tests | Lockout, rotation, reuse detection, reset revocation, token expiry | Every PR (NFR-05) |
| Authorization tests | Generated per endpoint and role | Every PR (NFR-06) |
| Dynamic scan | OWASP ZAP baseline scan against the Compose stack | Nightly and before each release (NFR-05) |
| Android release | Code shrinking enabled, no debug flags, clear-text traffic disabled, Play App Signing | Each release |
