# Forma: API design

This document defines the style and the resource-level design of Forma's HTTP API: conventions, the resource
map and endpoint list for R1 (with the endpoints the web app adds in R3), the authentication flow, the error
model, pagination, idempotency, concurrency, rate limiting and the contract-first workflow. Request and response
schemas are specified in Phase 6 (detailed design) and in the OpenAPI document itself.

The synchronization endpoints are summarized here and specified in [sync-architecture.md](sync-architecture.md).
Security aspects are in [security-architecture.md](security-architecture.md).

---

## 1. Style and conventions

| Topic | Convention |
|---|---|
| Style | REST-style resources over HTTPS with JSON bodies (COM-01, COM-02). Commands that are not natural resource updates (sign-in, sync push, archive) are modelled as `POST` to a sub-resource. |
| Base path | `https://api.<domain>/api/v1` |
| Media types | Requests `application/json`; success responses `application/json`; errors `application/problem+json` (RFC 9457) |
| Naming | Plural nouns in kebab-case paths (`/exercise-notes`); JSON properties in camelCase; enum values in `lower_snake_case` |
| Identifiers | UUIDv7 strings. Records that sync are created with a client-generated ID (`PUT /programs/{id}`), never a server-assigned one (BR-SYNC-01) |
| Time | Instants as ISO 8601 UTC strings (`2026-12-16T23:05:00Z`), plus an explicit `utcOffsetMinutes` field where the local time matters (BR-LOG-11) |
| Quantities | Canonical units only: kilograms, centimetres, seconds, metres (BR-OWN-04). Weights are JSON numbers in kilograms with up to 3 decimals, on the 0.25 kg or the 0.5 lb grid (BR-LOG-07); clients convert for display |
| Unknown fields | The server rejects unknown request properties (SEC-03). Clients ignore unknown response properties and unknown enum values, so the server can add them without a new API version |
| Text | The API never returns user-facing sentences for clients to display. Errors carry stable `code` values that clients translate (NFR-08). Emails are the only server-rendered user text |
| Compression | Responses compressed with gzip when the client accepts it (sync pull pages, catalog) |
| Caching | Authenticated responses are `Cache-Control: no-store`. The catalog change feed and exercise media are cacheable |

### 1.1 Versioning

- The major version is in the path (`/api/v1`). Within a major version only backward-compatible changes are made:
  new endpoints, new optional request properties, new response properties, new enum values.
- A breaking change creates `/api/v2` for the affected resources. The previous version stays available until the
  minimum supported app version no longer uses it, and at least 90 days (COM-03).
- The app sends `Forma-App-Version: <semver>` and `Forma-Platform: android` on every request. If the version is
  below the server's minimum supported version, the server answers `426 Upgrade Required` with code
  `app_update_required`; the app keeps working offline and asks the user to update. `GET /api/v1/meta` exposes
  the minimum version and a maintenance flag.
- The server is always deployed before clients that rely on a new contract feature.
- Breaking changes are detected automatically in CI by comparing the contract with the one on `main` (oasdiff).

---

## 2. Resource map

```mermaid
flowchart LR
    root["/api/v1"]
    root --> auth["/auth<br/>registrations, email-verifications,<br/>sessions, password-resets"]
    root --> me["/me<br/>profile, email change,<br/>sessions, preferences"]
    root --> catalog["/catalog/exercises/changes<br/>built-in library feed"]
    root --> exercises["/exercises<br/>search, custom exercises,<br/>notes, records"]
    root --> programs["/programs<br/>program aggregates"]
    root --> tstate["/training-state<br/>active program, progress"]
    root --> history["/history<br/>workouts and skipped entries"]
    root --> workouts["/workouts<br/>workout aggregates"]
    root --> records["/records<br/>PR summary"]
    root --> sync["/sync<br/>push, pull"]
    root --> meta["/meta, /health"]
```

