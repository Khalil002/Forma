# ADR-0015: Next.js web app with a backend-for-frontend for authentication (R3)

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

R3 adds a web app for history, records, charts, program editing and public programs (WEB-01, WEB-02, PROG-11..17).
It is online-only (A3, WEB-03). Public program pages should be visible to search engines. Tokens in a browser must
be protected from script access. Next.js is the stated technology (CT-1); how should it integrate with the API?

## Decision drivers

- Server rendering for public pages
- No tokens readable by page scripts
- Reuse of the generated API client, business rules and translations
- Self-hostable on the same server (commercial use allowed)

## Considered options

1. Next.js with route handlers acting as a backend for frontend, self-hosted in the Compose project
2. Next.js as a pure client-side app holding tokens in browser storage
3. A separate single-page app built with Vite

## Decision outcome

Chosen option: **Next.js (App Router) with a backend for frontend**. The Next.js server signs users in through the
API, keeps the refresh token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie, and calls the API server-side.
Public program pages are server-rendered. The app runs as a `web` container behind the same tunnel.

### Consequences

- Good, because tokens are never exposed to browser scripts and CORS on the API stays closed.
- Good, because the web app shares `@forma/api-client`, `@forma/domain` and `@forma/i18n` with the Android app.
- Bad, because the Next.js server is one more container to run and monitor on the home host.

## Pros and cons of the options

### Client-side app with tokens in browser storage

- Bad, because tokens in browser storage are exposed to cross-site scripting.

### Vite single-page app

- Good, because it is simpler to build.
- Bad, because it offers no server rendering for public pages and no natural place for the cookie-holding BFF.
