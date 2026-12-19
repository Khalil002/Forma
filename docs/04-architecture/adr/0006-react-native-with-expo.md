# ADR-0006: React Native with Expo for the Android app

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Forma needs an Android app in R1, a web app in R3 and possibly iOS in R6 (CB-4). The app needs an on-device
database, background-capable notifications for the rest timer, secure storage and localization. The developer works
alone and part-time (CB-1). React Native with Expo is the stated technology (CT-1); this record confirms the choice
against the alternatives.

## Decision drivers

- Code sharing with the TypeScript web app (types, API client, business rules, translations)
- Maintained native modules for SQLite, notifications, secure storage and localization
- Low native-maintenance burden; a path to iOS
- Local performance for NFR-02

## Considered options

1. React Native with Expo (development builds, config plugins, Expo Router)
2. Native Android (Kotlin, Jetpack Compose, Room)
3. Flutter
4. Bare React Native without Expo

## Decision outcome

Chosen option: **React Native with Expo**, on Expo SDK 58 (React Native 0.88, New Architecture), TypeScript in
strict mode, using development builds so that local native modules (the rest-timer notification) can be added.

### Consequences

- Good, because `@forma/domain`, `@forma/api-client` and `@forma/i18n` are shared with the web app.
- Good, because Expo maintains the native modules Forma needs and handles Android SDK upgrades.
- Good, because iOS later reuses nearly all of the code.
- Bad, because Android-specific behaviour (exact alarms, chronometer notifications) needs a small native module.
- Bad, because the app follows Expo's release cadence; SDK upgrades are scheduled work.

### Confirmation

An R1 spike validates the rest-timer alert on several vendors' phones (RK-4) and the set-completion latency on the
reference device (NFR-02).

## Pros and cons of the options

### Native Android

- Good, because it gives the best platform integration and tooling.
- Bad, because nothing is shared with the web app, and iOS would be a third code base.

### Flutter

- Good, because it performs well and has good offline libraries.
- Bad, because Dart shares nothing with the TypeScript web app and generated API client.

### Bare React Native

- Bad, because it means maintaining native projects by hand with no benefit over Expo's development builds.