| Resource | Owning module | Representation |
|---|---|---|
| Registration, verification, session, password reset | identity | Commands; sessions return tokens |
| Me (profile), preferences, devices and sessions | account, identity | Single resources under `/me` |
| Catalog exercise | catalog | Read-only change feed of built-in exercises |
| Exercise (built-in or custom), personal note | catalog, exercises | Custom exercise and note are sync units |
| Program | programs | One aggregate document: program, weeks, program workouts, planned exercises, planned sets (BR-SYNC-09) |
| Training state | programs | Active program and the position of each program (BR-PROG-02..06) |
| Workout | training | One aggregate document: workout, workout exercises, workout sets |
| History entry | training | Read model: finished workouts and skipped entries, newest first (LOG-12) |
| Records | records | Read model computed from history (BR-PR) |
| Sync batch, change page | sync | Push batch of unit snapshots; pull page of changed units |

**Which client uses what.** In R1 the Android app is the only client. It uses the `auth`, `me`, `catalog`, `sync`
and `meta` endpoints: all training data reaches the app through sync, and the local database answers every
screen. The resource endpoints for exercises, programs, training state, history, workouts and records are part of
the contract from R1 (so the resource model is designed once) and are implemented in R3 for the web app. Their
writes go through the same application services, versions and conflict policies as sync, so web and Android edits
follow the same rules (BR-SYNC-02, 03).

---

## 3. Endpoint list

Release **R1** endpoints are required by the Android app. **R3** endpoints serve the web app.

### 3.1 Authentication (`identity`)

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| POST | `/auth/registrations` | Create an unverified account with email, password, units, language and device ID; send the verification email; return a registration ID and a one-time registration ticket | R1 | ACC-01, ACC-02 · UC-01 · BR-ACC-01, 02, 07 |
| POST | `/auth/registrations/{registrationId}/session` | Exchange the registration ticket for a session once the email is verified (`403 email_not_verified` before that) | R1 | ACC-01 · UC-01 step 8 |
| POST | `/auth/email-verifications` | Consume an email verification token (from the emailed link) | R1 | ACC-01, ACC-11 · BR-ACC-07 |
| POST | `/auth/email-verifications/resend` | Send a new verification link; at most once per minute per account | R1 | BR-ACC-07 · AC-ACC-01-6 |
| POST | `/auth/sessions` | Sign in with email, password and device ID; returns access and refresh tokens | R1 | ACC-03 · UC-02 · BR-ACC-03, 04 |
| POST | `/auth/sessions/refresh` | Exchange a refresh token for a new access token and a rotated refresh token | R1 | ACC-06 · BR-ACC-03 |
| DELETE | `/auth/sessions/current` | Sign out: revoke the current session | R1 | ACC-03, ACC-07 · UC-04 |
| POST | `/auth/password-resets` | Request a reset link; same response whether or not the email exists | R1 | ACC-04 · UC-03 · BR-ACC-05 |
| POST | `/auth/password-resets/confirm` | Set a new password with a reset token; revokes all sessions | R1 | ACC-04 · BR-ACC-01, 05 |

### 3.2 Account (`account`, `identity`)

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| GET | `/me` | Current user: ID, email, verification state, display name, roles | R1 | ACC-03 |
| POST | `/me/email-change` | Start an email change (password required); verification sent to the new address | R1 | ACC-11 · BR-ACC-07 |
| GET | `/me/sessions` | List the user's active sessions and devices | R1 | NFR-05 |
| DELETE | `/me/sessions/{sessionId}` | Revoke one session (sign out another device) | R1 | NFR-05 |
| GET | `/me/preferences` | Units, language, auto-finish period | R3 | ACC-05 · LOG-15 |
| PUT | `/me/preferences` | Replace preferences (also synchronized as a unit in R1) | R3 | ACC-05 · BR-OWN-04 |
| PATCH | `/me` | Change display name (shown on public programs) | R3 | PROG-15 · BR-PUB-03 |
| POST | `/me/exports` | Start a data export; returns an export resource | R3 | ACC-09 · BR-OWN-06 |
| GET | `/me/exports/{exportId}` | Export status and download link (JSON and CSV) | R3 | ACC-09 |
| DELETE | `/me` | Delete the account (password required) | R3 | ACC-08 · BR-OWN-05 |

