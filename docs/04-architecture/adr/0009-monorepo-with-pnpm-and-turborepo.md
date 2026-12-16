# ADR-0009: Monorepo with pnpm workspaces and Turborepo

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Forma has a Spring Boot server, an Expo app, a Next.js web app (R3), an OpenAPI contract, a generated TypeScript
client, shared TypeScript business rules and translations. The repository already has `app/` and `server/`. How
should the code be organized and built?

## Decision drivers

- Contract, client, rules and translations must change together with their consumers
- One pull request per feature across server and clients
- Fast CI that rebuilds only what changed
- Simple tooling for one developer

## Considered options

1. One repository: pnpm workspaces and Turborepo for TypeScript packages, Gradle for the server
2. One repository with Nx for everything
3. Separate repositories per application and shared packages published to a registry

## Decision outcome

Chosen option: **one repository with pnpm workspaces and Turborepo**. Layout: `app/`, `web/`, `server/`,
`packages/{api-contract, api-client, domain, i18n, config}`, `test-vectors/`, `infra/`, `docs/`. The server
stays a Gradle build reading the contract from `packages/api-contract`; CI jobs are selected by path filters.

### Consequences

- Good, because a feature changes contract, server and app in one reviewed pull request.
- Good, because Turborepo caches `generate`, `lint`, `typecheck`, `test` and `build` per package.
- Good, because pnpm's strict resolution catches undeclared dependencies.
- Bad, because React Native's Metro bundler needs monorepo-aware configuration (supported by Expo; hoisted linking
  is used if a native module requires it).
- Bad, because two build systems (pnpm and Gradle) coexist; they meet only at the contract file and test vectors.

## Pros and cons of the options

### Nx

- Good, because it is powerful and has plugins for Gradle and Expo.
- Bad, because it is heavier and more opinionated than this repository needs.

### Separate repositories

- Bad, because versioning and publishing shared packages adds work and lets contract and clients drift.
