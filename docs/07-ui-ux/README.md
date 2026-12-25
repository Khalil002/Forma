# Forma: UI/UX design (Phase 7)

This phase turns the R1 requirements into screens, flows and a visual system for the Android app, and sketches
how the same system extends to the web app in R3. Requirement IDs (e.g. `LOG-04`) refer to the
[SRS](../02-specification/srs.md), rule IDs (e.g. `BR-LOG-06`) to the
[business rules](../02-specification/business-rules.md) and `UC-xx` to the
[use cases](../02-specification/use-cases.md).

## Contents

| Document | What it covers |
|---|---|
| [information-architecture.md](information-architecture.md) | Navigation model, screen inventory (`SCR-xx`), dialogs and notices, traceability to use cases and requirements, web (R3) structure, later releases |
| [user-flows.md](user-flows.md) | Mermaid flowcharts for the ten core journeys (onboarding, first program, logging, finishing, skipping, history, custom exercises, sync, settings) |
| [wireframes.md](wireframes.md) | Low-fidelity wireframes of 16 phone screens and one web screen, with numbered annotations ([SVG files](wireframes/)) |
| [design-system.md](design-system.md) | Design tokens (colour with verified contrast, type, spacing, radii, elevation), components, states, icons, accessibility and localization rules |
| [mockups.md](mockups.md) | High-fidelity mockups in the Forma visual style ([SVG files](mockups/)) |
| [prototype.md](prototype.md) | How the clickable prototype is assembled, and the [prototype itself](prototype/index.html) |

## Design principles

Lifters use Forma standing in a gym, often holding a phone in one hand, between heavy sets, with sweaty fingers
and a poor or missing signal. Every screen is judged against these principles, in this order.

1. **Fast logging first.** Completing a pre-filled set is one tap (NFR-16, UI-05). Values come pre-filled from
   the program (BR-LOG-02), the previous performance is one tap away (LOG-07), and the rest timer starts by
   itself (TIMER-01). Nothing on the workout screen asks the lifter to confirm a non-destructive action.
2. **One-handed reach.** Primary actions sit in the bottom half of the screen: the tab bar, the docked rest
   timer, the "Start workout" button, the numeric keypad. Touch targets are at least 48 × 48 dp (UI-01,
   NFR-15). Destructive actions are never placed where a thumb rests.
3. **Glanceable.** From arm's length the lifter must see: which set is next, what weight and reps it asks for,
   how long the rest has left, and whether a set was a record. Large tabular numbers, high contrast, one accent
   colour for progress and one for records.
4. **Offline is normal, and its status is clear.** The app never blocks on the network after the first sign-in
   (SYNC-01, ACC-06). Sync status is visible but calm (synced, pending, failed, offline), and the only screens
   that need a connection (create account, sign in, reset password) say so before the user submits.
5. **Forgiving.** Every change is saved at once (LOG-09, NFR-01). Destructive actions ask first and say what will
   be lost (UI-06). Sync conflicts never silently drop work; a "conflict copy" is shown instead (BR-SYNC-03).
6. **Plain language, two languages.** Short labels that survive Spanish text expansion, numbers and units
   formatted for the user's locale and unit choice (UI-03, UI-04, NFR-08).
7. **Accessible by default.** WCAG 2.2 AA contrast in light and dark themes, TalkBack labels on every control,
   text that scales with the system font size (UI-01, UI-02, NFR-15).

## Visual direction

The visual direction favours a clean, card-based layout typical of modern training apps: a light or dark
neutral background, content grouped in rounded cards, generous spacing, and one strong accent colour. Within
that familiar pattern Forma has its own identity:

- **Name and voice:** Forma, with short, direct, encouraging copy ("Push A finished", "Saved on this phone.
  Syncs when online.").
- **Own palette:** a deep teal primary for actions and progress, and an amber accent reserved for personal
  records, on cool neutral greys. The dark theme is built from tonal surfaces rather than pure black.
- **Own components:** the set row (Previous / Weight / Reps / Done with a set-type badge), the docked rest timer
  bar, the next-workout card with Start and Skip, the record badge, and the sync chip are designed for Forma's
  rules (unilateral sides, warm-up sets, conflict copies) rather than borrowed from another product.
- **Own type and icons:** Inter with tabular numerals and the open-licence Material Design Icons set, shared by Android
  and web.

No assets, layouts, illustrations or copy from other products are used. All imagery in the app is either drawn
for Forma or comes from the licensed exercise-media sources recorded for each exercise (EXER-03).

## Scope

- **R1 (Android):** fully designed: every R1 use case (UC-01 to UC-23) maps to at least one screen or dialog in
  the [screen inventory](information-architecture.md#3-screen-inventory-android-r1).
- **R3 (web):** structure, responsive layout rules and one representative wireframe; detailed web screens are
  designed before R3.
- **R2, R4 to R6:** extension points only (where charts, body tracking, trainer and social features attach).
