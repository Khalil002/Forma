# Forma: Design system

The design system defines the tokens, components and rules shared by the Android app (R1) and the web app (R3).
Tokens live in one source (`packages/design-tokens`, see [§11](#11-implementation-of-tokens)) and are generated
into a React Native theme and CSS custom properties, so both clients stay identical.

Contents: [1 Principles](#1-principles-for-the-system) · [2 Colour](#2-colour) ·
[3 Typography](#3-typography) · [4 Spacing, layout, radii, elevation, motion](#4-spacing-layout-radii-elevation-and-motion) ·
[5 Components](#5-components) · [6 States](#6-states) · [7 Iconography and haptics](#7-iconography-and-haptics) ·
[8 Accessibility rules](#8-accessibility-rules) · [9 Localization rules](#9-localization-rules) ·
[10 Web (R3)](#10-web-r3) · [11 Implementation of tokens](#11-implementation-of-tokens)

## 1. Principles for the system

- **Roles, not raw colours.** Components use semantic tokens (`color.primary`, `color.onSurfaceMuted`); themes
  swap values, never component code.
- **One accent per meaning.** Teal means action and progress. Amber means a personal record and nothing else.
  Red means destructive or error.
- **Never colour alone.** Every state carried by colour also has an icon, text or shape (done = check mark and
  bold values; PR = "PR" text and trophy; sync = icon and label).
- **Numbers are first-class.** Weights, reps and times use tabular numerals and the largest sizes on screen.

## 2. Colour

### 2.1 Palette

The light theme uses white cards on a cool off-white page. The dark theme uses tonal surfaces (lighter surface =
higher elevation) on a near-black blue-grey page; no pure black, which smears on OLED screens when scrolling.

| Token | Light | Dark | Use |
|---|---|---|---|
| `color.bg` | `#F6F7F9` | `#0E1116` | Page background |
| `color.surface` | `#FFFFFF` | `#161A21` | Cards, sheets, app bar, tab bar |
| `color.surfaceVariant` | `#EDF0F3` | `#222832` | Note blocks, stat tiles, chips, set badges, table headers |
| `color.onSurface` | `#151A21` | `#E8ECF1` | Primary text and icons |
| `color.onSurfaceMuted` | `#525C69` | `#A4AEBB` | Secondary text, Previous column, captions |
| `color.outline` | `#7B8593` | `#7A8494` | Input, checkbox and outlined-button borders (3:1 non-text) |
| `color.divider` | `#DCE1E7` | `#2D343F` | Hairlines and card borders (decorative) |
| `color.primary` | `#0A6E63` | `#5FD4C2` | Filled buttons, links, active states, progress, focus ring |
| `color.onPrimary` | `#FFFFFF` | `#00332C` | Text and icons on primary |
| `color.primaryContainer` | `#CDEEE8` | `#11483F` | Tonal buttons, active tab pill, summary hero |
| `color.onPrimaryContainer` | `#00382F` | `#C2F2E9` | Text and icons on primary container |
| `color.setDone` | `#E3F4EF` | `#143A34` | Background of a done set row |
| `color.record` | `#FFE2A8` | `#4A3200` | PR badge and record tiles |
| `color.onRecord` | `#5C3700` | `#FFD88A` | Text and trophy icon on record colour |
| `color.recordStrong` | `#9A5B00` | `#F2B544` | Record icon on plain surfaces |
| `color.error` | `#B42318` | `#FFB4A9` | Error text, destructive text buttons |
| `color.onError` | `#FFFFFF` | `#5F0F08` | Text on filled destructive buttons |
| `color.errorContainer` | `#FDE3E0` | `#5A1A14` | Error banners, invalid field fill |
| `color.onErrorContainer` | `#7A1610` | `#FFDAD5` | Text on error container |
| `color.warning` | `#8A5300` | `#F0B65A` | Pending sync, warm-up set label |
| `color.success` | `#1D7A3A` | `#7BD99A` | Synced icon |
| `color.scrim` | `#000000` at 45 % | `#000000` at 60 % | Behind sheets and dialogs |

### 2.2 Verified contrast

Ratios are computed with the WCAG 2.2 relative-luminance formula for every foreground/background pair the
components use. Text needs 4.5:1 (SC 1.4.3); icons, borders and focus indicators need 3:1 (SC 1.4.11). Disabled
controls are exempt but still use `onSurfaceMuted` at 38 % opacity so they stay visible.

#### Light theme

| Foreground | Background | Use | Ratio | Needs | Result |
|---|---|---|---|---|---|
| `text` #151A21 | `surface` #FFFFFF | Body text on cards | 17.48:1 | 4.5:1 | Pass |
| `text` #151A21 | `bg` #F6F7F9 | Body text on page | 16.30:1 | 4.5:1 | Pass |
| `text` #151A21 | `surfVar` #EDF0F3 | Text on inputs, tiles | 15.28:1 | 4.5:1 | Pass |
| `muted` #525C69 | `surface` #FFFFFF | Secondary text on cards | 6.79:1 | 4.5:1 | Pass |
| `muted` #525C69 | `bg` #F6F7F9 | Secondary text on page | 6.33:1 | 4.5:1 | Pass |
| `muted` #525C69 | `surfVar` #EDF0F3 | Secondary text on tiles | 5.93:1 | 4.5:1 | Pass |
| `primary` #0A6E63 | `surface` #FFFFFF | Text buttons, links, "Add set" | 6.13:1 | 4.5:1 | Pass |
| `primary` #0A6E63 | `surfVar` #EDF0F3 | Links on tiles | 5.36:1 | 4.5:1 | Pass |
| `onPrimary` #FFFFFF | `primary` #0A6E63 | Label on filled button | 6.13:1 | 4.5:1 | Pass |
| `onPcont` #00382F | `pcont` #CDEEE8 | Label on tonal button, active tab | 10.57:1 | 4.5:1 | Pass |
| `text` #151A21 | `done` #E3F4EF | Values in a done set row | 15.36:1 | 4.5:1 | Pass |
| `muted` #525C69 | `done` #E3F4EF | Previous column in a done row | 5.96:1 | 4.5:1 | Pass |
| `onPr` #5C3700 | `pr` #FFE2A8 | PR badge label | 8.34:1 | 4.5:1 | Pass |
| `error` #B42318 | `surface` #FFFFFF | Error text | 6.57:1 | 4.5:1 | Pass |
| `warn` #8A5300 | `surface` #FFFFFF | Pending-sync text, warm-up label | 6.33:1 | 4.5:1 | Pass |
| `warn` #8A5300 | `surfVar` #EDF0F3 | Warm-up set label on badge | 5.53:1 | 4.5:1 | Pass |
| `success` #1D7A3A | `surface` #FFFFFF | Synced icon | 5.39:1 | 3.0:1 | Pass |
| `success` #1D7A3A | `surfVar` #EDF0F3 | Synced icon on chip | 4.71:1 | 3.0:1 | Pass |
| `outline` #7B8593 | `surface` #FFFFFF | Input and checkbox borders | 3.74:1 | 3.0:1 | Pass |
| `outline` #7B8593 | `bg` #F6F7F9 | Outlined button border | 3.49:1 | 3.0:1 | Pass |
| `primary` #0A6E63 | `bg` #F6F7F9 | Focus ring, progress bar | 5.72:1 | 3.0:1 | Pass |
| `primary` #0A6E63 | `done` #E3F4EF | Done checkbox fill vs done row | 5.39:1 | 3.0:1 | Pass |

#### Dark theme

| Foreground | Background | Use | Ratio | Needs | Result |
|---|---|---|---|---|---|
| `text` #E8ECF1 | `surface` #161A21 | Body text on cards | 14.70:1 | 4.5:1 | Pass |
| `text` #E8ECF1 | `bg` #0E1116 | Body text on page | 15.94:1 | 4.5:1 | Pass |
| `text` #E8ECF1 | `surfVar` #222832 | Text on inputs, tiles | 12.49:1 | 4.5:1 | Pass |
| `muted` #A4AEBB | `surface` #161A21 | Secondary text on cards | 7.77:1 | 4.5:1 | Pass |
| `muted` #A4AEBB | `bg` #0E1116 | Secondary text on page | 8.42:1 | 4.5:1 | Pass |
| `muted` #A4AEBB | `surfVar` #222832 | Secondary text on tiles | 6.60:1 | 4.5:1 | Pass |
| `primary` #5FD4C2 | `surface` #161A21 | Text buttons, links, "Add set" | 9.70:1 | 4.5:1 | Pass |
| `primary` #5FD4C2 | `surfVar` #222832 | Links on tiles | 8.24:1 | 4.5:1 | Pass |
| `onPrimary` #00332C | `primary` #5FD4C2 | Label on filled button | 7.74:1 | 4.5:1 | Pass |
| `onPcont` #C2F2E9 | `pcont` #11483F | Label on tonal button, active tab | 8.49:1 | 4.5:1 | Pass |
| `text` #E8ECF1 | `done` #143A34 | Values in a done set row | 10.51:1 | 4.5:1 | Pass |
| `muted` #A4AEBB | `done` #143A34 | Previous column in a done row | 5.55:1 | 4.5:1 | Pass |
| `onPr` #FFD88A | `pr` #4A3200 | PR badge label | 8.84:1 | 4.5:1 | Pass |
| `error` #FFB4A9 | `surface` #161A21 | Error text | 10.26:1 | 4.5:1 | Pass |
| `warn` #F0B65A | `surface` #161A21 | Pending-sync text, warm-up label | 9.59:1 | 4.5:1 | Pass |
| `warn` #F0B65A | `surfVar` #222832 | Warm-up set label on badge | 8.14:1 | 4.5:1 | Pass |
| `success` #7BD99A | `surface` #161A21 | Synced icon | 10.16:1 | 3.0:1 | Pass |
| `success` #7BD99A | `surfVar` #222832 | Synced icon on chip | 8.63:1 | 3.0:1 | Pass |
| `outline` #7A8494 | `surface` #161A21 | Input and checkbox borders | 4.61:1 | 3.0:1 | Pass |
| `outline` #7A8494 | `bg` #0E1116 | Outlined button border | 5.00:1 | 3.0:1 | Pass |
| `primary` #5FD4C2 | `bg` #0E1116 | Focus ring, progress bar | 10.52:1 | 3.0:1 | Pass |
| `primary` #5FD4C2 | `done` #143A34 | Done checkbox fill vs done row | 6.94:1 | 3.0:1 | Pass |

Additional pairs: `onError` on `error` is 6.57:1 (light) and 7.93:1 (dark); `onErrorContainer` on
`errorContainer` is 8.84:1 (light) and 10.20:1 (dark). All pairs pass AA; most body-text pairs also pass AAA
(7:1).

Rules:
- Text is never placed on `color.primary` except `onPrimary`, and never on `color.record` except `onRecord`.
- Hairline `divider` colour is decorative only; anything that must be seen to be used (inputs, checkboxes,
  outlined buttons) uses `outline`.
- New colour pairs are added to the contrast check script in `packages/design-tokens` and fail CI below the
  thresholds above.

## 3. Typography

Typeface: **Inter** (SIL Open Font License 1.1), bundled with the app and served with the web app; fallback
Roboto on Android and the system UI font on the web. All numbers use tabular figures (`tnum`) so columns of
weights and the timer do not jump as digits change.

| Token | Size / line height (sp) | Weight | Use |
|---|---|---|---|
| `type.display` | 48 / 56 | 700 | Rest timer countdown |
| `type.headline` | 26 / 32 | 800 | Screen titles on tab roots ("Today"), next workout name |
| `type.title` | 18 / 24 | 700 | App bar titles, exercise card titles |
| `type.titleSmall` | 16 / 22 | 700 | Section headers, list item titles |
| `type.body` | 15 / 22 | 400 | Body text, list rows |
| `type.bodySmall` | 13 / 18 | 500 | Secondary text, metadata |
| `type.label` | 14 / 20 | 600 | Buttons, chips, tabs |
| `type.overline` | 11 / 16 | 700, +0.6 letter spacing, uppercase | Section labels ("NEXT WORKOUT") |
| `type.numeric` | 16 / 22 | 500 (700 when done) | Set values in the workout |
| `type.numericLarge` | 24 / 28 | 700 | Docked timer, stat tiles |
| `type.caption` | 12 / 16 | 400 | Helper text, attribution |

Rules:
- Sizes are in sp and follow the system font size. Layouts are tested at 100 %, 130 % and 200 % (Android 14+
  non-linear scaling). At large sizes the set row keeps its four columns and grows taller; the "Previous" column
  wraps to two lines before anything is truncated.
- No text smaller than 11 sp; overlines are the only 11 sp text and are never the only label of a control.
- Line length on the web is capped at about 72 characters for body text.

## 4. Spacing, layout, radii, elevation and motion

**Spacing** uses a 4 dp base: `space.1` 4, `space.2` 8, `space.3` 12, `space.4` 16, `space.5` 24, `space.6` 32,
`space.7` 48.

**Layout (phone):** 16 dp screen margins, 8 dp between cards, 16 dp inside cards (12 dp for the dense workout
card). Design width 360 dp; layouts stretch to 480 dp and centre beyond that (tablets are not optimised in R1).
App bar 56 dp; tab bar 80 dp; docked timer 80 dp; minimum row height 48 dp.

**Radii:** `radius.sm` 8 (inputs, set badges, chips), `radius.md` 12 (tiles, small cards), `radius.lg` 16
(cards), `radius.xl` 24 (bottom sheets, top corners only), `radius.full` (buttons, pills, tab indicator).

**Elevation:**

| Level | Light theme | Dark theme | Used by |
|---|---|---|---|
| 0 | No shadow | `bg` | Page |
| 1 | Shadow 0/1/3 at 10 % + `divider` border | `surface` + `divider` border | Cards, tiles |
| 2 | Shadow 0/2/6 at 12 % | `surfaceVariant` | Docked timer, app bar on scroll, workout-in-progress bar |
| 3 | Shadow 0/8/24 at 16 % | `surfaceVariant` + scrim behind | Bottom sheets, dialogs, keypad |

**Motion:** standard 200 ms ease-out for state changes, 250 ms for sheets, 120 ms for the done check. The PR
badge uses a 300 ms scale-in. When the system "Remove animations" setting is on, all motion becomes an instant
change or a 100 ms fade; no information is conveyed by motion alone.

## 5. Components

Each component lists its anatomy, sizes, states and accessibility label. Touch targets are 48 × 48 dp minimum
even when the visible shape is smaller.

### 5.1 Buttons

| Variant | Look | Use | Height |
|---|---|---|---|
| Filled | `primary` fill, `onPrimary` label | One main action per screen: Start workout, Finish, Done, Save | 48 (44 inside cards) |
| Tonal | `primaryContainer` fill | Secondary actions with weight: Duplicate, Activate program, timer ±15 | 40–56 |
| Outlined | `outline` border, `primary` label | Alternatives: Start empty workout, Add note, Sync now | 48 |
| Text | `primary` label | Low emphasis: Skip, Add set, See all | 40, 48 target |
| Destructive | `error` label (text) or `error` fill with `onError` (dialog confirm) | Discard, Delete, Sign out anyway | 48 |
| Icon button | 24 dp icon in a 48 dp target | App bar actions, menus | 48 |
| FAB (extended) | `primary` fill, icon + label, `radius.lg` | New program | 56 |

Labels are verbs ("Discard workout", "Skip workout"), never "OK" or "Yes". A loading button keeps its width and
shows a spinner in place of the label.

### 5.2 Set row

The core logging component, 48 dp tall, inside an exercise card.

| Column | Width (360 dp) | Content |
|---|---|---|
| Set badge | 28 dp shape, 48 dp target | W (warm-up, `warning` text), 1, 2, 3 (working), D (drop). Opens set options (SCR-42) |
| Previous | flexible, ≥ 72 dp | "80 × 8", "12 · 10/9" (unilateral), "0:45" (duration), "–" when none. Tap copies into empty fields |
| Weight | 62 dp (48 dp unilateral) | Weight in the user's unit; shows "BW" + value for bodyweight exercises (negative = assisted) |
| Reps | 62 dp, or L and R at 46 dp each | Reps; for unilateral, left and right |
| Done | 40 dp box, 48 dp target | Check box; filled `primary` with check when done |

Columns change with the tracking type: weight + reps (Weight, Reps), bodyweight + reps (Added weight, Reps),
duration (Time), distance + duration (Distance, Time).

| State | Look | Behaviour |
|---|---|---|
| Not done, pre-filled | Inputs with `outline` border, values in `onSurface` | Tap Done to complete in one tap |
| Not done, empty | Inputs with muted placeholder ("kg", "reps") | Done is enabled; tapping it with missing values shows the error state |
| Editing | Focused input with 2 dp `primary` border; keypad open | "Next" moves Weight → Reps → Done |
| Auto-filled side | Value in italics, `onSurfaceMuted` | Becomes normal once edited or done (BR-LOG-06) |
| Done | `setDone` row background, bold values, no input borders, filled check | Tap the check again to undo |
| Done + PR | As done, plus PR badge under Previous | Tap badge for the record list |
| Error | Field fill `errorContainer`, border `error`, caption "Enter reps" | Set stays not done; error haptic |
| Has RPE / failure | Small tag after reps: "@9", "F" | Set in SCR-42 |

TalkBack: the row is read as one group: "Set 1, working, previous 80 kilograms for 8, 82.5 kilograms, 8 reps,
not done. Double-tap to mark done." Each input and the check box are also reachable individually.

```mermaid
stateDiagram-v2
    [*] --> NotDone
    NotDone --> Editing: tap a value
    Editing --> NotDone: keypad closed
    NotDone --> Error: tap Done with missing or invalid value
    Error --> Editing: tap highlighted field
    NotDone --> Done: tap Done with valid values
    Editing --> Done: tap Done
    Done --> DonePR: set beats a record
    Done --> NotDone: tap check again
    DonePR --> NotDone: tap check again
    Done --> Editing: edit a done value
    DonePR --> Editing: edit a done value, PR recalculated
```

### 5.3 Exercise card

Anatomy: title (exercise name, tap opens exercise detail), L / R badge for unilateral, scheme line ("Target 4 ×
6–8 · Rest 2:00"), menu; notes block (personal note, then program note; hidden when both are empty); set table
header; set rows; "Add set" text button. The card for the exercise with the next not-done set gets a 2 dp
`primary` left edge so the lifter can find their place after scrolling. Long-press on the title enters reorder
mode (drag handles appear on every card).

### 5.4 Number keypad and stepper

A Forma keypad replaces the system keyboard for numeric fields:

- 4 × 4 grid of 56 dp keys: digits, the locale decimal separator ("." in English, "," in Spanish), backspace,
  and for weights on bodyweight exercises a "±" key (assisted).
- A stepper row above the keys: −/+ by 2.5 kg or 5 lb for weight, 1 for reps, 15 s for time; long-press
  repeats.
- "Next" moves to the next field in the row, then to the Done box; "Done" on the keypad closes it.
- Values outside BR-LOG-07 ranges cannot be typed past the limit; steps snap to 0.25 kg or 0.5 lb on blur.
- The keypad is a level-3 sheet; the list scrolls so the edited row sits just above it.

Text fields (names, notes, search) use the system keyboard.

### 5.5 Chips

Filter chips (outlined, become filled `surfaceVariant` with a × when active; dropdown chips show a chevron and
open a multi-select sheet), choice chips (rest presets; selected uses `primaryContainer`), and assist badges
(Custom, L / R, Conflict copy; 20 dp tall, not interactive).

### 5.6 Bottom sheet

Top corners `radius.xl`, drag handle 32 × 4 dp, title in `type.title`, content padded 16 dp, primary action at
the bottom. Sheets never exceed 90 % of the screen; longer content becomes a full-screen modal. Back and swipe
down close the sheet; sheets that edit data save as they go.

### 5.7 Rest timer

- **Docked bar** (80 dp, level 2) at the bottom of the workout: timer icon, remaining time (`type.numericLarge`),
  progress line along the top edge in `primary`, −15, +15, Skip. Tap the time to expand.
- **Sheet** (SCR-41): 192 dp ring (12 dp stroke, `primary` on `surfaceVariant`), `type.display` digits, "of
  2:00", controls 56 dp tall, presets.
- **Notification**: ongoing, shows remaining time with Pause/Resume and Skip actions; high-priority alert at
  zero with sound and vibration according to device settings.
- At zero the bar flashes once (or stays solid with reduced motion), reads "Rest over", and disappears after
  5 s.
- TalkBack announces the remaining time every 30 s while the sheet is open and at 10 s left; announcements are
  polite, not interrupting.

### 5.8 PR badge

A pill 20 dp tall with a trophy icon and "PR" in `onRecord` on `record`. In the summary and records lists the
badge becomes a 32 dp circle with the trophy, followed by the record type ("8-rep record", "Estimated 1RM",
"Max weight", "Best session volume"). Tapping the badge on a set lists all records the set broke. The badge is
the only use of amber in the app.

### 5.9 Sync indicator

A 32 dp pill in the Today app bar with an icon and a short label; the Profile sync card repeats it with detail
and "Sync now". States and copy are defined in [user flows F9](user-flows.md#f9-sync-status-and-conflict-copy).
Colours: synced uses `success` icon; pending and offline use `warning` icon; failed and sign-in-needed use
`error` icon with a tappable label. The indicator never animates except a spinner while syncing.

### 5.10 Empty states

Every list has an empty state with a simple line icon, one sentence and one action:

| Where | Copy | Action |
|---|---|---|
| Today, no active program | "Plan your training to see your next workout here." | Create program · Start empty workout |
| Programs | "No programs yet. Build one week and repeat it, or plan several weeks." | New program |
| History | "Your finished workouts will appear here." | Start empty workout |
| Exercise search, no results | "No exercise called 'landmine'." | Create 'landmine' as a custom exercise |
| Records tab, no records | "Records appear after you complete working sets with weight." or "Records aren't tracked for duration exercises." | – |
| Empty workout | "Add your first exercise." | Add exercise |

### 5.11 Dialogs, snackbars and banners

- **Dialog:** title as a question ("Discard workout?"), one or two sentences saying what happens, verb buttons;
  destructive confirm in `error`. Maximum two buttons plus Cancel. Focus starts on the safe option.
- **Snackbar:** bottom, above the docked timer and tab bar, 4 s (10 s when it has an action), one action.
- **Banner:** top of the content, `surfaceVariant` (info) or `errorContainer` (problem), icon + text + up to two
  text buttons; stays until resolved.

### 5.12 Other components

App bar (56 dp, title, up to two icon actions and one button), tab bar (80 dp, five destinations, active pill in
`primaryContainer`, labels always shown), workout-in-progress bar (56 dp, level 2, above the tab bar, name +
elapsed + rest remaining), list row (48–72 dp, leading icon or thumbnail, trailing value and chevron), text
field (outlined, 56 dp, floating label, helper or error text below), segmented control (40 dp, used for units),
switch (52 × 32 dp), stat tile (`surfaceVariant`, label + `type.numericLarge` value), program card, history
card, skipped entry (dashed `outline` border, muted text).

## 6. States

| State | Visual rule |
|---|---|
| Pressed | Ripple / overlay of `onSurface` at 10 % (12 % dark) |
| Focused (keyboard, switch access) | 2 dp `primary` focus ring with 2 dp offset (≥ 3:1 against any background) |
| Selected | `primaryContainer` fill, `onPrimaryContainer` content, plus a check or bold label |
| Disabled | Content at 38 % opacity, no ripple; explained by helper text when the reason isn't obvious (e.g. "Tracking type can't change after use", BR-EX-01) |
| Error | `error` border and text, `errorContainer` fill for fields; message says how to fix |
| Loading | Skeleton blocks in `surfaceVariant` for lists; spinner only for actions under 1 s expected |
| Offline | Online-only actions show the reason inline instead of failing after tap |
| Saved | Autosaved screens say "All changes saved" in the app bar subtitle; no toast per change |

## 7. Iconography and haptics

Icons come from **Material Design Icons** (Apache 2.0): on Android through `@expo/vector-icons`, which ships
with Expo and needs no extra native code, and on the web through `@mdi/js`. They render at 24 dp in
`onSurface` or `onSurfaceMuted` colour. Every icon has a text label or an accessibility label.

| Meaning | Icon |
|---|---|
| Today / Programs / History / Exercises / Profile | `calendar-today` / `format-list-checks` / `history` / `dumbbell` / `account` |
| Done, synced | `check`, `cloud-check-outline` |
| Pending, offline, failed, sign in | `cloud-upload-outline`, `cloud-off-outline`, `alert-outline`, `key-outline` |
| Rest timer, pause, skip | `timer-outline`, `pause`, `skip-next` |
| Record | `trophy-outline` |
| Note, edit, duplicate, delete | `note-outline`, `pencil`, `content-copy`, `trash-can-outline` |
| Reorder handle, menu | `drag-vertical`, `dots-vertical` |
| Replace exercise | `swap-horizontal` |
| Language, units, theme, alerts, sign out | `translate`, `ruler`, `weather-night`, `bell-outline`, `logout` |

Exercise illustrations come only from licensed sources (EXER-03) and show a neutral placeholder when not cached.

**Haptics** (follow the system haptics setting): light tick when a set is marked done; a double tick for a PR;
error buzz when Done is rejected; timer-end vibration pattern defined by the notification channel.

## 8. Accessibility rules

Target: WCAG 2.2 AA and Android accessibility guidance (UI-01, NFR-15).

1. **Targets:** every interactive element has a 48 × 48 dp target; adjacent targets do not overlap; the done box
   and the set badge are at least 8 dp apart from the inputs.
2. **Contrast:** use only the verified pairs in §2.2.
3. **Text scaling:** all text in sp; layouts work at 200 %; nothing is clipped or truncated without an
   alternative (full name in the detail screen and in the accessibility label).
4. **TalkBack labels:** every icon button has a label ("Rest timer", "More options for Bench press"); numeric
   fields include unit and set ("Weight for set 2, kilograms"); state changes are announced ("Set 2 done.
   Personal record."; "Rest started, 2 minutes").
5. **Grouping and order:** each set row is a logical group; reading order follows the visual order; the docked
   timer is a live region with polite updates.
6. **Custom actions:** drag-to-reorder and swipe actions have TalkBack custom actions ("Move up", "Move down",
   "Delete set") because gestures are not accessible on their own.
7. **No time limits** except the rest timer, which never takes an action by itself when it ends.
8. **Motion:** honour "Remove animations"; no flashing above 3 times per second.
9. **Colour independence:** see §1; verified with a greyscale screenshot review of each screen.
10. **Testing:** Android Accessibility Scanner on every R1 screen, TalkBack walk-through of flows F1, F3 and F5
    before release, automated checks for labels in component tests.

## 9. Localization rules

English and Spanish are complete in R1 (UI-03, NFR-08). All strings come from translation files with ICU
MessageFormat for plurals and variables.

| Topic | Rule | Example (EN / ES) |
|---|---|---|
| Text expansion | Design for +35 % length in Spanish; labels wrap to 2 lines in cards, buttons never truncate, tab labels have a short form | "Start empty workout" / "Iniciar entrenamiento vacío" |
| Plurals | ICU plural categories, never "set(s)" | "1 set / 3 sets" · "1 serie / 3 series" |
| No concatenation | Whole sentences with placeholders | "Next: {workout}" / "Siguiente: {workout}" |
| Decimal separator | From locale; keypad shows the matching key | 82.5 kg / 82,5 kg |
| Grouping | From locale (CLDR); Spanish does not group 4-digit numbers | 8,420 kg / 8420 kg; 12,500 kg / 12.500 kg |
| Weight display | Stored in kg; shown in kg to 0.25 or lb to 0.5, trailing zeros removed; no rounding drift when switching (AC-ACC-05-1) | 100 kg ⇄ 220.5 lb |
| Length, distance | cm or in for body measures; km or mi for distance follows the length unit (in → mi) | 5 km / 3.1 mi |
| Dates | Locale medium format, local to where the workout happened (BR-LOG-11) | Mon 14 Dec / lun 14 dic |
| Times | 12 h or 24 h from the device setting | 6:00 PM / 18:00 |
| Durations | Compact, locale-aware | 1 h 05 min · 1 h 05 min; rest 1:30 |
| Default names | Localized at creation (BR-LOG-10) | "Workout 16 Dec 2026" / "Entrenamiento 16 dic 2026" |
| Exercise names | Built-in names come from the library's translations; missing translations fall back to English, never mixed within one name | Bench press / Press de banca |
| Language switch | Immediate, no restart (AC-ACC-05-2) | – |

Spanish copy uses the informal "tú" form, matching the friendly, direct tone of the English copy.

## 10. Web (R3)

- **Breakpoints:** compact < 600 px (bottom bar, single column, phone components), medium 600–1023 px (navigation
  rail, single column with wider cards), expanded ≥ 1024 px (sidebar 232 px, list + detail panes, max content
  width 1200 px).
- **Same tokens and components** rendered with CSS custom properties; tables replace stacked set rows on wide
  screens and show RPE and record columns inline.
- **Pointer and keyboard:** hover states (`onSurface` overlay at 6 %), visible focus ring on every focusable
  element, full keyboard operation of the program editor (reorder with buttons, not only drag), skip-to-content
  link.
- **Online only:** no sync chip; failed requests show inline retry; the program editor saves each change and
  shows "Saving…" / "All changes saved".
- **Public pages** (public programs, R3) are readable without an account and meet the same contrast and
  heading-structure rules.

## 11. Implementation of tokens

Tokens are defined once in `packages/design-tokens/tokens.json` and built into
`packages/design-tokens/dist/theme.ts` (React Native) and `dist/tokens.css` (web). A short extract:

```json
{
  "color": {
    "light": { "primary": "#0A6E63", "onPrimary": "#FFFFFF", "surface": "#FFFFFF", "record": "#FFE2A8" },
    "dark":  { "primary": "#5FD4C2", "onPrimary": "#00332C", "surface": "#161A21", "record": "#4A3200" }
  },
  "space": { "1": 4, "2": 8, "3": 12, "4": 16, "5": 24, "6": 32, "7": 48 },
  "radius": { "sm": 8, "md": 12, "lg": 16, "xl": 24, "full": 999 },
  "type": { "body": { "size": 15, "lineHeight": 22, "weight": 400 } }
}
```

The build step also runs the contrast check from §2.2 and fails when any listed pair drops below its threshold.
