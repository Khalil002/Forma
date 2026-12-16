# Forma: Shared business rules (`@forma/domain`) and cross-language test vectors

Rules that must work offline run on the device in TypeScript; the rules the server also needs run in Java. Both
implementations are verified against one set of language-neutral JSON test vectors
([ADR-0011](../04-architecture/adr/0011-shared-business-rules-verified-by-test-vectors.md)). This document
specifies the package, the numeric model that makes results identical in both languages, the public functions,
their Java equivalents and the test-vector format.

---

## 1. Package

`packages/domain` is published inside the monorepo as `@forma/domain`. It is pure TypeScript: no React, no
React Native, no database, no I/O, no clock (time is always a parameter). It is used by the Android app and, from R3,
by the web app (formatting, units, records display).

```
packages/domain/src/
  index.ts                 public exports only
  numeric/                 Grams, HalfPounds, integer helpers (roundHalfAwayFromZero, intDiv)
  units/                   BR-OWN-04 conversions and display rounding
  values/                  BR-LOG-07 set value rules, BR-LOG-06 unilateral auto-fill
  records/                 BR-PR-01..09 counted sets, e1RM, volume, bests, set badges, records
  program/                 BR-PROG-03..06, 09, 10 sequence and position; BR-PROG-07 rest resolution
  workout/                 BR-LOG-02/03 workout factory, BR-LOG-08 finish pruning, BR-LOG-09 previous performance,
                           BR-LOG-10 naming, BR-LOG-12 auto-finish decision
  ids/                     BR-SYNC-01 deterministic UUIDv5 IDs for singleton units
  types.ts                 TrackingType, SetType, ProgramLengthType, PositionStatus, ...
packages/domain/test/
  vectors.test.ts          runs every file in /test-vectors whose "implementations" include "ts"
  *.test.ts                property-based and example tests for TS-only rules
```

| Area | Rules | TypeScript | Java | Java location |
|---|---|---|---|---|
| Units | BR-OWN-04 | yes | yes | `dev.forma.shared.kernel.units` |
| Set values | BR-LOG-07 | yes | yes | `dev.forma.training.domain.SetValueRules`, used also by `programs` for targets |
| Unilateral auto-fill | BR-LOG-06 | yes | no (UI behaviour only) | – |
| Program sequence and position | BR-PROG-03..06, 09, 10 | yes | yes | `dev.forma.programs.domain.ProgramSequence`, `PositionRules` |
| Records | BR-PR-01..09 | yes | yes, from R3 | `dev.forma.records.domain.RecordsCalculator` |
| Deterministic IDs | BR-SYNC-01 | yes | yes | `dev.forma.shared.kernel.ids.DeterministicIds` |
| Rest resolution, workout factory, pruning, naming, previous performance, auto-finish | BR-PROG-07, BR-LOG-02, 03, 08, 09, 10, 12 | yes | no (the device is the only place these run) | – |

Rules that only the server applies (conflict policies, conflict-copy IDs, name-collision suffix) also have vectors,
marked `"implementations": ["java"]`.

---

## 2. Numeric model

Floating-point arithmetic differs in subtle ways between languages and accumulates error, so every rule computes on
**integers**:

| Quantity | Internal representation | API and database | Display |
|---|---|---|---|
| Weight | integer **grams** (`Grams`) | kg as a decimal with at most 3 decimals | kg (up to 2 decimals) or lb (0.5 lb steps) |
| Reps | integer | integer | integer |
| Duration | integer seconds | integer seconds | `m:ss` / `h:mm:ss` |
| Distance | integer metres | integer metres | km or mi, 2 decimals |
| RPE | integer **half points** (`rpe × 2`) | decimal with step 0.5 | `8.5` |
| e1RM, volume | integer grams (volume can exceed 2^31: `long` in Java, `number` in TS stays exact below 2^53) | – | as weight |

### 2.1 Why grams, not 0.25 kg steps

BR-LOG-07 allows 0.25 kg steps, or 0.5 lb steps when the user's display unit is lb. The two grids do not align: if a
weight entered in pounds were stored rounded to the nearest 0.25 kg, 409 of the 4,410 half-pound values from 0 to
2,205 lb would display as a different number of pounds after the round trip (for example, a lifter would enter
135 lb and later see 134.5 or 135.5). Weights entered in lb are therefore converted exactly to the nearest gram, and
a weight is valid if it lies on **either** grid:

```
valid(g) = g mod 250 = 0                          -- 0.25 kg step
        or g = gramsFromHalfPounds(halfPoundsFromGrams(g))   -- 0.5 lb step
```

With gram precision every half-pound value round-trips exactly (verified for the full range by a vector).

### 2.2 Exact integer definitions

