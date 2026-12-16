# ADR-0005: JWT access tokens with rotating opaque refresh tokens

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

The Android app must stay signed in for long periods, including weeks offline, and an expired session may only stop
syncing (ACC-06). BR-ACC-03 sets a 15-minute access credential and a 30-day refresh credential renewed on every
refresh. Sessions must be revocable (NFR-05), and password reset and account deletion must end every session
(BR-ACC-05, BR-OWN-05). The web app (R3) also needs authentication. How should sessions be implemented?

## Decision drivers

- Stateless, cheap validation of most requests on a small host
- Immediate revocation when required
- Theft detection for long-lived credentials
- Tolerance of lost responses on mobile networks
- Compatibility with a future web BFF and with OpenID Connect sign-in (R6)

## Considered options

1. Short-lived JWT access tokens plus opaque, rotating, server-stored refresh tokens bound to a device session
2. Server-side sessions with an opaque session token on every request
3. Long-lived JWTs without refresh
4. An external identity provider (for example Keycloak or a hosted service)

## Decision outcome

Chosen option: **ES256-signed JWT access tokens (15 minutes) and opaque refresh tokens (30 days sliding) rotated on
every use**, with reuse detection, a 60-second grace for lost responses, and a per-request session check backed by a
cache so revocation is immediate. Details are in
[security-architecture.md §3](../security-architecture.md#3-authentication).

### Consequences

- Good, because most requests are validated with a signature check and a cached session lookup.
- Good, because a stolen refresh token is detected on reuse and the session is revoked.
- Good, because sessions are per device and can be listed and revoked by the user.
- Bad, because rotation adds state and edge cases (concurrent refreshes, lost responses) that must be tested.
- Bad, because the session check makes access tokens not purely stateless; with a single instance this costs a cache
  hit, and with several instances the cache would move to a shared store.

### Confirmation

Automated tests cover expiry, rotation, reuse detection, the grace window, lockout and revocation after password
reset (AC-ACC-03-3, AC-ACC-04-2).

## Pros and cons of the options

### Server-side sessions only

- Good, because revocation is trivially immediate.
- Bad, because every request needs a database lookup and the mobile client still needs a long-lived credential
  with the same rotation concerns.

### Long-lived JWTs

- Bad, because they cannot be revoked and a stolen token is valid for weeks.

### External identity provider

- Good, because it provides mature flows and social sign-in.
- Bad, because self-hosting Keycloak is heavy for the home server and hosted providers add cost and a dependency for
  a simple email-and-password flow; social sign-in in R6 can be added with OpenID Connect in `identity`.