### 3.3 Exercise library and notes (`catalog`, `exercises`, `records`)

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| GET | `/catalog/exercises/changes?after={seq}` | Change feed of built-in exercises (initial download and updates), with media URLs and attribution | R1 | EXER-01..03 · UC-01 step 8, UC-06 |
| GET | `/exercises` | Search active built-in and own custom exercises by name, primary muscle, equipment; archived on request | R3 | EXER-01 |
| GET | `/exercises/{exerciseId}` | Exercise details with attribution | R3 | EXER-02 |
| PUT | `/exercises/{exerciseId}` | Create or replace a custom exercise | R3 | EXER-04 · BR-EX-01, 03, 05 |
| POST | `/exercises/{exerciseId}/archive` | Archive a custom exercise | R3 | EXER-04 · BR-EX-02 |
| POST | `/exercises/{exerciseId}/restore` | Restore an archived custom exercise | R3 | EXER-04 · BR-EX-02 |
| GET | `/exercises/{exerciseId}/note` | The user's personal note on an exercise | R3 | EXER-05 |
| PUT | `/exercises/{exerciseId}/note` | Create or replace the personal note | R3 | EXER-05 · BR-EX-04 |
| DELETE | `/exercises/{exerciseId}/note` | Delete the personal note | R3 | EXER-05 |
| GET | `/exercises/{exerciseId}/records` | Max weight, rep PRs 1–12, e1RM and best session volume, each with its workout | R3 | STAT-01 · BR-PR-01..08 |

### 3.4 Programs and training state (`programs`)

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| GET | `/programs` | List the user's programs (summary) | R3 | WEB-02 |
| GET | `/programs/{programId}` | Full program aggregate | R3 | WEB-02 · PROG-01 |
| PUT | `/programs/{programId}` | Create or replace a program aggregate; on a version conflict the server keeps its version and stores the submitted one as a conflict copy | R3 | PROG-01..07 · BR-SYNC-02, 03 |
| DELETE | `/programs/{programId}` | Delete a program (past workouts keep their data) | R3 | PROG-05 · BR-PROG-08 |
| GET | `/training-state` | Active program, each program's position, next workout | R3 | PROG-09 · BR-PROG-02, 03 |
| PUT | `/training-state/active-program` | Activate a program, with the starting program workout | R3 | PROG-09 · BR-PROG-02, 10 |

### 3.5 Workouts and history (`training`, `records`)

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| GET | `/history?cursor=&limit=` | Finished workouts and skipped entries, newest first, with date, name, duration, volume and PR count | R3 | LOG-12, WEB-01 · UC-20 |
| GET | `/workouts/{workoutId}` | Full finished workout aggregate | R3 | WEB-01 · LOG-12 |
| PUT | `/workouts/{workoutId}` | Replace a finished workout (last-arriving wins; the replaced version goes to the sync log) | R3 | LOG-13 · BR-SYNC-03, 07 |
| DELETE | `/workouts/{workoutId}` | Delete a finished workout | R3 | LOG-13 · BR-PR-08 |
| DELETE | `/skipped-entries/{entryId}` | Delete a skipped entry (position does not move back) | R3 | PROG-10 · BR-PROG-04 |
| GET | `/records` | Records summary for all exercises with counted sets | R3 | STAT-01, WEB-01 |

Starting, logging, finishing and discarding workouts have no endpoints: live logging is Android-only and offline
(WEB-03, BR-SYNC-07). A workout reaches the server only through sync, after it is finished (BR-SYNC-09).

### 3.6 Synchronization (`sync`)

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| POST | `/sync/push` | Apply a batch of changed unit snapshots atomically; returns one outcome per unit | R1 | SYNC-02, 03 · UC-22 · BR-SYNC-01..07, 09 |
| GET | `/sync/pull?after={seq}&limit={n}` | Return the user's units changed after a cursor, including deletion markers | R1 | SYNC-02 · UC-22 · BR-SYNC-05, 08 |

### 3.7 Operations

| Method | Path | Purpose | Release | Requirements |
|---|---|---|---|---|
| GET | `/health` | Public liveness summary (`UP` or `DOWN`) for the external monitor; no details | R1 | NFR-09, NFR-14 |
| GET | `/meta` | Minimum supported app version, maintenance flag, server time (informational only) | R1 | COM-03 |