`H = 226796185` is the number of micrograms in half a pound (0.5 × 453.59237 g, exact).

| Function | Definition (integer division `÷` truncates toward zero, applied to absolute values; the sign is restored) |
|---|---|
| `gramsFromKg(kg)` | `round(kg × 1000)`; rejects input with more than 3 decimals |
| `gramsFromHalfPounds(n)` | `sign(n) × ((|n| × H + 500000) ÷ 1000000)` (round half away from zero) |
| `halfPoundsFromGrams(g)` | `sign(g) × ((|g| × 2000000 + H) ÷ (2H))` |
| `e1rmGrams(g, reps)` | `reps = 1 → g`; `2 ≤ reps ≤ 10 → (g × (30 + reps) + 15) ÷ 30`; otherwise none (BR-PR-05) |
| `volumeGrams(sets)` | `Σ g × repsForVolume` (BR-PR-06, BR-PR-07) |

Both implementations use exactly these formulas; intermediate products stay below 2^53, so TypeScript `number`
arithmetic is exact (Java uses `long`).

---

## 3. Units (BR-OWN-04)

```ts
export type Grams = number;        // integer
export type HalfPounds = number;   // integer
export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';

export function gramsFromKg(kg: number): Grams;
export function gramsFromInput(value: number, unit: WeightUnit): Grams;     // lb input must be a 0.5 lb multiple
export function halfPoundsFromGrams(g: Grams): HalfPounds;
export function gramsFromHalfPounds(n: HalfPounds): Grams;
export function displayWeight(g: Grams, unit: WeightUnit): number;          // kg: g/1000 rounded to 0.01; lb: n/2
export function kgFromGrams(g: Grams): number;                              // for the API (3 decimals)
export function isOnWeightGrid(g: Grams): boolean;
export function weightStepFor(unit: WeightUnit): { stepGrams: Grams } | { stepHalfPounds: 1 };   // keypad +/- (P7: 2.5 kg / 5 lb)
export function displayDistance(m: number, unit: 'km' | 'mi'): number;      // 2 decimals
export function metresFromInput(value: number, unit: 'km' | 'mi'): number;  // rounded to whole metres
export function cmFromInches(inches: number): number;                       // R2 body measurements, 0.1 cm
```

Java: `dev.forma.shared.kernel.units.WeightConversions` with the same functions as `static long` methods, and the
`Weight` record (grams) with `Weight.ofKg(BigDecimal)` that rejects more than 3 decimals.

---

## 4. Set values (BR-LOG-07) and unilateral auto-fill (BR-LOG-06)

```ts
export type TrackingType = 'weight_reps' | 'bodyweight_reps' | 'duration' | 'distance_duration';
export type SetType = 'warm_up' | 'working' | 'drop';

export interface ExerciseTraits { trackingType: TrackingType; unilateral: boolean }

export interface SetValues {
  weightGrams: Grams | null;
  reps: number | null;
  repsLeft: number | null;
  repsRight: number | null;
  durationSeconds: number | null;
  durationLeftSeconds: number | null;
  durationRightSeconds: number | null;
  distanceMetres: number | null;
  rpeHalves: number | null;          // 2..20
}

export type ValueViolationCode =
  | 'required' | 'not_allowed' | 'out_of_range' | 'invalid_step' | 'negative_not_allowed' | 'not_integer';
export interface ValueViolation { field: keyof SetValues; code: ValueViolationCode }

/** Fields used by a tracking type and side mode (domain model §2.4 table). */
export function fieldsFor(traits: ExerciseTraits): ReadonlyArray<keyof SetValues>;

/** Violations that prevent marking a set done. Empty array = can be marked done. */
export function validateForDone(values: SetValues, traits: ExerciseTraits): ValueViolation[];

/** Violations for values that are present (used while typing and for planned-set targets). */
export function validatePartial(values: Partial<SetValues>, traits: ExerciseTraits): ValueViolation[];

/** BR-LOG-06: returns the new pair after the user edits one side. */
export function autofillSides(
  before: { left: number | null; right: number | null },
  edited: 'left' | 'right',
  value: number | null,
): { left: number | null; right: number | null };
```

| Field | Range | Step | Required for done when |
|---|---|---|---|
| `weightGrams` | −500,000 to 1,000,000; negative only for `bodyweight_reps` | grid of §2.1 | `weight_reps` (bodyweight: optional, empty = no added weight) |
| `reps`, `repsLeft`, `repsRight` | 1 to 999 | integer | rep-based types; unilateral needs both sides |
| `durationSeconds`, left, right | 1 to 86,400 | integer | `duration` (unilateral: both sides), `distance_duration` |
| `distanceMetres` | 1 to 1,000,000 | integer | `distance_duration` |
| `rpeHalves` | 2 to 20 | integer (0.5 RPE) | never |

