# Forma: High-fidelity mockups

Four key screens drawn with the [design-system](design-system.md) tokens: colours from §2, Inter with tabular
numerals (§3), spacing, radii and elevation from §4, and the components from §5. They show the intended final
look; the [wireframes](wireframes.md) remain the reference for content and behaviour of every screen. All files
are in [mockups/](mockups/).

| Mockup | Theme | Shows |
|---|---|---|
| [Active workout](#active-workout-dark-theme) | Dark | Set rows in every state, PR badge, unilateral rows with auto-fill, docked rest timer |
| [Today](#today-light-theme) | Light | Sync chip, program progress, next-workout card, recent and skipped entries, tab bar |
| [Workout summary](#workout-summary-with-records-light-theme) | Light | Stat tiles, record tile, personal records list, save status |
| [Program editor](#program-editor-light-theme) | Light | Program settings, week tabs, duplicate, expanded workout, rest override badge |

## Active workout, dark theme

<img src="mockups/active-workout-dark.svg" alt="Active workout mockup in the dark theme" width="320">

- The warm-up badge "W" uses `color.warning`, so warm-up sets are told apart from working sets without reading
  the column (warm-ups never count for records, BR-PR-01).
- Done rows use `color.setDone` with bold values and a filled `primary` check; open rows keep `outline` borders
  so the next input is obvious.
- The PR badge (`color.record` / `color.onRecord`, 8.84:1) is the only amber element on the screen.
- The auto-filled right side ("10" in italics, muted) shows it was copied from the left (BR-LOG-06).
- The docked timer shows the remaining time in `type.numericLarge` with a teal progress line along its top edge.

## Today, light theme

<img src="mockups/home-today-light.svg" alt="Today mockup in the light theme" width="320">

- The sync chip pairs a `color.success` cloud-check icon with the word "Synced"; other states swap icon, colour
  and label together.
- A thin progress bar under the program name shows position in a fixed program ("7 of 24").
- The next-workout card uses the overline label in `primary`, the workout name in `type.headline`, and a
  filled Start button next to an outlined Skip, so the safe action dominates.
- The skipped entry uses a dashed outline and muted text so it reads as "not a workout" at a glance.

## Workout summary with records, light theme

<img src="mockups/workout-summary-light.svg" alt="Workout summary mockup with personal records" width="320">

- The hero uses `primaryContainer` for a calm "finished" moment; celebration is reserved for records.
- The Records tile and each record row use the amber record colours; each row names the record type and shows
  the previous best for context.
- The save status line states where the data is ("Saved on this phone. Syncs when online.").

## Program editor, light theme

<img src="mockups/program-editor-light.svg" alt="Program editor mockup in the light theme" width="320">

- The selected week is a filled `primary` pill; Duplicate is a tonal button because it is frequent but not the
  main action.
- "All changes saved" with a small cloud-check in the app bar subtitle replaces a Save button.
- The rest override shows as a small timer badge on the exercise row ("1:00"), so differences from the program
  default stand out.
- "Activate program" is the single filled button, pinned to the bottom within thumb reach.
