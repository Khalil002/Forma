# Forma: Wireframes

Low-fidelity wireframes for the key R1 Android screens and one R3 web view. They fix layout, content and
behaviour. Colour, type and final styling come from the [design system](design-system.md) and are shown in the
[mockups](mockups.md).

Conventions:
- Phone frames are 360 × 800 dp (a common Android width), greyscale, with real labels and example data.
- Black numbered circles are annotation markers; the numbers match the notes under each screen.
- Example data follows one story: the lifter runs "PPL 6-day", finished Push A on Mon 14 Dec, and Pull A is next.
- Every SVG is in [wireframes/](wireframes/) and is linked into the [clickable prototype](prototype.md).

| Screen | File |
|---|---|
| [SCR-01 Welcome](#scr-01-welcome) | [welcome.svg](wireframes/welcome.svg) |
| [SCR-02 Create account](#scr-02-create-account) | [register.svg](wireframes/register.svg) |
| [SCR-03 Verify email](#scr-03-verify-email) | [verify-email.svg](wireframes/verify-email.svg) |
| [SCR-10 Today](#scr-10-today) | [home-today.svg](wireframes/home-today.svg) |
| [SCR-20 Programs](#scr-20-programs) | [program-list.svg](wireframes/program-list.svg) |
| [SCR-22 Program guide](#scr-22-program-guide) | [program-guide.svg](wireframes/program-guide.svg) |
| [SCR-23 Program editor](#scr-23-program-editor) | [program-editor.svg](wireframes/program-editor.svg) |
| [SCR-24 Planned exercise](#scr-24-planned-exercise) | [planned-exercise.svg](wireframes/planned-exercise.svg) |
| [SCR-30 Exercises](#scr-30-exercises) | [exercise-library.svg](wireframes/exercise-library.svg) |
| [SCR-31 Exercise detail](#scr-31-exercise-detail) | [exercise-detail.svg](wireframes/exercise-detail.svg) |
| [SCR-40 Active workout](#scr-40-active-workout) | [active-workout.svg](wireframes/active-workout.svg) |
| [SCR-41 Rest timer](#scr-41-rest-timer) | [rest-timer.svg](wireframes/rest-timer.svg) |
| [SCR-43 Workout summary](#scr-43-workout-summary) | [workout-summary.svg](wireframes/workout-summary.svg) |
| [SCR-50 History](#scr-50-history) | [history-list.svg](wireframes/history-list.svg) |
| [SCR-51 Workout detail (edit mode)](#scr-51-workout-detail-edit-mode) | [workout-detail.svg](wireframes/workout-detail.svg) |
| [SCR-60 Profile and settings](#scr-60-profile-and-settings) | [settings.svg](wireframes/settings.svg) |
| [R3 web: history and workout detail](#r3-web-history-and-workout-detail) | [web-history-r3.svg](wireframes/web-history-r3.svg) |

---

### SCR-01 Welcome

<img src="wireframes/welcome.svg" alt="Welcome wireframe" width="300">

1. **Create account** is the primary action, at thumb height. Leads to SCR-02 (UC-01).
2. **Sign in** for existing accounts (UC-02). The app's language already follows the phone (BR-ACC-02), so the
   welcome text is readable before any choice.

Value points state the offline promise up front ("Works with no signal, syncs later"), which sets expectations
for the sync chip seen later.

### SCR-02 Create account

<img src="wireframes/register.svg" alt="Create account wireframe" width="300">

1. Password rules are shown as helper text before the user types (8 to 128 characters, not a common password,
   BR-ACC-01). The trailing icon toggles password visibility. Errors replace the helper text in the error colour.
2. Weight unit, length unit and language are **preselected from the phone** (lb/in for US, LR and MM regions;
   Spanish for Spanish phones) and can be changed here or later (ACC-02, ACC-05).
3. **Create account** stays enabled; tapping it with an unaccepted checkbox or invalid field scrolls to and
   highlights the problem instead of silently doing nothing. When offline, NTC-08 appears and the form is kept
   (AC-ACC-01-4).

### SCR-03 Verify email

<img src="wireframes/verify-email.svg" alt="Verify email wireframe" width="300">

1. **I've verified my email** checks with the server and continues to SCR-06 First sync (UC-01 step 8).
2. **Resend email** shows a countdown because re-sends are limited to one a minute (BR-ACC-07). "Change email
   address" returns to the form with the email field focused.
3. The screen polls while it is in the foreground and continues on its own once the link is opened, so most
   users never need button 1. An expired link opens a web page that offers a new one (UC-01 7a).

### SCR-10 Today

<img src="wireframes/home-today.svg" alt="Today wireframe" width="300">

1. **Sync chip**: "Synced", "2 pending", "Offline · 2 pending", "Retry" or "Sign in" (see
   [F9](user-flows.md#f9-sync-status-and-conflict-copy)). Tapping it opens the sync card in Profile.
2. **Next workout card** (PROG-09, BR-PROG-03): name, position ("Workout 2 of 6"), size, and a preview of the
   first exercises with their planned scheme. The program line above it opens the program.
3. **Start workout** is the dominant button; **Skip** is a text button beside it and always asks first (DLG-01).
   The menu offers "Choose another workout" (SCR-12, LOG-01) and "Open program".
4. **Start empty workout** (LOG-02) is always available, also without an active program.

States: with no active program the card becomes "No active program" with Create program / Choose a program;
with a workout in progress it becomes "Push A in progress · 42:15" with Resume; with a completed fixed program it
shows NTC-07. "Recent" shows the last finished or skipped entries; the cloud icon marks one not yet synced.

### SCR-20 Programs

<img src="wireframes/program-list.svg" alt="Programs wireframe" width="300">

1. The **Active** badge and a progress bar (workouts done or skipped out of the total, fixed programs only) mark
   the active program; repeating programs show "Week 2 · Workout 3" instead.
2. A **conflict copy** (BR-SYNC-03) is an ordinary program with a badge and a one-line explanation. Opening it
   shows a banner with "Open original" and "Delete this copy" (F9).
3. **New program** opens the guide the first time (PROG-08), otherwise SCR-21 Program settings.

The menu on each program: Activate (opens SCR-11), Rename, Show guide, Delete (DLG-09; past workouts keep
their data, BR-PROG-08).

### SCR-22 Program guide

<img src="wireframes/program-guide.svg" alt="Program guide wireframe" width="300">

1. Page 1 explains the structure with a diagram, not paragraphs: a program holds weeks, weeks hold workouts in
   order, and the next workout does not depend on the calendar (BR-PROG-03).
2. Three pages: (1) sequence not calendar, (2) planned sets, set types and targets, (3) default rest time and
   per-exercise overrides (PROG-07). "Skip guide" is always available; the "?" in the program editor reopens it.

### SCR-23 Program editor

<img src="wireframes/program-editor.svg" alt="Program editor wireframe" width="300">

1. **Program settings summary**: length type, weeks, default rest. Tapping it opens SCR-21. The subtitle "All
   changes saved" confirms autosave (UC-10 step 4).
2. **Week tabs** with "+" to add a week; **Duplicate** copies the selected week with all workouts, exercises,
   sets, targets, notes and rest times and inserts it after (PROG-06, AC-PROG-06-1). The week menu has Reorder
   and Delete.
3. Workouts are **expandable cards** with drag handles for reordering (AC-PROG-05-1). The expanded card lists
   planned exercises with their scheme; drag handles reorder them; a badge shows a rest override.
4. **Duplicate workout** inserts a copy right after it (AC-PROG-06-2). The card menu also has Rename and Delete.

"Activate program" at the bottom is shown only when the program is not active.

### SCR-24 Planned exercise

<img src="wireframes/planned-exercise.svg" alt="Planned exercise wireframe" width="300">

1. **Planned sets table**: columns follow the tracking type (weight + reps shows Reps, kg, RPE; duration shows
   Time and RPE; distance + duration shows Distance and Time; AC-PROG-03-2). All targets are optional; reps can be a
   single number or a range.
2. The **set badge** shows the set type: W (warm-up), 1, 2, 3 (working, numbered), D (drop). Tapping it
   changes the type or deletes the set; drag handles reorder.
3. **Rest override** (PROG-07): off means the program default applies; on shows a ±15 s stepper.
4. **Program note**, shown during the workout after the personal note (BR-EX-04).

The swap icon in the app bar replaces the exercise while keeping sets whose targets still fit the tracking type.

### SCR-30 Exercises

<img src="wireframes/exercise-library.svg" alt="Exercise library wireframe" width="300">

1. **Search** matches names as the user types, offline (EXER-01).
2. **Filter chips**: primary muscle and equipment (multi-select sheets), and "Custom only". Active filters show
   as filled chips with a clear (×).
3. Rows show a thumbnail (placeholder when media is not cached, AC-EXER-02-2), name, primary muscle and
   equipment, and a **Custom** badge for the user's own exercises.
4. The **create** card offers a custom exercise prefilled with the search text (AC-EXER-01-3).

**Picker mode** (from the program editor or the workout): rows get checkboxes, the app bar says "Add exercises",
and a bottom button shows "Add (2)". The overflow menu has "Archived exercises" (SCR-33).

### SCR-31 Exercise detail

<img src="wireframes/exercise-detail.svg" alt="Exercise detail wireframe" width="300">

1. **Media** with its source and licence line under it (EXER-02, EXER-03).
2. **My note** is always visible above the tabs because it is what the lifter checks most ("seat 4"); tap to
   edit (UC-08).
3. **Tabs**: About (description, muscles, equipment, tracking type, unilateral) and Records. R2 adds Charts.
4. **Records** (STAT-01): max weight, e1RM and best session volume with dates; rep records for 1 to 12 reps
   ("Show all"). Tapping a record opens the workout where it was set (UC-21). Exercises without records explain
   why (AC-STAT-01-5).

### SCR-40 Active workout

<img src="wireframes/active-workout.svg" alt="Active workout wireframe" width="300">

1. **App bar**: minimise (chevron), workout name and elapsed time, manual rest timer, menu (workout note,
   reorder exercises, discard workout) and **Finish**.
2. **Notes**: the personal note first, then the program note (BR-EX-04, AC-EXER-05-1). Tap to edit the personal
   note. The card header shows the planned scheme ("Target 4 × 6–8") and rest time.
3. **Set badge**: W, 1, 2, 3, D. Tapping it opens set options (SCR-42): set type, to failure, RPE (1 to 10 in
   0.5 steps), delete set. A logged RPE or failure shows as a small tag next to reps ("@9", "F").
4. **Previous** shows the same set position from the last finished workout with this exercise (BR-LOG-09).
   Tapping it copies those values into empty fields. A **PR badge** appears under it when the done set is a
   record (STAT-02).
5. **Done**: a 40 dp box inside a 48 dp target. One tap completes a pre-filled set (UI-05). Done rows get a
   tinted background and bold values. Pre-filled values come from the plan; a rep range fills its lower bound.
6. **Unilateral exercises** show an L / R badge and two rep columns (LOG-05).
7. **Auto-filled side** is shown in italics until the user edits it or completes the set (BR-LOG-06,
   AC-LOG-05-1).
8. **Docked rest timer** with remaining time, progress line, −15 / +15 and Skip; tap to expand (SCR-41).

Each exercise menu (SCR-44): edit my note, replace, move up or down, rest time for this workout, remove.
Values use the Forma keypad, which slides up over the bottom part of the screen and scrolls the edited row
into view.

### SCR-41 Rest timer

<img src="wireframes/rest-timer.svg" alt="Rest timer wireframe" width="300">

1. **Countdown ring** with large digits and the total ("of 2:00"). The same timer runs in an ongoing
   notification with Pause and Skip actions (UC-16, SW-02).
2. **Controls**: −15 s, Pause/Resume, +15 s, and Skip rest (TIMER-03). Paused time does not count down
   (BR-TIMER-02).
3. **Start a new timer** with presets from 0:30 to 5:00 or Custom (TIMER-02); a new timer replaces the running
   one (BR-TIMER-01).

The footer shows what comes next ("Next: Bench press · set 2 · 82.5 kg × 6"), so the lifter can prepare the
weight. When notification permission is missing, NTC-06 appears at the top of the sheet.

### SCR-43 Workout summary

<img src="wireframes/workout-summary.svg" alt="Workout summary wireframe" width="300">

1. **Stats**: duration, total volume, sets done, number of records (LOG-14).
2. **Personal records** hit in this workout, each with the record type and value (AC-LOG-14-1).
3. **Next workout** after the position moved (BR-PROG-03, BR-PROG-05).
4. **Save status**: "Saved on this phone. Syncs when online." or "Synced".

After auto-finish (BR-LOG-12), the same screen opens with the NTC-02 banner at the top explaining the finish time.

### SCR-50 History

<img src="wireframes/history-list.svg" alt="History wireframe" width="300">

1. Each workout shows name, program, date, start time, duration, volume, sets and a **PR count** (LOG-12,
   AC-LOG-12-1). Times show in the time zone where the workout happened (BR-LOG-11).
2. **Skipped entries** use a dashed outline and muted text; their menu deletes them (BR-PROG-04).
3. A **cloud icon** marks workouts not yet synced.

Grouped by month, newest first. R2 adds a List / Calendar toggle here.

### SCR-51 Workout detail (edit mode)

<img src="wireframes/workout-detail.svg" alt="Workout detail in edit mode wireframe" width="300">

1. The banner explains that records are recalculated on save (BR-PR-08).
2. **Name, start time and duration** are editable (UC-20 step 3).
3. Sets use the same row as the workout, without the Previous column; PR badges update after saving.
4. **Delete workout** is at the bottom, outlined, and asks first (DLG-09).

Read-only mode (not shown) has the same layout without input borders and an "Edit" action in the app bar.

### SCR-60 Profile and settings

<img src="wireframes/settings.svg" alt="Profile and settings wireframe" width="300">

1. **Sync card**: state, last sync time and **Sync now** (SYNC-04, AC-SYNC-04-2).
2. **Preferences**: units (SCR-61), language (SCR-62), theme. Changes apply at once (ACC-05, AC-ACC-05-2).
3. **Workout**: auto-finish period (SCR-63, LOG-15) and rest-timer alerts (permission status, sound, vibration).
4. **Account**: About and licences (exercise data attribution), change email (ACC-11), **Sign out**
   (UC-04, DLG-05/06).

R3 adds Export data and Delete account under Account.

### R3 web: history and workout detail

<img src="wireframes/web-history-r3.svg" alt="Web history wireframe for R3" width="720">

1. **Sidebar** navigation on desktop; the same destinations as the app plus Public programs (R3). The footer
   states that the web app works online only.
2. **List and detail side by side**: selecting a workout updates the right pane without leaving the list.
3. **Edit** opens the same edit mode as the app, with inline inputs in the sets table.

Wider tables show columns that the phone keeps in sheets (RPE, record type).