Fields that are not used by the traits must be `null` (`not_allowed`). The same function validates planned-set
targets (`validatePartial`, plus `repsMin ≤ repsMax`). Java: `SetValueRules.validateForDone(SetValues, ExerciseTraits)`
returns `Validation` whose violation codes are the same strings, with pointers built by the caller.

---

## 5. Program position (BR-PROG-03..06, 09, 10)

```ts
export type ProgramLengthType = 'fixed' | 'repeating';
export type PositionStatus = 'at_workout' | 'complete';

export interface ProgramShape {
  lengthType: ProgramLengthType;
  weeks: ReadonlyArray<{ order: number; workouts: ReadonlyArray<{ id: string; order: number }> }>;
}
export interface Position {
  nextProgramWorkoutId: string | null;
  nextSequenceIndex: number;
  status: PositionStatus;
}

/** BR-PROG-03: program workout IDs week by week, then by program workout order. */
export function sequenceOf(program: ProgramShape): string[];

/** BR-PROG-10: start at the chosen program workout, default the first of week 1. */
export function activate(sequence: readonly string[], startProgramWorkoutId?: string): Position;

/** BR-PROG-04, 05, 06: after finishing or skipping a program workout (not necessarily the next one). */
export function advanceAfter(position: Position, sequence: readonly string[], lengthType: ProgramLengthType,
                             completedProgramWorkoutId: string): Position;

/** BR-PROG-09: re-anchor after the program was edited (next workout deleted or moved). */
export function resolve(position: Position, sequence: readonly string[], lengthType: ProgramLengthType): Position;

/** BR-PROG-06: "Restart" a completed program. */
export function restart(sequence: readonly string[]): Position;

/** BR-PROG-07: effective rest seconds; null = no automatic timer. */
export function effectiveRestSeconds(override: { enabled: boolean; seconds: number } | null,
                                     programDefault: { enabled: boolean; seconds: number } | null): number | null;
```

Algorithm of `advanceAfter`: find `i = indexOf(completed)`. If not found (the program workout was deleted after the
workout started) the position is only `resolve`d. Otherwise, if `i + 1 < length` the next is `sequence[i + 1]`; at the
end a fixed program becomes `complete` (`nextProgramWorkoutId = null`, `nextSequenceIndex = length`) and a repeating
one wraps to index 0.

Algorithm of `resolve`: a `complete` position stays complete. If `nextProgramWorkoutId` is still in the sequence, only
its index is refreshed. Otherwise the stored `nextSequenceIndex` decides: the workout now at that index (the one that
followed the deleted one), or `complete`/wrap when the index is past the end. An empty sequence gives
`{ null, 0, 'at_workout' }` ("no workouts yet").

Java: `ProgramSequence.of(Program)` and `PositionRules` with the same four operations.

---

## 6. Records (BR-PR-01..09)

```ts
export interface LoggedSet {
  setId: string;
  workoutId: string;
  setType: SetType;
  done: boolean;
  doneAt: string | null;            // ISO instant; orders "earlier sets" within a workout
  order: number;                    // exercise order * 1000 + set order, tie-breaker
  values: SetValues;
}

/** BR-PR-01, 02, 07: null when the set does not count. */
export interface CountedSet {
  setId: string; workoutId: string;
  weightGrams: Grams;               // > 0 (added weight for bodyweight + reps)
  repsForRecords: number;           // unilateral: min(left, right)
  repsForVolume: number;            // unilateral: left + right
}
export function countedSet(set: LoggedSet, traits: ExerciseTraits): CountedSet | null;

export function e1rmGrams(weightGrams: Grams, reps: number): Grams | null;            // BR-PR-05
export function sessionVolumeGrams(sets: readonly CountedSet[]): Grams;                // BR-PR-06

export interface Bests {
  maxWeight: Grams | null;
  repBest: Readonly<Record<number, Grams>>;        // keys 1..12 (BR-PR-04)
  e1rm: Grams | null;
  sessionVolume: Grams | null;
}
export const EMPTY_BESTS: Bests;
export function bestsOf(workouts: ReadonlyArray<{ workoutId: string; sets: readonly CountedSet[] }>): Bests;
export function mergeSet(bests: Bests, set: CountedSet): Bests;

export type RecordHit =
  | { metric: 'max_weight'; value: Grams }
  | { metric: 'rep_pr'; reps: number; value: Grams }
  | { metric: 'e1rm'; value: Grams }
  | { metric: 'session_volume'; value: Grams };

/** BR-PR-09: badges for the done sets of the current workout, recomputed after every change. */
export function setBadges(currentSets: readonly LoggedSet[], traits: ExerciseTraits,
                          baselineFromOtherWorkouts: Bests): ReadonlyMap<string, RecordHit[]>;

/** Session volume record for the summary (P7: volume only in the summary). */
export function sessionVolumeHit(currentSets: readonly LoggedSet[], traits: ExerciseTraits,
                                 baselineFromOtherWorkouts: Bests): RecordHit | null;

/** BR-PR-03..08: full records of one exercise with the workout and set that achieved each. */
export interface ExerciseRecords {
  maxWeight: RecordEntry | null;
  repRecords: ReadonlyArray<RecordEntry & { reps: number }>;
  e1rm: RecordEntry | null;
  bestSessionVolume: RecordEntry | null;
}
export interface RecordEntry { value: Grams; workoutId: string; setId: string | null; achievedAt: string }
export function exerciseRecords(history: ReadonlyArray<{ workoutId: string; finishedAt: string;
                                                          sets: readonly LoggedSet[] }>,
                                traits: ExerciseTraits): ExerciseRecords;
```

