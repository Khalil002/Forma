# Forma: Information architecture

How the Android app (R1) is organised, which screens exist, and which use cases and requirements each screen
serves. The web structure for R3 and the extension points for later releases are at the end.

## 1. Content model as the user sees it

The user-facing structure mirrors the domain model, with names chosen for the gym rather than the database:

| User sees | Domain object | Where it lives |
|---|---|---|
| Program, Week, Workout in a program | Program, Week, ProgramWorkout | Programs tab |
| Exercise in a program, planned sets | PlannedExercise, PlannedSet | Program editor |
| Workout (in progress or finished), sets | Workout, WorkoutExercise, WorkoutSet | Today tab (start), workout screen, History tab |
| Skipped entry | SkippedEntry | History tab, Today "Recent" |
| Exercise, custom exercise, my note | Exercise, PersonalExerciseNote | Exercises tab |
| Records | Derived from history (BR-PR) | Exercise detail, workout summary, history |
| Units, language, auto-finish, sync | Preferences, sync state | Profile tab |

In the UI a program's sessions are called "workouts" ("Workout 2 of 6") because lifters use that word; the term
"program workout" stays in the documentation only.

## 2. Navigation model

### 2.1 Top level

Five bottom tabs, always visible except on the workout screen and full-screen editors:

| Tab | Purpose | Root screen |
|---|---|---|
| **Today** | What to do now: next workout, start empty workout, recent activity, sync status | SCR-10 |
| **Programs** | Build, edit and activate programs | SCR-20 |
| **History** | Finished and skipped workouts, editing past workouts | SCR-50 |
| **Exercises** | Library, custom exercises, notes, records | SCR-30 |
| **Profile** | Account, sync, units, language, theme, workout settings, sign out | SCR-60 |

Each tab keeps its own back stack. Re-selecting the current tab scrolls to top, then pops to the tab root.

```mermaid
flowchart TD
    Launch(["App launch"]) --> Session{"Signed in on this device?"}
    Session -->|"No"| Welcome["SCR-01 Welcome"]
    Session -->|"Yes"| InProgress{"Workout in progress?"}
    InProgress -->|"Yes"| Workout["SCR-40 Active workout"]
    InProgress -->|"No"| Today["SCR-10 Today"]
    Welcome --> Register["SCR-02 Create account"] --> Verify["SCR-03 Verify email"] --> FirstSync["SCR-06 First sync"] --> Today
    Welcome --> SignIn["SCR-04 Sign in"] --> FirstSync
    SignIn --> Forgot["SCR-05 Forgot password"]
    subgraph Tabs["Bottom tabs"]
        Today
        Programs["SCR-20 Programs"]
        History["SCR-50 History"]
        Exercises["SCR-30 Exercises"]
        Profile["SCR-60 Profile"]
    end
    Today --> Workout
    Programs --> Editor["SCR-23 Program editor"] --> Planned["SCR-24 Planned exercise"]
    Editor --> Picker["SCR-30 Exercise picker mode"]
    History --> Detail["SCR-51 Workout detail"]
    Exercises --> ExDetail["SCR-31 Exercise detail"]
    Exercises --> Custom["SCR-32 Custom exercise form"]
    Workout --> Summary["SCR-43 Workout summary"] --> Today
    Workout --> Picker
```

### 2.2 Navigation patterns

| Pattern | Used for | Rule |
|---|---|---|
| Push screen | Drill-down (program → editor → planned exercise; history → workout) | Back arrow top-left; system back works the same |
| Full-screen modal | Create account, custom exercise form, guide, history edit mode | Close (X) or Cancel top-left; confirm when there are unsaved changes |
| Bottom sheet | Short choices and controls: rest timer, set options, activate program, unit and language pickers, exercise actions | Drag handle, swipe down or tap outside to close; never holds the only copy of user input |
| Dialog | Confirmation of destructive or blocking actions (DLG-xx) | Verb buttons ("Discard workout", not "OK"); destructive button in error colour |
| Snackbar | Results and undo-able events (NTC-xx) | 4–10 s, one action at most; never the only place an important event is recorded |
| Banner | Persistent conditions (offline with pending changes, session expired, conflict copy) | Stays until resolved or dismissed |

### 2.3 The workout context

- The active workout (SCR-40) opens full screen with the tab bar hidden, to give set rows the full height.
- A chevron (top-left) minimises it. While minimised, a **workout-in-progress bar** sits above the tab bar on
  every tab ("Push A · 42:15 · Rest 1:24"), and tapping it reopens the workout.
- Opening the app with a workout in progress goes straight to the workout (UC-23), unless it was auto-finished,
  in which case the summary opens with a notice (BR-LOG-12).