Later releases add resource groups in the same style: `/body-entries` (R2, also a sync unit), `/public-programs`
with `likes`, `copies` and `reports` sub-resources (R3), `/trainer-applications`, `/coaching-links`,
`/trainees/{id}/…` (R4), `/admin/…` (R4), `/users/{id}/follows` (R5), `/subscriptions` (R6).

---

## 4. Authentication flow

Forma uses short-lived **access tokens** (JWT, 15 minutes) sent as `Authorization: Bearer <token>`, and long-lived
**refresh tokens** (opaque, 30 days sliding, rotated on every use) that identify a **session** bound to one device
(BR-ACC-03). Design details (signing, storage, reuse detection) are in
[security-architecture.md §3](security-architecture.md#3-authentication).

### 4.1 Registration and email verification (UC-01)

```mermaid
sequenceDiagram
    autonumber
    actor G as Guest
    participant A as Android app
    participant S as API
    participant M as Email provider

    G->>A: Enter email, password, units, language
    A->>A: Validate locally (BR-ACC-01)
    A->>S: POST /auth/registrations with deviceId
    S->>S: Check breached-password list, hash with Argon2id
    S->>S: Create unverified user, store hashed verification token (24 h)
    S->>M: Send verification email (user's language)
    S-->>A: 202 with registrationId and registration ticket
    A->>A: Keep ticket in secure storage, show Check your email
    G->>A: Open the link (Android App Link)
    A->>S: POST /auth/email-verifications with token
    S-->>A: 204 verified
    A->>S: POST /auth/registrations/{id}/session with ticket
    S-->>A: 201 access token, refresh token, session ID
    A->>S: GET /catalog/exercises/changes?after=0
    A->>S: GET /sync/pull?after=0
    A-->>G: Home screen
```

- The emailed link points to `https://<domain>/verify?token=…`. If the app is installed, Android App Links open
  it in the app; otherwise a minimal page served by the API (R1) or the web app (R3) shows a "Confirm my email"
  button that performs the `POST`. Link scanners in mail systems only issue `GET`s, so they never consume tokens.
- If the email is verified on another device, the app's "Check your email" screen exchanges the ticket when the
  user taps "I've verified", when the app returns to the foreground, and every few seconds while visible.
- An unverified account cannot sign in: `POST /auth/sessions` answers `403 email_not_verified` (AC-ACC-01-6).

### 4.2 Sign-in, refresh and sign-out (UC-02, UC-04, UC-22)

```mermaid
sequenceDiagram
    autonumber
    participant A as Android app
    participant S as API
    participant D as PostgreSQL

    A->>S: POST /auth/sessions with email, password, deviceId
    S->>D: Check lockout, verify Argon2id hash
    S->>D: Create session and refresh token family
    S-->>A: 200 accessToken 15 min, refreshToken 30 days
    Note over A: Access token in memory, refresh token in secure storage
    A->>S: Any call with Bearer access token
    S-->>A: 401 token_expired after 15 min
    A->>S: POST /auth/sessions/refresh with refresh token
    S->>D: Mark old token used, issue successor, extend session to 30 days
    S-->>A: 200 new access and refresh tokens
    A->>S: Retry original call
    A->>S: DELETE /auth/sessions/current
    S->>D: Revoke session
    S-->>A: 204
```

- The sync engine refreshes proactively when the access token has less than one minute left.
- If refresh fails with `401 session_expired` or `401 session_revoked`, the app stops syncing, keeps all local
  data and asks the user to sign in again when online (ACC-06, UC-22 2d). After signing in **as the same user**,
  pending changes are pushed (AC-ACC-06-2).

### 4.3 Password reset (UC-03)

`POST /auth/password-resets` always answers `202` with the same body (BR-ACC-05). If the account exists, a
single-use token valid for 1 hour is emailed. `POST /auth/password-resets/confirm` validates the new password
(BR-ACC-01), stores the new hash, marks the token used and revokes every session of the account (AC-ACC-04-2).

---

## 5. Concurrency and idempotency

### 5.1 Versions and conditional requests

Every sync unit has a server-assigned `version` (BR-SYNC-02). Resource endpoints expose it as an entity tag:

- Responses for a unit carry `ETag: "<version>"`.
- `PUT` on an existing unit and `DELETE` require `If-Match: "<version>"`; a missing header returns
  `428 Precondition Required`. Creating with `PUT` uses `If-None-Match: *`.
- When `If-Match` is not the current version, the unit's **conflict policy** decides (the same policy as sync):
  - Program: the server keeps its version, stores the submitted aggregate as a new program
    "<name> (conflict copy)" and answers `409 Conflict` with code `program_conflict`, the current version and the
    conflict copy's ID (BR-SYNC-03).
  - Workout, custom exercise, note, preferences: last-arriving wins. The server applies the request, records the
    replaced version in the sync log and answers `200` with the new version (BR-SYNC-03).
  - Edit of a deleted unit: the edit wins and the unit is restored (BR-SYNC-04).

### 5.2 Idempotency

- `PUT` and `DELETE` with client-generated IDs are idempotent by definition.
- `POST` endpoints with side effects (`/auth/registrations`, `/auth/password-resets`, `/me/exports`,
  `/sync/push`) accept an `Idempotency-Key` header (a UUID). The server stores the key, the user (or the hashed
  email for unauthenticated calls), a hash of the request body and the response for 24 hours (7 days for sync
  batches). A repeated key with the same body returns the stored response; with a different body it returns
  `422 idempotency_key_reused`.
- For `/sync/push` the key is the batch ID, which the device persists before the first attempt, so a retry after
  a lost response never applies a batch twice (BR-SYNC-01, AC-SYNC-02-2).

---

## 6. Error model

All errors use **RFC 9457 Problem Details** (`application/problem+json`), produced by Spring's `ProblemDetail`
support in one global exception handler.

```json
{
  "type": "https://<domain>/problems/validation-failed",
  "title": "Request validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/auth/registrations",
  "code": "validation_failed",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "errors": [
    { "pointer": "/password", "code": "password_too_common" }
  ]
}
```

| Field | Meaning |
|---|---|
| `type` | Stable URI per problem type, documented in the API reference |
| `title`, `detail` | English text for developers and logs; never shown to users |
| `code` | Stable machine-readable code that clients map to translated messages (NFR-08) |
| `traceId` | Correlates with server logs |
| `errors[]` | Field-level problems: JSON Pointer into the request body and a field `code` |
| Other extensions | Problem-specific data, e.g. `retryAfterSeconds`, `currentVersion`, `conflictCopyId` |

Problem catalog (initial):

| Status | `code` | When |
|---|---|---|
| 400 | `malformed_request` | Body is not valid JSON or does not match the schema structurally |
| 401 | `unauthenticated`, `token_expired`, `session_expired`, `session_revoked` | Missing or invalid credentials |
| 403 | `email_not_verified` | Sign-in or ticket exchange before verification (BR-ACC-07) |
| 403 | `forbidden` | Authenticated but not permitted (roles, from R3) |
| 404 | `not_found` | Unknown resource, **including resources owned by another user**, so IDs cannot be probed (NFR-06) |
| 409 | `email_in_use` | Registration or email change with an existing email (AC-ACC-01-3) |
| 409 | `program_conflict` | Program version conflict; body includes `currentVersion` and `conflictCopyId` |
| 410 | `link_expired`, `link_used` | Verification or reset token expired or already used (AC-ACC-04-3) |
| 413 | `payload_too_large` | Request above the size limit (sync batch over 1 MB) |
| 422 | `validation_failed` | Business or field validation (BR-ACC-01, BR-EX-05, BR-LOG-07) with `errors[]` |
| 422 | `idempotency_key_reused` | Same key, different body |
| 426 | `app_update_required` | App version below the minimum supported |
| 428 | `precondition_required` | `If-Match` missing on a versioned write |
| 429 | `rate_limited`, `sign_in_locked` | Rate limit or account lockout (BR-ACC-04), with `Retry-After` |
| 500 | `internal_error` | Unexpected error; details only in logs |
| 503 | `maintenance` | Planned maintenance (server migration, restore) |

Validation errors inside a sync batch do **not** fail the batch; they are reported as per-unit outcomes (see
[sync-architecture.md §5](sync-architecture.md#5-push-applying-a-batch)).

---

## 7. Pagination, filtering and limits

- **List endpoints** (`/history`, `/exercises`, `/programs`) use **cursor (keyset) pagination**: `limit` (default 50,
  maximum 200) and an opaque `cursor`; responses are `{ "items": [...], "nextCursor": "..." | null }`. Cursors encode
  the sort key and the ID, so pages stay stable while data changes. Sort order is fixed per endpoint (history:
  newest first, LOG-12).
- **Change feeds** (`/sync/pull`, `/catalog/exercises/changes`) use a numeric sequence cursor:
  `after` (exclusive) and `limit` (default 500 units, maximum 1000); responses include `nextCursor` and `hasMore`.
- **Filtering** uses explicit query parameters (`query`, `primaryMuscle`, `equipment`, `archived`), never a
  generic query language.
- **Size limits**: request bodies at most 1 MB (sync push batches are split by the client below this); text
  fields have maximum lengths in the contract (for example custom exercise names 80 characters, BR-EX-05).
  Structural limits on programs and workouts follow BR-LIM-01 once set.

---

## 8. Rate limiting

Two layers protect the home server: coarse rules at Cloudflare's edge (per IP, on `/auth/*`) and fine-grained
token buckets inside the API (Bucket4j). The client IP is taken from `CF-Connecting-IP`, which is trusted because
the API is reachable only through the tunnel.

| Scope | Limit | Requirement |
|---|---|---|
| Sign-in, per account | 10 failures in 15 minutes, then blocked for 15 minutes (stored in the database, survives restarts) | BR-ACC-04, NFR-05 |
| Sign-in, per IP | 20 attempts per minute | NFR-05 |
| Registration, per IP | 5 per hour | ACC-01 |
| Verification re-send, per account | 1 per minute | BR-ACC-07 |
| Password reset request, per email and per IP | 3 per hour per email, 10 per hour per IP | BR-ACC-05 |
| Token refresh, per session | 30 per minute | BR-ACC-03 |
| Sync push, per user | 60 per minute | SYNC-02 |
| Sync pull, per user | 120 pages per minute | SYNC-02 |
| Other authenticated requests, per user | 300 per minute | NFR-03 |

Exceeded limits return `429` with `Retry-After`. Responses also carry the `RateLimit-Policy` and `RateLimit`
headers. The app's sync engine treats `429` like any retryable failure and honours `Retry-After` (BR-SYNC-06).

---

## 9. Contract-first workflow

```mermaid
flowchart LR
    design["1. Edit openapi.yaml<br/>with examples"] --> lint["2. Spectral lint<br/>oasdiff breaking check"]
    lint --> gen["3. Generate<br/>Java interfaces and DTOs<br/>TypeScript types and client"]
    gen --> impl["4. Implement controllers<br/>and client calls"]
    impl --> test["5. Contract tests<br/>responses validated<br/>against the schema"]
    test --> docs["6. Publish rendered<br/>API reference"]
```

1. Every API change starts as a pull request to `packages/api-contract/openapi.yaml`, with request and response
   examples.
2. CI lints the contract with project rules (every operation has `security`, `operationId`, problem responses and
   examples; paths and properties follow the naming rules) and blocks unintended breaking changes.
3. The Gradle build generates Java interfaces and DTOs (with Bean Validation constraints) from the contract; the
   pnpm `generate` task produces `@forma/api-client` (openapi-typescript types and an openapi-fetch client).
   Generated code is never edited or committed.
4. Controllers implement the generated interfaces, so a mismatch with the contract fails compilation.
5. Integration tests validate real responses (including errors) against the contract, and the per-endpoint
   authorization tests are generated from the contract's operation list (NFR-06).
6. A static API reference is rendered from the contract and published with the documentation.

The contract also defines sync unit snapshot schemas (program, workout, custom exercise, note, preferences), so
the device's outbox payloads and the server's handlers share one definition.