Rules encoded:
- A set counts when it is done, its type is `working` or `drop`, the exercise is `weight_reps` or
  `bodyweight_reps`, and its weight is greater than 0 (BR-PR-01, 02).
- `setBadges` walks the current workout's done sets in `doneAt` order (then `order`). For each counted set, the
  baseline is the other finished workouts' bests merged with the earlier counted sets of this workout. A metric is a
  hit when the set's value is **strictly greater** than a baseline value that **exists** (ties are not PRs,
  BR-PR-09). The first performance of a metric (no previous value) is recorded in the records screen but does not
  produce a badge, so a new user's first workouts are not covered in badges.
- Earliest achievement wins in `exerciseRecords` when two sets have the same value (the record keeps its original
  date).

Java (R3): `RecordsCalculator` with `countedSet`, `e1rmGrams`, `bestsOf`, `exerciseRecords`. The server never
computes badges; `setBadges` vectors are `"implementations": ["ts"]`.

---

## 7. Workout rules used only on the device

```ts
export interface PlannedSource {              // read from the program unit at start
  programId: string; programName: string; programWorkoutId: string; programWorkoutName: string;
  defaultRest: { enabled: boolean; seconds: number };
  exercises: ReadonlyArray<{ plannedExerciseId: string; exerciseId: string; order: number; programNote: string | null;
                             restOverride: { enabled: boolean; seconds: number } | null;
                             sets: ReadonlyArray<{ order: number; setType: SetType; targets: SetTargets }> }>;
}
export interface NewWorkout { /* workout, workout exercises and workout sets with fresh IDs, see mobile-design §6 */ }

/** BR-LOG-02, 03, BR-PROG-07, pre-fill rule (targets → previous performance → empty). */
export function workoutFromProgramWorkout(src: PlannedSource, previous: PreviousPerformanceLookup,
                                          traits: TraitsLookup, ids: () => string,
                                          now: string, utcOffsetMinutes: number): NewWorkout;

/** BR-LOG-10 */
export function emptyWorkoutName(localDate: string, format: (isoDate: string) => string): string;

/** BR-LOG-09: done sets of the most recent finished workout containing the exercise, by set position. */
export function previousAtPosition(previousSets: readonly LoggedSet[], position: number): SetValues | null;

/** BR-LOG-04, 08: what finishing would remove; canFinish = at least one done set. */
export function finishPlan(workout: WorkoutShape): { canFinish: boolean; removedSetIds: string[];
                                                     removedExerciseIds: string[] };

/** BR-LOG-12 (measured from startedAt; finish time = lastActivityAt). */
export function autoFinishDecision(w: { startedAt: string; lastActivityAt: string; hasDoneSet: boolean },
                                   autoFinishHours: number | null, now: string):
  { action: 'none' } | { action: 'finish'; finishedAt: string } | { action: 'discard' };
```

These are covered by TypeScript unit and property-based tests (fast-check), for example "finishing never leaves an
exercise without sets" and "auto-finish never sets `finishedAt` after `now`".

---

## 8. Deterministic IDs (BR-SYNC-01)

Singleton units get the same ID on every device (sync-architecture §2.2):

```ts
export const FORMA_ID_NAMESPACE = '5d3f9a1c-7b2e-4c8d-9a6f-0e1b2c3d4e5f';
export const preferencesId   = (userId: string) => uuidv5(`preferences:${userId}`, FORMA_ID_NAMESPACE);
export const trainingStateId = (userId: string) => uuidv5(`training_state:${userId}`, FORMA_ID_NAMESPACE);
export const exerciseNoteId  = (userId: string, exerciseId: string) =>
  uuidv5(`exercise_note:${userId}:${exerciseId}`, FORMA_ID_NAMESPACE);
```