- Starting a workout while one is in progress shows DLG-04 (BR-LOG-01).
- The exercise picker (SCR-30 in picker mode) opens from the workout as a full-screen modal, so the workout is
  never lost from the back stack.

## 3. Screen inventory (Android, R1)

IDs group by area: 0x onboarding, 1x Today, 2x Programs, 3x Exercises, 4x workout, 5x History, 6x Profile.
"Wf" links to the wireframe where one exists.

### 3.1 Screens

| ID | Screen | Type | Use cases | Requirements | Wf |
|---|---|---|---|---|---|
| SCR-01 | Welcome | Screen | UC-01, UC-02 | ACC-01, ACC-03 | [welcome](wireframes.md#scr-01-welcome) |
| SCR-02 | Create account | Full-screen form | UC-01 | ACC-01, ACC-02 · BR-ACC-01, 02 | [register](wireframes.md#scr-02-create-account) |
| SCR-03 | Verify email | Screen | UC-01, UC-02 (2c) | ACC-01 · BR-ACC-07 | [verify-email](wireframes.md#scr-03-verify-email) |
| SCR-04 | Sign in | Full-screen form | UC-02 | ACC-03 · BR-ACC-04 | – |
| SCR-05 | Forgot password | Full-screen form | UC-03 | ACC-04 · BR-ACC-05 | – |
| SCR-06 | First sync (downloading your data) | Screen | UC-01 (8), UC-02 (3, 3a) | ACC-03, SYNC-02 | – |
| SCR-10 | Today | Tab root | UC-11, UC-12, UC-13, UC-19, UC-22 | PROG-09, PROG-10, LOG-01, LOG-02, SYNC-04 | [home-today](wireframes.md#scr-10-today) |
| SCR-11 | Activate program | Bottom sheet | UC-11 | PROG-09 · BR-PROG-02, 10 | – |
| SCR-12 | Choose a workout from the active program | Bottom sheet | UC-12 | LOG-01 · BR-PROG-05 | – |
| SCR-20 | Programs | Tab root | UC-09, UC-10 (1c), UC-11, UC-22 (2a) | PROG-01, PROG-05, PROG-09, SYNC-03 | [program-list](wireframes.md#scr-20-programs) |
| SCR-21 | Program settings (name, description, length, default rest) | Bottom sheet | UC-09 | PROG-02, PROG-07 | – |
| SCR-22 | Program guide | Full-screen modal, 3 pages | UC-09 | PROG-08 | [program-guide](wireframes.md#scr-22-program-guide) |
| SCR-23 | Program editor | Screen | UC-09, UC-10 | PROG-01, 05, 06 · BR-PROG-08, 09 | [program-editor](wireframes.md#scr-23-program-editor) |
| SCR-24 | Planned exercise | Screen | UC-10 | PROG-03, 04, 07 · BR-PROG-07 | [planned-exercise](wireframes.md#scr-24-planned-exercise) |
| SCR-30 | Exercises (browse and picker modes) | Tab root / modal | UC-06, UC-10 (2), UC-15 | EXER-01, EXER-02 | [exercise-library](wireframes.md#scr-30-exercises) |
| SCR-31 | Exercise detail (About, Records, my note) | Screen | UC-06, UC-08, UC-21 | EXER-02, EXER-05, STAT-01 | [exercise-detail](wireframes.md#scr-31-exercise-detail) |
| SCR-32 | Custom exercise form | Full-screen form | UC-07 | EXER-04 · BR-EX-01, 05 | – |
| SCR-33 | Archived exercises | Screen | UC-07 | EXER-04 · BR-EX-02 | – |
| SCR-40 | Active workout | Full-screen | UC-12 to UC-16, UC-23 | LOG-03 to LOG-09, STAT-02 | [active-workout](wireframes.md#scr-40-active-workout) |
| SCR-41 | Rest timer | Docked bar + bottom sheet | UC-16 | TIMER-01 to 04 · BR-TIMER-01, 02 | [rest-timer](wireframes.md#scr-41-rest-timer) |
| SCR-42 | Set options (type, to failure, RPE, delete) | Bottom sheet | UC-14, UC-15 | LOG-04, LOG-06 · BR-LOG-07 | – |
| SCR-43 | Workout summary | Full-screen | UC-17, UC-23 (1a) | LOG-11, LOG-14 · BR-LOG-12 | [workout-summary](wireframes.md#scr-43-workout-summary) |
| SCR-44 | Exercise actions (note, replace, reorder, remove, rest) | Bottom sheet | UC-15, UC-08 | LOG-06, LOG-08 | – |
| SCR-45 | Workout note | Bottom sheet | UC-15 | LOG-08 | – |
| SCR-50 | History | Tab root | UC-20, UC-19 (alt) | LOG-12 | [history-list](wireframes.md#scr-50-history) |
| SCR-51 | Workout detail and edit mode | Screen | UC-20 | LOG-13 · BR-PR-08 | [workout-detail](wireframes.md#scr-51-workout-detail-edit-mode) |
| SCR-60 | Profile and settings | Tab root | UC-04, UC-05, UC-22 | ACC-05, ACC-07, SYNC-04, LOG-15 | [settings](wireframes.md#scr-60-profile-and-settings) |
| SCR-61 | Units | Bottom sheet | UC-05 | ACC-05 · BR-OWN-04 | – |
| SCR-62 | Language | Bottom sheet | UC-05 | ACC-05, NFR-08 | – |
| SCR-63 | Auto-finish period | Bottom sheet | UC-23 | LOG-15 · BR-LOG-12 | – |
| SCR-64 | Change email | Full-screen form | – | ACC-11 · BR-ACC-07 | – |
| SCR-65 | About and licences (app licences, exercise-data attribution) | Screen | UC-06 | EXER-03 | – |
| SCR-66 | Rest alerts permission explainer | Bottom sheet | UC-16 (3a) | TIMER-04 · BR-TIMER-03 | – |

### 3.2 Dialogs

| ID | Dialog | Trigger | Buttons | Rules |
|---|---|---|---|---|
| DLG-01 | Skip "Pull A"? | Skip on the next-workout card | Skip workout · Cancel | BR-PROG-04 |
| DLG-02 | Finish workout? "3 sets are not done and will be removed" | Finish with at least one done set | Finish · Keep logging | BR-LOG-04, 08 |
| DLG-03 | Discard workout? "This can't be undone" | Discard in the workout menu, or Finish with no done sets | Discard workout · Cancel | BR-LOG-05 |
| DLG-04 | A workout is already in progress | Start while one is in progress | Resume it · Discard it and start this one · Cancel | BR-LOG-01 |
| DLG-05 | Sign out with unsynced changes | Sign out with pending changes | Sync now (online only) · Sign out anyway · Cancel | BR-ACC-06 |
| DLG-06 | Finish or discard your workout first | Sign out with a workout in progress | Go to workout · Cancel | BR-ACC-06 |
| DLG-07 | Remove exercise with done sets? | Remove in exercise actions | Remove · Cancel | UC-15 |
| DLG-08 | Replace and remove done sets? | Replace with a different tracking type | Replace · Cancel | UC-15 |
| DLG-09 | Delete program / workout / skipped entry? | Delete actions | Delete · Cancel | BR-PROG-08, BR-PR-08, BR-PROG-04 |
| DLG-10 | Archive exercise used in programs? | Archive custom exercise | Archive · Cancel | BR-EX-02 |
| DLG-11 | Discard unsaved changes? | Leaving history edit mode with changes | Discard · Keep editing | – |

### 3.3 Notices

| ID | Notice | Form | Copy (EN) | Rules |
|---|---|---|---|---|
| NTC-01 | Conflict copy created | Snackbar + badge on the program | "PPL 6-day changed on another device. Your version was saved as 'PPL 6-day (conflict copy)'." Action: View | BR-SYNC-03 |
| NTC-02 | Workout finished automatically | Banner on the summary | "This workout was finished automatically after 12 h. Finish time is your last change, 19:05." | BR-LOG-12 |
| NTC-03 | Workout discarded automatically | Snackbar on Today | "Your workout from yesterday had no done sets and was discarded." | BR-LOG-12 |
| NTC-04 | Session expired | Banner on Today and Profile | "Sign in again to keep syncing. Your data is safe on this phone." Action: Sign in | BR-ACC-03 |
| NTC-05 | Sync failed | Chip state; snackbar after 3 failed retries | "Couldn't sync. We'll retry automatically." Action: Retry | BR-SYNC-06 |
| NTC-06 | Background alerts off | Banner in the rest timer sheet | "Rest alerts need notifications when the screen is off." Action: Allow | BR-TIMER-03 |
| NTC-07 | Program complete | Replaces the next-workout card | "PPL 6-day complete. Restart it or pick another program." | BR-PROG-06 |
| NTC-08 | Connection required | Inline on online-only forms | "You need an internet connection to create an account." | SYNC-01 |

## 4. Use-case coverage

| Use case | Screens and dialogs |
|---|---|
| UC-01 Register account | SCR-01, SCR-02, SCR-03, SCR-06 |
| UC-02 Sign in | SCR-04, SCR-03 (unverified), SCR-06 |
| UC-03 Reset password | SCR-05 (reset page is web, see §5) |
| UC-04 Sign out | SCR-60, DLG-05, DLG-06 |
| UC-05 Change preferences | SCR-60, SCR-61, SCR-62 |
| UC-06 Browse exercise library | SCR-30, SCR-31, SCR-65 |
| UC-07 Manage custom exercise | SCR-30, SCR-32, SCR-33, DLG-10 |
| UC-08 Edit personal exercise note | SCR-31, SCR-44 |
| UC-09 Create program | SCR-20, SCR-21, SCR-22, SCR-23 |
| UC-10 Edit program structure | SCR-23, SCR-24, SCR-30 (picker), DLG-09 |
| UC-11 Activate program | SCR-20, SCR-23, SCR-11 |
| UC-12 Start programmed workout | SCR-10, SCR-12, SCR-40, DLG-04 |
| UC-13 Start empty workout | SCR-10, SCR-40 |
| UC-14 Log a set | SCR-40, SCR-42 |
| UC-15 Modify workout in progress | SCR-40, SCR-44, SCR-45, SCR-30 (picker), DLG-07, DLG-08 |
| UC-16 Use rest timer | SCR-41, SCR-66 |
| UC-17 Finish workout | SCR-40, DLG-02, SCR-43 |
| UC-18 Discard workout | SCR-40, DLG-03 |
| UC-19 Skip program workout | SCR-10, DLG-01, SCR-50 |
| UC-20 Review and edit workout history | SCR-50, SCR-51, DLG-09, DLG-11 |
| UC-21 View exercise records | SCR-31 (Records tab), SCR-51 |
| UC-22 Synchronize changes | SCR-10 (chip), SCR-60 (sync card), SCR-20 (conflict copy), NTC-01, NTC-04, NTC-05 |
| UC-23 Recover in-progress workout | SCR-40, SCR-43 + NTC-02, NTC-03, SCR-63 |

## 5. Web app structure (R3)

The web app (WEB-01, WEB-02) is online-only and has no live logging (WEB-03, assumption A3). It reuses the same
tokens and components (see [design system §10](design-system.md#10-web-r3)).

| ID | Web view | Content | Requirements |
|---|---|---|---|
| WSCR-01 | Sign in, register, reset password | Same rules as the app; the password-reset link from email always opens here (UC-03) | ACC-01, 03, 04 |
| WSCR-02 | Overview | Active program and next workout, recent workouts, recent records | PROG-09, WEB-01 |
| WSCR-03 | History | List and detail side by side; edit a finished workout | WEB-01, LOG-13 |
| WSCR-04 | Exercises and records | Library, exercise detail with records (charts from R2) | WEB-01, STAT-01 |
| WSCR-05 | Programs and program editor | Same structure as the app editor, wider layout with weeks as columns | WEB-02 |
| WSCR-06 | Public programs | Browse, filter, sort, like, copy; public program detail (guests can view) | PROG-11, 15 to 18 |
| WSCR-07 | Settings | Preferences, change email, export data, delete account, privacy policy | ACC-05, 08, 09, NFR-07 |

Layout: a left sidebar on wide screens (≥ 1024 px), a navigation rail on medium screens (600–1023 px), and the
same five-item bottom bar as the app on narrow screens. Lists and details sit side by side from 1024 px. See the
[web history wireframe](wireframes.md#r3-web-history-and-workout-detail).

## 6. Extension points for later releases

| Release | Feature | Where it attaches |
|---|---|---|
| R2 | Per-exercise charts (STAT-03) | New "Charts" tab in exercise detail, next to Records |
| R2 | Workout calendar (STAT-04) | List / Calendar toggle at the top of History |
| R2 | Bodyweight, measurements, photos (BODY-01..04) | "Body" entry on Today (quick log) and a Body screen under Profile; charts reuse the chart component |
| R3 | Public programs, publish, like, report | Programs tab gets "My programs / Discover" segments on Android; WSCR-06 on the web |
| R3 | Export, delete account | Profile → Account |
| R4 | Trainer and trainee | Profile → "Trainer" section; for approved trainers a "Trainees" destination replaces Exercises in the tab bar (the library stays reachable from the program editor and Profile) |
| R4 | Admin | Web only, separate admin area behind role check |
| R5 | Follows, profiles | Profile header becomes a public profile with follow counts; privacy setting under Profile |
| R6 | Subscriptions, Google / Apple sign-in | Welcome and sign-in screens get provider buttons; Profile → Plan |

The five-tab structure stays stable through R3; R4 is the first release that changes a tab, and only for
trainers.
