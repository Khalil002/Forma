# Forma mobile app

The Forma Android app, built with Expo (SDK 58), Expo Router and TypeScript.
This version works fully on the device: there are no accounts and no server yet, and all data lives in a local SQLite database.

## Features

- **Exercise library** of 764 exercises (search, muscle and equipment filters), plus your own custom exercises and a personal note per exercise.
- **Programs** with weeks and workouts, planned sets (reps range, weight, time or distance), set types, rest times, duplicate and reorder. Repeating or fixed-length programs, one active at a time.
- **Today** shows the next workout of the active program, with start and skip. Empty workouts are also supported.
- **Workout logging** with targets and previous values pre-filled, one-side-at-a-time exercises, warm-up and drop sets, RPE and to-failure flags, replace and reorder exercises.
- **Rest timer** that starts when a set is checked, with ±15 s and skip, and a notification when it ends, even with the app closed.
- **Personal records** (max weight, estimated 1RM, rep records) flagged live and shown in a summary when the workout ends.
- **History** with workout details, editing and deletion. Records are recalculated from history.
- **Settings:** kg or lb, km or mi, English or Spanish, and automatic finishing of forgotten workouts.

## Run it

Requirements: Node.js 22 or newer and an Android phone with [Expo Go](https://expo.dev/go) for SDK 58, or an Android emulator.

```bash
cd app
npm install
npx expo start
```

Scan the QR code with Expo Go. To build and install a native debug build instead, run `npx expo run:android` with the Android SDK installed.

## Checks

```bash
npm run lint        # ESLint (Expo config)
npm run typecheck   # TypeScript
npm test            # Jest: domain rules and repository tests on a real SQLite engine
```

## Code layout

| Folder | Contents |
| --- | --- |
| `src/app/` | Screens and navigation (Expo Router) |
| `src/domain/` | Pure business rules: units, validation, records, program position, rest and auto-finish |
| `src/db/` | SQLite schema (Drizzle), migrations and the change notifier used by screens |
| `src/repo/` | Data access for preferences, exercises, programs and workouts |
| `src/ui/` | Theme, shared components and the workout logging components |
| `src/timer/` | Rest timer and its notification |
| `src/i18n/` | English and Spanish text |
| `src/data/` | Built-in exercise data |
| `scripts/` | Script that builds `src/data/exercises.json` from the source dataset |

## Credits

Exercise data and images come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), released into the public domain (Unlicense). Images are loaded from that repository, so they need a connection; everything else works offline.
