# ADR-0011: Business rules in TypeScript and Java, verified by shared test vectors

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Offline-first logging means PR detection (BR-PR), program position (BR-PROG-03..09), value rules (BR-LOG-07),
unilateral handling (BR-LOG-06, BR-PR-07) and unit conversion (BR-OWN-04) run on the device. The server also needs
some of these rules: validation of pushed data, records for the web and trainers (R3, R4), and program position for
web activation. Every rule needs automated tests (NFR-13). How are the two implementations kept consistent?

## Decision drivers

- Rules must run offline on the device and authoritatively on the server
- One definition of expected behaviour
- No drift between languages

## Considered options

1. Implement rules in both languages and run the same language-neutral test vectors against both
2. Run rules only on the server
3. Share one implementation (for example TypeScript on the server through a JavaScript engine, or Kotlin
   Multiplatform)

## Decision outcome

Chosen option: **two implementations, one set of test vectors**. The `test-vectors/` folder holds JSON cases (input
history, action, expected result) for each rule, named after the rule (for example `BR-PR-05/epley-2-to-10-reps.json`).
`@forma/domain` (TypeScript) and the server's domain packages (Java) each have a test runner that executes every
vector. CI runs both.

### Consequences

- Good, because each side uses idiomatic code in its own domain layer.
- Good, because a rule change is one vector change that fails whichever implementation was not updated.
- Good, because the vectors double as executable documentation of the business rules catalog.
- Bad, because rules are written twice; only rules needed on both sides are duplicated.

## Pros and cons of the options

### Server-only rules

- Bad, because PR badges, next workout and validation must work offline (STAT-02, PROG-09, SYNC-01).

### One shared implementation

- Good, because there is a single source.
- Bad, because a JavaScript engine inside the JVM or Kotlin Multiplatform inside React Native adds build and runtime
  complexity far beyond the size of the rules.