UUIDs in names are lower-case canonical strings. Java: `DeterministicIds` using `UUID.nameUUIDFromBytes`-style
SHA-1 name-based generation (version 5, not Java's built-in version 3).

---

## 9. Cross-language test vectors

### 9.1 Layout

```
test-vectors/
  README.md
  schema/vector-file.schema.json
  units/BR-OWN-04/weight-conversion.json
  units/BR-OWN-04/weight-grid.json
  values/BR-LOG-07/weight-reps.json
  values/BR-LOG-07/bodyweight-duration-distance.json
  values/BR-LOG-06/unilateral-autofill.json
  program/BR-PROG-03/sequence.json
  program/BR-PROG-05/advance-after.json
  program/BR-PROG-06/end-of-program.json
  program/BR-PROG-09/deleted-next.json
  program/BR-PROG-07/effective-rest.json
  records/BR-PR-02/counted-sets.json
  records/BR-PR-05/e1rm.json
  records/BR-PR-06/volume.json
  records/BR-PR-09/set-badges.json
  records/BR-PR-08/exercise-records.json
  ids/BR-SYNC-01/deterministic-ids.json
  sync/BR-SYNC-03/conflict-policies.json        (java only)
  sync/BR-EX-05/name-collision.json             (java only)
```

### 9.2 File format

```json
{
  "$schema": "../../schema/vector-file.schema.json",
  "rule": "BR-PR-05",
  "function": "records.e1rmGrams",
  "implementations": ["ts", "java"],
  "description": "Epley e1RM from counted sets of 2 to 10 reps; a 1-rep set uses the weight itself",
  "cases": [
    { "id": "BR-PR-05-001", "description": "…", "input": { }, "expected": { } }
  ]
}
```

| Field | Meaning |
|---|---|
| `function` | Stable name of the function under test, `<area>.<function>`. Each runner has a registry mapping names to adapters (TS: a record of functions; Java: a `Map<String, VectorAdapter>`) |
| `implementations` | Which runners must execute the file. A runner that meets a file for it with an unknown `function` **fails** (so a new vector cannot be skipped by accident) |
| `input`, `expected` | Plain JSON. Weights are given as kg decimals (`"weightKg": 61.235`) and converted with `gramsFromKg`, so vectors stay readable; expected weights are compared in grams |
| `expected.violations` | For validation functions: list of `{ "field", "code" }`, compared as a set |

Runners:
- **TypeScript**: `packages/domain/test/vectors.test.ts` globs `test-vectors/**/*.json`, validates each file against
  the schema (Ajv) and generates one Jest test per case.
- **Java**: `dev.forma.vectors.TestVectorSuite` (JUnit 5 `@TestFactory`) in the server's test sources reads the
  same folder through a Gradle `testResources` source set pointing at `../test-vectors`, and creates one
  `DynamicTest` per case.
- CI runs both on every pull request that touches `packages/domain`, `server/` or `test-vectors/`.
- Until the `records` module exists (R3), the Java runner lists `records.*` functions as not yet implemented in
  its registry configuration and skips them explicitly (reported as skipped, not passed); the exclusion is removed
  when `RecordsCalculator` is added.

### 9.3 Example vectors

**Weight conversion (BR-OWN-04)**: lb input converted to grams and back without drift.

```json
{
  "rule": "BR-OWN-04",
  "function": "units.weightRoundTrip",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-OWN-04-001", "input": { "value": 135, "unit": "lb" },
      "expected": { "grams": 61235, "displayLb": 135, "displayKg": 61.24 } },
    { "id": "BR-OWN-04-002", "input": { "value": 45, "unit": "lb" },
      "expected": { "grams": 20412, "displayLb": 45, "displayKg": 20.41 } },
    { "id": "BR-OWN-04-003", "input": { "value": -22.5, "unit": "lb" },
      "expected": { "grams": -10206, "displayLb": -22.5, "displayKg": -10.21 } },
    { "id": "BR-OWN-04-004", "input": { "value": 102.5, "unit": "kg" },
      "expected": { "grams": 102500, "displayLb": 226, "displayKg": 102.5 } },
    { "id": "BR-OWN-04-005", "description": "every half pound from 0 to 2205 lb round-trips",
      "input": { "sweepHalfPounds": { "from": 0, "to": 4410 } }, "expected": { "allRoundTrip": true } }
  ]
}
```

**Weight grid (BR-LOG-07)**

```json
{
  "rule": "BR-LOG-07",
  "function": "units.isOnWeightGrid",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-LOG-07-010", "input": { "weightKg": 60.25 },  "expected": { "valid": true } },
    { "id": "BR-LOG-07-011", "input": { "weightKg": 61.235 }, "expected": { "valid": true },
      "description": "135 lb converted to grams" },
    { "id": "BR-LOG-07-012", "input": { "weightKg": 60.3 },   "expected": { "valid": false } },
    { "id": "BR-LOG-07-013", "input": { "weightKg": 20.413 }, "expected": { "valid": false },
      "description": "one gram off the 45 lb value" }
  ]
}
```

**Set values for done (BR-LOG-07)**

```json
{
  "rule": "BR-LOG-07",
  "function": "values.validateForDone",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-LOG-07-001", "description": "valid bilateral weight + reps",
      "input": { "traits": { "trackingType": "weight_reps", "unilateral": false },
                 "values": { "weightKg": 80, "reps": 8 } },
      "expected": { "violations": [] } },
    { "id": "BR-LOG-07-002", "description": "zero reps cannot be done",
      "input": { "traits": { "trackingType": "weight_reps", "unilateral": false },
                 "values": { "weightKg": 80, "reps": 0 } },
      "expected": { "violations": [ { "field": "reps", "code": "out_of_range" } ] } },
    { "id": "BR-LOG-07-003", "description": "negative weight only for bodyweight + reps",
      "input": { "traits": { "trackingType": "weight_reps", "unilateral": false },
                 "values": { "weightKg": -10, "reps": 5 } },
      "expected": { "violations": [ { "field": "weightGrams", "code": "negative_not_allowed" } ] } },
    { "id": "BR-LOG-07-004", "description": "assisted pull-up",
      "input": { "traits": { "trackingType": "bodyweight_reps", "unilateral": false },
                 "values": { "weightKg": -15, "reps": 6 } },
      "expected": { "violations": [] } },
    { "id": "BR-LOG-07-005", "description": "unilateral needs both sides; bilateral field not allowed",
      "input": { "traits": { "trackingType": "weight_reps", "unilateral": true },
                 "values": { "weightKg": 20, "reps": 10, "repsLeft": 10 } },
      "expected": { "violations": [ { "field": "reps", "code": "not_allowed" },
                                    { "field": "repsRight", "code": "required" } ] } },
    { "id": "BR-LOG-07-006", "description": "RPE in half steps",
      "input": { "traits": { "trackingType": "weight_reps", "unilateral": false },
                 "values": { "weightKg": 100, "reps": 3, "rpe": 8.25 } },
      "expected": { "violations": [ { "field": "rpeHalves", "code": "invalid_step" } ] } }
  ]
}
```

**Unilateral auto-fill (BR-LOG-06)**

```json
{
  "rule": "BR-LOG-06",
  "function": "values.autofillSides",
  "implementations": ["ts"],
  "cases": [
    { "id": "BR-LOG-06-001", "input": { "before": { "left": null, "right": null }, "edited": "left", "value": 10 },
      "expected": { "left": 10, "right": 10 } },
    { "id": "BR-LOG-06-002", "description": "the other side was already filled: no auto-fill",
      "input": { "before": { "left": null, "right": 8 }, "edited": "left", "value": 10 },
      "expected": { "left": 10, "right": 8 } },
    { "id": "BR-LOG-06-003", "description": "overwriting an auto-filled value keeps the other side",
      "input": { "before": { "left": 10, "right": 10 }, "edited": "right", "value": 9 },
      "expected": { "left": 10, "right": 9 } }
  ]
}
```

**Program position (BR-PROG-05, 06, 09)**: sequence of a two-week program `A1, B1, A2, B2`.

```json
{
  "rule": "BR-PROG-05",
  "function": "program.advanceAfter",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-PROG-05-001", "description": "finishing the next workout moves to the following one",
      "input": { "sequence": ["A1", "B1", "A2", "B2"], "lengthType": "fixed",
                 "position": { "nextProgramWorkoutId": "B1", "nextSequenceIndex": 1, "status": "at_workout" },
                 "completed": "B1" },
      "expected": { "nextProgramWorkoutId": "A2", "nextSequenceIndex": 2, "status": "at_workout" } },
    { "id": "BR-PROG-05-002", "description": "finishing a later workout jumps to right after it",
      "input": { "sequence": ["A1", "B1", "A2", "B2"], "lengthType": "fixed",
                 "position": { "nextProgramWorkoutId": "B1", "nextSequenceIndex": 1, "status": "at_workout" },
                 "completed": "A2" },
      "expected": { "nextProgramWorkoutId": "B2", "nextSequenceIndex": 3, "status": "at_workout" } },
    { "id": "BR-PROG-06-001", "description": "fixed program completes after its last workout",
      "input": { "sequence": ["A1", "B1", "A2", "B2"], "lengthType": "fixed",
                 "position": { "nextProgramWorkoutId": "B2", "nextSequenceIndex": 3, "status": "at_workout" },
                 "completed": "B2" },
      "expected": { "nextProgramWorkoutId": null, "nextSequenceIndex": 4, "status": "complete" } },
    { "id": "BR-PROG-06-002", "description": "repeating program wraps to week 1",
      "input": { "sequence": ["A1", "B1", "A2", "B2"], "lengthType": "repeating",
                 "position": { "nextProgramWorkoutId": "B2", "nextSequenceIndex": 3, "status": "at_workout" },
                 "completed": "B2" },
      "expected": { "nextProgramWorkoutId": "A1", "nextSequenceIndex": 0, "status": "at_workout" } }
  ]
}
```

```json
{
  "rule": "BR-PROG-09",
  "function": "program.resolve",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-PROG-09-001", "description": "next workout B1 deleted: the one that followed it is next",
      "input": { "sequence": ["A1", "A2", "B2"], "lengthType": "fixed",
                 "position": { "nextProgramWorkoutId": "B1", "nextSequenceIndex": 1, "status": "at_workout" } },
      "expected": { "nextProgramWorkoutId": "A2", "nextSequenceIndex": 1, "status": "at_workout" } },
    { "id": "BR-PROG-09-002", "description": "an earlier workout deleted: same next workout, new index",
      "input": { "sequence": ["B1", "A2", "B2"], "lengthType": "fixed",
                 "position": { "nextProgramWorkoutId": "A2", "nextSequenceIndex": 2, "status": "at_workout" } },
      "expected": { "nextProgramWorkoutId": "A2", "nextSequenceIndex": 1, "status": "at_workout" } },
    { "id": "BR-PROG-09-003", "description": "the deleted next workout was the last one of a fixed program",
      "input": { "sequence": ["A1", "B1", "A2"], "lengthType": "fixed",
                 "position": { "nextProgramWorkoutId": "B2", "nextSequenceIndex": 3, "status": "at_workout" } },
      "expected": { "nextProgramWorkoutId": null, "nextSequenceIndex": 3, "status": "complete" } }
  ]
}
```

**e1RM and volume (BR-PR-05, 06, 07)**

```json
{
  "rule": "BR-PR-05",
  "function": "records.e1rmGrams",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-PR-05-001", "input": { "weightKg": 100, "reps": 5 },   "expected": { "e1rmKg": 116.667 } },
    { "id": "BR-PR-05-002", "input": { "weightKg": 102.5, "reps": 8 }, "expected": { "e1rmKg": 129.833 } },
    { "id": "BR-PR-05-003", "description": "1 rep uses the weight itself",
      "input": { "weightKg": 140, "reps": 1 }, "expected": { "e1rmKg": 140 } },
    { "id": "BR-PR-05-004", "description": "more than 10 reps gives no e1RM",
      "input": { "weightKg": 60, "reps": 11 }, "expected": { "e1rmKg": null } }
  ]
}
```

```json
{
  "rule": "BR-PR-07",
  "function": "records.countedSetAndVolume",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-PR-07-001", "description": "unilateral: volume uses left + right, records use the lower side",
      "input": { "traits": { "trackingType": "weight_reps", "unilateral": true },
                 "sets": [ { "setType": "working", "done": true, "weightKg": 20, "repsLeft": 10, "repsRight": 8 } ] },
      "expected": { "counted": [ { "weightKg": 20, "repsForRecords": 8, "repsForVolume": 18 } ],
                    "sessionVolumeKg": 360, "bestE1rmKg": 25.333 } },
    { "id": "BR-PR-02-001", "description": "bodyweight with no added weight and warm-ups never count",
      "input": { "traits": { "trackingType": "bodyweight_reps", "unilateral": false },
                 "sets": [ { "setType": "working", "done": true, "weightKg": null, "reps": 12 },
                           { "setType": "working", "done": true, "weightKg": -10, "reps": 8 },
                           { "setType": "warm_up", "done": true, "weightKg": 10, "reps": 5 },
                           { "setType": "drop", "done": true, "weightKg": 5, "reps": 10 } ] },
      "expected": { "counted": [ { "weightKg": 5, "repsForRecords": 10, "repsForVolume": 10 } ],
                    "sessionVolumeKg": 50, "bestE1rmKg": 6.667 } }
  ]
}
```

**PR badges during a workout (BR-PR-09)**: history has one finished workout with a working set of 100 kg × 5 and a
warm-up of 120 kg × 1 (which never counts).

```json
{
  "rule": "BR-PR-09",
  "function": "records.setBadges",
  "implementations": ["ts"],
  "cases": [
    { "id": "BR-PR-09-001",
      "input": {
        "traits": { "trackingType": "weight_reps", "unilateral": false },
        "history": [ { "workoutId": "w0", "sets": [
          { "setType": "working", "done": true, "weightKg": 100, "reps": 5 },
          { "setType": "warm_up", "done": true, "weightKg": 120, "reps": 1 } ] } ],
        "current": [
          { "setId": "s1", "setType": "working", "doneAt": "2026-12-16T18:00:00Z", "weightKg": 100,   "reps": 5 },
          { "setId": "s2", "setType": "working", "doneAt": "2026-12-16T18:03:00Z", "weightKg": 102.5, "reps": 3 },
          { "setId": "s3", "setType": "working", "doneAt": "2026-12-16T18:06:00Z", "weightKg": 105,   "reps": 5 },
          { "setId": "s4", "setType": "warm_up", "doneAt": "2026-12-16T18:09:00Z", "weightKg": 110,   "reps": 1 } ] },
      "expected": {
        "s1": [],
        "s2": [ { "metric": "max_weight", "valueKg": 102.5 } ],
        "s3": [ { "metric": "max_weight", "valueKg": 105 },
                { "metric": "rep_pr", "reps": 5, "valueKg": 105 },
                { "metric": "e1rm", "valueKg": 122.5 } ],
        "s4": [] } }
  ]
}
```

`s1` ties every baseline value (ties are not PRs). `s2` has no previous 3-rep value and its e1RM (112.75 kg) is below
116.667 kg, so only the max weight beats the baseline. `s3` beats `s2` (an earlier set of the current workout) and the
history.

**Deterministic IDs (BR-SYNC-01)**

```json
{
  "rule": "BR-SYNC-01",
  "function": "ids.deterministic",
  "implementations": ["ts", "java"],
  "cases": [
    { "id": "BR-SYNC-01-001",
      "input": { "kind": "preferences", "userId": "0193b4a2-6c1d-7e2f-8a3b-4c5d6e7f8091" },
      "expected": { "id": "f75bc0a8-9ca9-59a1-a274-c37ebcea1e5f" } },
    { "id": "BR-SYNC-01-002",
      "input": { "kind": "training_state", "userId": "0193b4a2-6c1d-7e2f-8a3b-4c5d6e7f8091" },
      "expected": { "id": "dc8d7fdb-0aa9-5f81-9cb0-f903fbf2cc50" } },
    { "id": "BR-SYNC-01-003",
      "input": { "kind": "exercise_note", "userId": "0193b4a2-6c1d-7e2f-8a3b-4c5d6e7f8091",
                 "exerciseId": "0193b4a2-9f00-7abc-8def-0123456789ab" },
      "expected": { "id": "9682fb1f-1fa3-52fc-b856-6c0b89a31f46" } }
  ]
}
```

**Conflict policy (BR-SYNC-03, 04, server only)**: one case per row of the edit-versus-delete matrix
([sync-architecture §6.3](../04-architecture/sync-architecture.md#63-edit-versus-delete-br-sync-04)) and per policy.

```json
{
  "rule": "BR-SYNC-03",
  "function": "sync.resolve",
  "implementations": ["java"],
  "cases": [
    { "id": "BR-SYNC-03-001", "description": "program edited on two devices",
      "input": { "policy": "server_keeps_with_copy", "current": { "state": "live", "version": 41 },
                 "change": { "operation": "upsert", "baseVersion": 40 } },
      "expected": { "resolution": "keep_server_create_copy", "outcome": "kept_server_created_copy" } },
    { "id": "BR-SYNC-03-002", "description": "workout edited on two devices",
      "input": { "policy": "last_arrival_wins", "current": { "state": "live", "version": 61 },
                 "change": { "operation": "upsert", "baseVersion": 60 } },
      "expected": { "resolution": "apply_replacing_server", "outcome": "applied_replaced_server", "logged": "replaced" } },
    { "id": "BR-SYNC-04-001", "description": "edit arrives for a deleted program",
      "input": { "policy": "server_keeps_with_copy", "current": { "state": "tombstone", "version": 71 },
                 "change": { "operation": "upsert", "baseVersion": 70 } },
      "expected": { "resolution": "restore", "outcome": "restored" } },
    { "id": "BR-SYNC-04-002", "description": "delete arrives for a unit edited elsewhere",
      "input": { "policy": "last_arrival_wins", "current": { "state": "live", "version": 75 },
                 "change": { "operation": "delete", "baseVersion": 74 } },
      "expected": { "resolution": "delete_superseded", "outcome": "delete_superseded" } }
  ]
}
```

### 9.4 Rules for maintaining vectors

- A business-rule change starts with a vector change in the same pull request as both implementations.
- Every BR-PR, BR-PROG-03..10, BR-LOG-06/07, BR-OWN-04 and BR-SYNC-03/04 rule has at least one vector file
  (NFR-13); the TS runner fails if a rule ID listed in `test-vectors/README.md` has no file.
- Case IDs are never reused; a removed case keeps its ID retired in the README.
