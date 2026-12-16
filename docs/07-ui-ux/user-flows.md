# Forma: User flows

Each flow shows the screens (`SCR-xx`), dialogs (`DLG-xx`) and notices (`NTC-xx`) from the
[information architecture](information-architecture.md), with the decisions the app makes along the way.
Rounded nodes are start and end points, rectangles are screens or system actions, diamonds are decisions.

| Flow | Journey | Use cases |
|---|---|---|
| [F1](#f1-onboarding-registration-and-email-verification) | Onboarding, registration and email verification | UC-01, UC-02, UC-03 |
| [F2](#f2-create-the-first-program-with-the-guide) | Create the first program with the guide, then activate it | UC-09, UC-10, UC-11 |
| [F3](#f3-start-and-log-a-programmed-workout) | Start and log a programmed workout (rest timer, PR badge, unilateral) | UC-12, UC-14, UC-15, UC-16 |
| [F4](#f4-empty-workout) | Empty workout | UC-13, UC-15 |
| [F5](#f5-finish-summary-and-auto-finish) | Finish, summary, discard and auto-finish | UC-17, UC-18, UC-23 |
| [F6](#f6-skip-a-workout) | Skip a workout | UC-19 |
| [F7](#f7-edit-a-finished-workout) | Edit or delete a finished workout | UC-20, UC-21 |
| [F8](#f8-create-a-custom-exercise-and-a-personal-note) | Create a custom exercise and a personal note | UC-06, UC-07, UC-08 |
| [F9](#f9-sync-status-and-conflict-copy) | Sync status, retry and conflict copy | UC-22 |
| [F10](#f10-settings-units-language-auto-finish-sign-out) | Settings: units, language, auto-finish, sign out | UC-04, UC-05, UC-23 |

## F1 Onboarding, registration and email verification

Registration and sign-in are the only online-only steps (SYNC-01). Units and language are preselected from the
device (BR-ACC-02) and can be changed before submitting.

```mermaid
flowchart TD
    A(["Open app for the first time"]) --> W["SCR-01 Welcome"]
    W -->|"Create account"| R["SCR-02 Create account: email, password, kg/lb, cm/in, language"]
    W -->|"Sign in"| S["SCR-04 Sign in"]
    R --> V1{"Valid locally? BR-ACC-01"}
    V1 -->|"No"| R1["Highlight field and show the rule that failed"] --> R
    V1 -->|"Yes"| N1{"Online?"}
    N1 -->|"No"| R2["NTC-08 Connection required, form kept"] --> R
    N1 -->|"Yes"| SV{"Server accepts?"}
    SV -->|"Email already registered"| R3["Offer Sign in or Reset password"] --> S
    SV -->|"Common or breached password"| R1
    SV -->|"Created, unverified"| VE["SCR-03 Verify email: resend, change address"]
    VE -->|"Resend, at most once a minute"| VE
    VE -->|"Change email address"| R
    VE --> L{"Link opened within 24 h?"}
    L -->|"Expired"| L2["Web page offers a new link"] --> VE
    L -->|"Verified"| D["App detects it, or user taps I've verified"]
    D --> FS["SCR-06 First sync: download library and data"]
    FS -->|"Interrupted"| BG["Continue in background, UC-22"] --> T
    FS --> T(["SCR-10 Today, empty state: Create your first program"])
    S --> SI{"Credentials OK?"}
    SI -->|"Wrong email or password"| S1["Generic error, no hint which"] --> S
    SI -->|"10 failures in 15 min"| S2["Blocked for 15 min, BR-ACC-04"]
    SI -->|"Not verified"| VE
    SI -->|"OK"| FS
    S -->|"Forgot password?"| FP["SCR-05 Forgot password"] --> FP2["Same confirmation for any email, BR-ACC-05"]
```

Empty state on Today after first sign-in: "No active program" card with **Create program** (F2) and **Start
empty workout** (F4).

## F2 Create the first program with the guide

```mermaid
flowchart TD
    A(["Programs tab or Today empty state: Create program"]) --> G{"First program ever?"}
    G -->|"Yes"| GD["SCR-22 Guide, 3 pages: sequence not calendar, sets and targets, rest times"]
    G -->|"No"| PS
    GD -->|"Next or Skip guide"| PS["SCR-21 Program settings: name, fixed weeks or repeating, default rest on/off and time"]
    PS --> C["App creates Week 1 with one empty workout"]
    C --> E["SCR-23 Program editor, autosaves every change"]
    E -->|"Add exercise"| P["SCR-30 Picker: search, filter, multi-select"] -->|"Add n"| E
    E -->|"Tap exercise"| PE["SCR-24 Planned exercise: sets, type, targets, rest override, program note"] --> E
    E -->|"Add workout / rename / reorder by drag"| E
    E -->|"Duplicate week or workout"| DUP["Full copy inserted right after it, PROG-06"] --> E
    E -->|"Show guide (?)"| GD2["SCR-22 Guide, reopened"] --> E
    E -->|"Activate program"| ACT["SCR-11 Activate: start at Week 1 Workout 1 or choose"]
    ACT --> OTHER{"Another program active?"}
    OTHER -->|"Yes"| WARN["Sheet says it will be paused, position kept, BR-PROG-02"] --> DONE
    OTHER -->|"No"| DONE(["Today shows the next workout"])
    E -->|"Back"| L(["Program saved as it is, UC-09 5a"])
```

## F3 Start and log a programmed workout

The core loop. The happy path for one set is: values are already filled, tap **Done**, the rest timer starts.

```mermaid
flowchart TD
    A(["SCR-10 Today: Start workout on Pull A"]) --> IP{"Workout already in progress?"}
    IP -->|"Yes"| D4["DLG-04 Resume it / Discard it and start this one / Cancel"]
    D4 -->|"Resume"| WS
    D4 -->|"Discard and start"| CP
    IP -->|"No"| CP["Copy exercises, sets, targets, rest times, notes, BR-LOG-02"]
    CP --> WS["SCR-40 Active workout: notes, previous, pre-filled sets"]
    WS --> EDIT{"Values right?"}
    EDIT -->|"Adjust"| KP["Tap field: Forma keypad with steppers, Next moves along the row"]
    KP --> UNI{"Unilateral and both sides empty?"}
    UNI -->|"Yes"| AF["Fill the other side with the same value, shown in italics until edited, BR-LOG-06"] --> EDIT
    UNI -->|"No"| EDIT
    EDIT -->|"Use previous"| PRV["Tap Previous value to copy it into empty fields"] --> EDIT
    EDIT -->|"Set type, failure, RPE"| SO["SCR-42 Set options sheet"] --> EDIT
    EDIT -->|"Tap Done"| VAL{"Required values present and in range? BR-LOG-07"}
    VAL -->|"No"| ERR["Field outlined in error colour, short message, haptic buzz, set stays not done"] --> EDIT
    VAL -->|"Yes"| SAVE["Saved locally under 100 ms, row turns done"]
    SAVE --> PR{"Beats best from other workouts and earlier sets? BR-PR-09"}
    PR -->|"Yes"| BADGE["PR badge on the row, PR haptic"] --> REST
    PR -->|"No"| REST{"Rest time applies? BR-PROG-07"}
    REST -->|"Yes"| TM["Rest timer starts in the docked bar and as a notification, replaces any running timer"]
    REST -->|"No"| NEXT
    TM --> TC{"Lifter action"}
    TC -->|"-15 s / +15 s / Pause / Resume"| TM
    TC -->|"Skip"| NEXT
    TC -->|"Reaches zero"| ALERT["Sound and/or vibration, also locked, NTC-06 if permission missing"] --> NEXT
    NEXT{"More sets?"} -->|"Yes"| EDIT
    NEXT -->|"Change the plan"| MOD["SCR-44 Exercise actions: add, replace, reorder, remove, note, program unchanged, BR-PROG-01"] --> EDIT
    NEXT -->|"No"| FIN(["Finish, flow F5"])
    WS -->|"Timer icon"| MAN["SCR-41 Rest sheet: presets 0:30 to 5:00 or Custom"] --> TM
    WS -->|"Minimise"| MIN["Workout-in-progress bar above the tabs"] -->|"Tap bar"| WS
```

Notes:
- Unmarking a done set returns it to not done and recalculates its PR badge (UC-14 2a).
- Replacing an exercise keeps done sets only for the same tracking type, otherwise DLG-08 warns first (UC-15).
- First time a timer starts without notification permission, SCR-66 explains why the permission matters and the
  limits of battery optimisation and Do Not Disturb (BR-TIMER-03).

## F4 Empty workout

```mermaid
flowchart TD
    A(["SCR-10 Today: Start empty workout"]) --> IP{"Workout in progress?"}
    IP -->|"Yes"| D4["DLG-04 Resume / Discard and start / Cancel"]
    IP -->|"No"| NEW["Create workout named Workout 16 Dec 2026, no program link, BR-LOG-10"]
    D4 -->|"Discard and start"| NEW
    NEW --> WS["SCR-40 Active workout, empty state: Add your first exercise"]
    WS -->|"Add exercise"| PK["SCR-30 Picker, multi-select"]
    PK -->|"No results"| CU["Create custom exercise named after the search, flow F8"] --> PK
    PK -->|"Add n"| CARDS["Exercise cards with one empty set each, my note shown, previous shown"]
    CARDS --> LOG["Log sets as in F3, no automatic rest timer, manual timer available, BR-PROG-07"]
    LOG -->|"Rename"| RN["Tap the title to rename"] --> LOG
    LOG --> FIN(["Finish, flow F5, program position unchanged"])
```

## F5 Finish, summary and auto-finish

```mermaid
flowchart TD
    A(["SCR-40: Finish"]) --> ANY{"Any done set?"}
    ANY -->|"No"| D3["DLG-03 Nothing logged yet. Discard workout?"]
    D3 -->|"Discard workout"| DEL["Delete workout, stop timer, position unchanged, BR-LOG-05"] --> T(["SCR-10 Today"])
    D3 -->|"Cancel"| W(["Back to workout"])
    ANY -->|"Yes"| D2["DLG-02 Finish workout? 3 sets not done will be removed"]
    D2 -->|"Keep logging"| W
    D2 -->|"Finish"| F["Record finish time and duration, drop not-done sets and empty exercises, BR-LOG-08"]
    F --> POS["Advance program position, BR-PROG-03/05/06, stop timer, BR-TIMER-04"]
    POS --> SUM["SCR-43 Summary: duration, volume, sets done, records, next workout"]
    SUM --> Q["Queue for sync, summary says Saved on this phone"]
    Q --> T
    POS -->|"Last workout of a fixed program"| PC["Summary and Today show NTC-07 Program complete"] --> T
    subgraph Auto["Auto-finish, on next app open, BR-LOG-12"]
        O(["App opens with a workout in progress"]) --> P{"Older than the auto-finish period?"}
        P -->|"No, or auto-finish off"| W2(["Resume workout, UC-23"])
        P -->|"Yes, has done sets"| AF["Finished with finish time = last change"] --> SUM2["SCR-43 Summary with NTC-02 banner"]
        P -->|"Yes, no done sets"| AD["Discarded"] --> T2(["Today with NTC-03 snackbar"])
    end
```

## F6 Skip a workout

```mermaid
flowchart TD
    A(["SCR-10 Today: Skip on the next workout card"]) --> D1["DLG-01 Skip Pull A? It is recorded in History"]
    D1 -->|"Cancel"| T(["Today unchanged"])
    D1 -->|"Skip workout"| REC["Record Skipped: Pull A with today's date, BR-PROG-04"]
    REC --> ADV{"Was it the last workout?"}
    ADV -->|"Fixed program"| PC["NTC-07 Program complete"] --> T2(["Today"])
    ADV -->|"Repeating program"| W1["Next becomes Week 1 Workout 1"] --> T2
    ADV -->|"No"| NX["Next becomes Legs A"] --> SN["Snackbar: Skipped Pull A. Next: Legs A"] --> T2
    H(["SCR-50 History: menu on a skipped entry"]) --> DEL["DLG-09 Delete skipped entry?"]
    DEL -->|"Delete"| DD["Entry removed, next workout does not move back"]
```

Skip is a text button next to Start (not a swipe), so it cannot be triggered by accident while scrolling.
Choosing a different workout uses the card's menu → "Choose another workout" (SCR-12).

## F7 Edit a finished workout

```mermaid
flowchart TD
    A(["SCR-50 History"]) --> O["SCR-51 Workout detail, read-only"]
    O -->|"Edit"| E["Edit mode: name, start time, duration, notes, sets, exercises"]
    E -->|"Change values, add or delete sets or exercises"| E
    E -->|"Cancel"| CH{"Unsaved changes?"}
    CH -->|"Yes"| D11["DLG-11 Discard changes?"] -->|"Discard"| O
    CH -->|"No"| O
    E -->|"Save"| VAL{"Values valid? BR-LOG-07"}
    VAL -->|"No"| E
    VAL -->|"Yes"| S["Save, recalculate records, BR-PR-08, queue for sync"] --> O2["Detail updated, snackbar Records updated when a record changed"]
    O -->|"Menu: Delete workout"| D9["DLG-09 Delete workout? Records will be recalculated"]
    D9 -->|"Delete"| DEL["Workout removed, program position unchanged"] --> A
    R(["SCR-31 Records tab: tap a record"]) --> O
```

## F8 Create a custom exercise and a personal note

```mermaid
flowchart TD
    A(["SCR-30 Exercises: + or Create, or picker with no results"]) --> F["SCR-32 Custom exercise form: name prefilled from search"]
    F --> FLD["Tracking type, unilateral, primary muscle, secondary muscles, equipment, description"]
    FLD --> V{"Name 1-80 chars and unique among my active custom exercises? BR-EX-05"}
    V -->|"No"| F1["Ask for a different name"] --> F
    V -->|"Yes"| S["Save as private, marked Custom"]
    S --> FROM{"Opened from the picker?"}
    FROM -->|"Yes"| ADD(["Exercise added to the program or workout"])
    FROM -->|"No"| DET["SCR-31 Exercise detail"]
    DET -->|"Edit"| ED{"Used in a workout?"}
    ED -->|"Yes"| LOCK["Tracking type and unilateral locked, BR-EX-01"] --> F
    ED -->|"No"| F
    DET -->|"Archive"| AR{"Used in a program?"}
    AR -->|"Yes"| D10["DLG-10 It stays in programs and history"] --> ARC["Hidden from library and pickers"]
    AR -->|"No"| ARC
    ARC -->|"Restore from SCR-33 Archived exercises"| DET
    DET -->|"My note: edit"| NOTE["Write note, saved on blur"] --> SHOW(["Shown first in every workout with this exercise, BR-EX-04"])
```

## F9 Sync status and conflict copy

Sync runs on its own (BR-SYNC-08). The user sees a status chip on Today and a sync card in Profile.

```mermaid
stateDiagram-v2
    [*] --> Synced
    Synced --> Pending: local change saved
    Pending --> Syncing: trigger and online
    Pending --> Offline: no connection
    Offline --> Syncing: connection returns
    Syncing --> Synced: batch applied
    Syncing --> Failed: server error or timeout
    Failed --> Syncing: automatic retry or Sync now
    Syncing --> SignInNeeded: session expired
    SignInNeeded --> Syncing: user signs in again
```

| State | Chip (Today app bar) | Profile sync card |
|---|---|---|
| Synced | Cloud with check, "Synced" | "All changes synced · last sync 10:42" |
| Pending | Cloud, "2 pending" in warning colour | "2 changes waiting to sync" + Sync now |
| Syncing | Spinner, "Syncing" | Progress text |
| Offline | Cloud with slash, "Offline · 2 pending" | "You're offline. Changes are safe on this phone." |
| Failed | Cloud with alert, "Retry" (tappable) | "Couldn't sync. Next try in 2 min." + Sync now |
| Sign-in needed | Key icon, "Sign in" (tappable) | NTC-04 banner with Sign in |

```mermaid
flowchart TD
    A(["Sync batch returns"]) --> K{"Result per unit"}
    K -->|"Accepted"| OK["Update versions, chip Synced"]
    K -->|"Program conflict"| PC["Server keeps its version, device version saved as 'name (conflict copy)'"]
    PC --> SN["NTC-01 snackbar with View"]
    SN -->|"View"| PL["SCR-20 Programs: copy marked Conflict copy"]
    PL --> CC["Open copy: banner with Open original and Delete this copy"]
    CC -->|"Keep the copy"| KC["User deletes or renames the original, the copy is an ordinary program"]
    CC -->|"Keep the original"| KO["DLG-09 Delete this copy"]
    K -->|"Workout or body conflict"| LW["Later arrival wins, loser kept in server sync log, no notice in R1"]
    K -->|"Edit vs delete"| ED["Edit wins, record restored quietly"]
    A -->|"Batch failed"| F["Nothing applied, chip Failed, retry 30 s doubling up to 15 min"]
    F -->|"3 failures in a row"| NT["NTC-05 snackbar with Retry"]
```

Copy rules: sync messages never use the words "error" or "lost" for situations where no data is lost; they say
where the data is ("safe on this phone") and what happens next ("we'll retry").

## F10 Settings: units, language, auto-finish, sign out

```mermaid
flowchart TD
    A(["SCR-60 Profile"]) --> U["Units row"] --> U1["SCR-61 Units sheet: weight kg/lb, length cm/in"]
    U1 --> U2["Saved, every value redrawn in the new unit, stored values unchanged, BR-OWN-04"] --> A
    A --> L["Language row"] --> L1["SCR-62 Language sheet: English, Español"]
    L1 --> L2["Saved, UI switches language without restart"] --> A
    A --> AF["Auto-finish row"] --> AF1["SCR-63 Off, 2 h, 4 h, 6 h, 12 h default, 24 h"]
    AF1 --> AF2["Saved, applies to the current workout too"] --> A
    A --> TH["Theme row: Follow system, Light, Dark"] --> A
    A --> RA["Rest timer alerts: sound and vibration, permission status"] --> A
    A --> SO["Sign out"] --> WP{"Workout in progress?"}
    WP -->|"Yes"| D6["DLG-06 Finish or discard your workout first"]
    WP -->|"No"| PCH{"Unsynced changes?"}
    PCH -->|"Yes"| D5["DLG-05 Sync now, Sign out anyway, Cancel"]
    PCH -->|"No"| CF["Confirm sign out"]
    D5 -->|"Sign out anyway"| WIPE
    D5 -->|"Sync now"| SY["Sync, then confirm"] --> CF
    CF --> WIPE["Revoke session if online, delete local data"] --> W(["SCR-01 Welcome"])
```

Settings rows use plain values on the right ("kg · cm", "After 12 h") so the current choice is readable without
opening the sheet.
