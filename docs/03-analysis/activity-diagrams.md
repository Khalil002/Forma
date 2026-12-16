# Forma: Activity diagrams

Activity diagrams show the flow of control in the most important R1 behaviors, including decisions and the
responsibilities of each participant. Each diagram refines a use case from the
[use-case descriptions](../02-specification/use-cases.md) and applies the rules of the
[business rules catalog](../02-specification/business-rules.md).

**Notation** (UML activity diagrams drawn as Mermaid flowcharts)
- Rounded nodes `([…])` are the start and end of the activity.
- Rectangles are actions; diamonds are decisions, with the guard on each outgoing arrow.
- Boxes (subgraphs) are swimlanes: the participant that performs the actions inside it.
- "Saved locally" always means written to the device database in one transaction before the UI confirms it
  (LOG-09, NFR-01).

## 1. Register with email verification (UC-01)

```mermaid
flowchart TB
  subgraph G["Guest"]
    S([Start])
    G1["Open registration form"]
    G2["Enter email and password,<br/>adjust units and language,<br/>accept terms"]
    G3["Open verification link"]
  end

  subgraph A["Android app"]
    A1["Preselect units from region and<br/>language from device (BR-ACC-02)"]
    A2{"Input valid?<br/>(BR-ACC-01)"}
    A3["Highlight field and explain rule"]
    A4{"Online?"}
    A5["Say a connection is required,<br/>keep the form filled"]
    A6["Offer Sign in and Reset password"]
    A7["Show 'Check your email'<br/>with Re-send and Change address"]
    A8{"Verified?<br/>(poll, deep link or<br/>'I've verified')"}
    A9["Store session in secure storage<br/>(SEC-02)"]
    A10["Download built-in library<br/>and preferences"]
    A11{"Download complete?"}
    A12["Retry in background (UC-22)"]
    A13["Open home screen"]
    E([End])
  end

  subgraph SV["Server"]
    V1{"Email already registered?<br/>(case-insensitive)"}
    V2{"Password on common or<br/>breached list?"}
    V3["Create UNVERIFIED account,<br/>hash password (SEC-01),<br/>save preferences"]
    V4["Create verification token<br/>valid 24 h (BR-ACC-07)"]
    V5{"Token valid,<br/>unused and unexpired?"}
    V6["Mark email verified,<br/>account ACTIVE"]
    V7["Page offers a new link"]
    V8["Register device,<br/>issue session (BR-ACC-03)"]
  end

  subgraph M["Email provider"]
    M1["Deliver verification email"]
  end

  S --> G1 --> A1 --> G2 --> A2
  A2 -->|"no"| A3 --> G2
  A2 -->|"yes"| A4
  A4 -->|"no"| A5 --> G2
  A4 -->|"yes"| V1
  V1 -->|"yes"| A6 --> E
  V1 -->|"no"| V2
  V2 -->|"yes"| A3
  V2 -->|"no"| V3 --> V4 --> M1 --> A7
  A7 -->|"Re-send, at most once per minute"| V4
  A7 -->|"Change address"| G2
  A7 --> G3 --> V5
  V5 -->|"no"| V7 -->|"request new link"| V4
  V5 -->|"yes"| V6 --> A8
  A8 -->|"not yet"| A7
  A8 -->|"yes"| V8 --> A9 --> A10 --> A11
  A11 -->|"no"| A12 --> A13
  A11 -->|"yes"| A13
  A13 --> E
```

Unverified accounts that are never verified are removed after 7 days, which frees the email address again.

## 2. Start programmed workout (UC-12)

```mermaid
flowchart TB
  subgraph L["Lifter"]
    S([Start])
    L1["Tap Start on the next workout,<br/>or pick another program workout<br/>of the active program"]
    L2{"Choose"}
    L3["Use the workout screen<br/>(UC-14, UC-15)"]
  end

  subgraph A["Android app"]
    A1{"Workout already<br/>in progress? (BR-LOG-01)"}
    A2["Offer Resume it or<br/>Discard it and start this one"]
    A3["Open the in-progress workout"]
    A4["Confirm and delete the<br/>in-progress workout (UC-18)"]
    A5["Create workout IN_PROGRESS:<br/>name = program workout name,<br/>startedAt (UTC) + time-zone offset,<br/>program link and name snapshots,<br/>program default rest"]
    A6["For each planned exercise:<br/>create workout exercise with<br/>plannedExerciseId, program note copy,<br/>effective rest time (BR-PROG-07)"]
    A7["For each planned set:<br/>create workout set, copy targets,<br/>pre-fill values from targets,<br/>else previous performance"]
    A8["Save the whole workout locally<br/>in one transaction (BR-LOG-02)"]
    A9["Load previous performance<br/>(BR-LOG-09) and notes:<br/>personal, then program (BR-EX-04)"]
    A10["Open workout screen,<br/>elapsed time running"]
    E([End])
  end

  S --> L1 --> A1
  A1 -->|"no"| A5
  A1 -->|"yes"| A2 --> L2
  L2 -->|"Resume"| A3 --> L3
  L2 -->|"Discard and start"| A4 --> A5
  A5 --> A6 --> A7 --> A8 --> A9 --> A10 --> L3 --> E
```

The program position does not change when a workout starts; it changes only when the workout is finished
(BR-PROG-05). The program itself is never modified (BR-PROG-01).

## 3. Log a set (UC-14)

```mermaid
flowchart TB
  subgraph L["Lifter"]
    S([Start])
    L1{"Action on a set"}
  end

  subgraph A["Android app"]
    U1{"Unilateral and<br/>both side fields<br/>were empty?"}
    U2["Fill the other side<br/>with the same value (BR-LOG-06)"]
    U3["Save value locally,<br/>update lastActivityAt"]

    D1{"All values required by the<br/>tracking type present and<br/>in range? (BR-LOG-07)"}
    D2["Keep set not done,<br/>highlight the field"]
    D3["Mark set done, set doneAt,<br/>save locally (NFR-02)"]

    P1{"Counted set?<br/>working or drop,<br/>PR-eligible exercise<br/>(BR-PR-01, 02)"}
    P2["Compute set metrics:<br/>weight, rep PR, e1RM,<br/>session volume so far<br/>(BR-PR-03..07)"]
    P3{"Strictly beats best of other<br/>finished workouts and earlier<br/>sets of this one? (BR-PR-09)"}
    P4["Show PR badge"]

    T1{"Rest time applies?<br/>(BR-PROG-07)"}
    T2["Start rest timer, replacing<br/>any running one (BR-TIMER-01),<br/>schedule end-of-rest alert"]

    N1["Mark set not done,<br/>save locally"]
    N2["Recalculate PR badges<br/>of this exercise"]
    E([End])
  end

  S --> L1
  L1 -->|"enter or change a value"| U1
  U1 -->|"yes"| U2 --> U3
  U1 -->|"no"| U3
  U3 --> E

  L1 -->|"tap done"| D1
  D1 -->|"no"| D2 --> E
  D1 -->|"yes"| D3 --> P1
  P1 -->|"no"| T1
  P1 -->|"yes"| P2 --> P3
  P3 -->|"yes"| P4 --> T1
  P3 -->|"no"| T1
  T1 -->|"yes"| T2 --> E
  T1 -->|"no"| E

  L1 -->|"untick a done set"| N1 --> N2 --> E
```

Editing a value of a set that is already done follows the first branch and then recalculates the PR badges of the
exercise, as for unticking (AC-LOG-06-4).

## 4. Finish workout, including auto-finish (UC-17, UC-18, UC-23)

```mermaid
flowchart TB
  subgraph L["Lifter"]
    S1([Tap Finish])
    L1{"Confirm?"}
    L2{"Discard?"}
  end

  subgraph A["Android app"]
    S2([App starts or returns<br/>to the foreground])
    C1{"Workout in progress and<br/>auto-finish on and<br/>now - startedAt > period?<br/>(BR-LOG-12)"}
    C2["Continue normally<br/>(UC-23 restores the workout)"]
    C3{"Any done set?"}
    C4["finishedAt = lastActivityAt,<br/>autoFinished = true"]
    C5["Discard automatically"]

    F1{"Any done set?<br/>(BR-LOG-04)"}
    F2["Ask to confirm, stating<br/>how many sets are not done"]
    F3["Offer Discard instead"]
    F4["finishedAt = now"]
    F5["Remove sets not done and<br/>exercises left without sets<br/>(BR-LOG-08), status FINISHED"]
    F6{"Started from a<br/>program workout that<br/>still exists?"}
    F7["Position of that program moves<br/>to the program workout after it<br/>(BR-PROG-03, 05)"]
    F8{"Past the last<br/>program workout?"}
    F9{"Program length"}
    F10["Position COMPLETE,<br/>'Program complete' (BR-PROG-06)"]
    F11["Position = first program<br/>workout of week 1"]
    F12["Stop rest timer and remove<br/>its notification (BR-TIMER-04)"]
    F13["Save workout and program<br/>position locally in one transaction,<br/>mark both pending sync"]
    F14["Trigger sync (BR-SYNC-08)"]
    F15{"Auto-finished?"}
    F16["Show summary: duration, volume,<br/>done sets, PRs hit (LOG-14)"]
    F17["Show notice, then summary"]
    D1["Delete workout and its sets,<br/>position unchanged (BR-LOG-05),<br/>stop timer"]
    D2["Show 'workout discarded' notice"]
    K["Workout stays in progress"]
    E([End])
  end

  S1 --> F1
  F1 -->|"no"| F3 --> L2
  L2 -->|"yes"| D1 --> E
  L2 -->|"no"| K --> E
  F1 -->|"yes"| F2 --> L1
  L1 -->|"no"| K
  L1 -->|"yes"| F4 --> F5

  S2 --> C1
  C1 -->|"no"| C2 --> E
  C1 -->|"yes"| C3
  C3 -->|"no"| C5 --> D2 --> E
  C3 -->|"yes"| C4 --> F5

  F5 --> F6
  F6 -->|"no"| F12
  F6 -->|"yes"| F7 --> F8
  F8 -->|"no"| F12
  F8 -->|"yes"| F9
  F9 -->|"fixed"| F10 --> F12
  F9 -->|"repeating"| F11 --> F12
  F12 --> F13 --> F14 --> F15
  F15 -->|"no"| F16 --> E
  F15 -->|"yes"| F17 --> E
```

Auto-finish is evaluated whenever the app starts or returns to the foreground. Because the finish time is the time
of the last change, not the moment of the check, the result is the same whenever the check runs, and no background
job is needed. An automatically discarded workout is deleted without confirmation, which is the one exception to
BR-LOG-05's confirmation, as BR-LOG-12 requires.

## 5. Skip program workout (UC-19)

```mermaid
flowchart TB
  subgraph L["Lifter"]
    S([Start])
    L1["Tap Skip on the next workout"]
    L2{"Confirm?"}
    L3["Delete a skipped entry<br/>from history"]
  end

  subgraph A["Android app"]
    A0{"Workout in progress from<br/>this program workout?"}
    A1["Skip not offered"]
    A2["Create skip entry: program and<br/>program workout IDs, name snapshots,<br/>skippedAt + time-zone offset"]
    A3["Position moves to the<br/>following program workout (BR-PROG-04)"]
    A4{"Past the last<br/>program workout?"}
    A5{"Program length"}
    A6["Position COMPLETE (BR-PROG-06)"]
    A7["Position = first program<br/>workout of week 1"]
    A8["Save skip entry and position locally<br/>in one transaction, mark pending sync"]
    A9["Show new next workout;<br/>history shows 'Skipped: name'"]
    A10["Delete the entry (tombstone),<br/>position unchanged"]
    E([End])
  end

  S --> L1 --> A0
  A0 -->|"yes"| A1 --> E
  A0 -->|"no"| L2
  L2 -->|"no"| E
  L2 -->|"yes"| A2 --> A3 --> A4
  A4 -->|"no"| A8
  A4 -->|"yes"| A5
  A5 -->|"fixed"| A6 --> A8
  A5 -->|"repeating"| A7 --> A8
  A8 --> A9 --> E
  L3 --> A10 --> E
```

## 6. Synchronization (UC-22)

The client pushes first, then pulls. A push contains whole sync units (BR-SYNC-09), each with the version it was
based on. An in-progress workout is never part of a push.

```mermaid
flowchart TB
  subgraph C["Android app: sync service"]
    S([Trigger: foreground, connectivity,<br/>workout finished, 15 min, Sync now])
    C1{"Online?"}
    C2["Status: pending"]
    C3{"Session valid or<br/>refreshable?"}
    C4["Status: sign-in required,<br/>local use continues (ACC-06)"]
    C5["Collect pending units,<br/>excluding the in-progress workout"]
    C6{"Anything to push?"}
    C7["Build batch with batchId,<br/>each unit with baseVersion,<br/>referenced units first"]
    C8{"Response OK?"}
    C9["Status: failed, retry after<br/>30 s doubling to 15 min (BR-SYNC-06)"]
    C10["Store new versions,<br/>clear pending flags,<br/>store conflict copies, show notice"]
    C11["Request changes since<br/>lastPulledVersion"]
    C12{"Full resync<br/>required?"}
    C13["Download all units,<br/>remove local units the server<br/>no longer has (keep pending ones)"]
    C14["For each unit: has a newer<br/>local pending edit?"]
    C15["Keep local edit,<br/>push it next round"]
    C16["Apply upsert or tombstone locally"]
    C17{"More pages?"}
    C18["Save lastPulledVersion"]
    C19["Status: synced, or pending<br/>if edits happened meanwhile"]
    E([End])
  end

  subgraph SV["Server: sync API"]
    V1{"batchId already<br/>applied?"}
    V2["Return the stored result<br/>(BR-SYNC-01)"]
    V3{"Batch valid?<br/>contract, ownership,<br/>references (SEC-03, NFR-06)"}
    V4["Reject whole batch"]
    V5["Begin transaction"]
    V6{"For each change:<br/>baseVersion = current<br/>version, or new unit?"}
    V7["Apply, assign next version"]
    V8{"Kind of conflict"}
    V9["Edit vs delete:<br/>edit wins, unit restored<br/>or delete ignored (BR-SYNC-04)"]
    V10["Program: keep server version,<br/>save device version as new program<br/>'name (conflict copy)'"]
    V11["Other unit: incoming wins,<br/>replaced version to sync log"]
    V12{"Error?"}
    V13["Roll back everything"]
    V14["Commit, store result by batchId,<br/>log batch (NFR-14)"]
    V15{"Device cursor older than<br/>purged tombstones?"}
    V16["Answer: full resync required"]
    V17["Return units and tombstones with<br/>version > cursor, in pages,<br/>record device progress"]
  end

  S --> C1
  C1 -->|"no"| C2 --> E
  C1 -->|"yes"| C3
  C3 -->|"no"| C4 --> E
  C3 -->|"yes"| C5 --> C6
  C6 -->|"no"| C11
  C6 -->|"yes"| C7 --> V1
  V1 -->|"yes"| V2 --> C8
  V1 -->|"no"| V3
  V3 -->|"no"| V4 --> C8
  V3 -->|"yes"| V5 --> V6
  V6 -->|"yes"| V7 --> V12
  V6 -->|"no"| V8
  V8 -->|"edit vs delete"| V9 --> V12
  V8 -->|"program"| V10 --> V12
  V8 -->|"workout, body entry,<br/>other units"| V11 --> V12
  V12 -->|"yes"| V13 --> C8
  V12 -->|"no, next change"| V6
  V12 -->|"no, all done"| V14 --> C8
  C8 -->|"no"| C9 --> E
  C8 -->|"yes"| C10 --> C11 --> V15
  V15 -->|"yes"| V16 --> C12
  V15 -->|"no"| V17 --> C12
  C12 -->|"yes"| C13 --> C18
  C12 -->|"no"| C14
  C14 -->|"yes"| C15 --> C17
  C14 -->|"no"| C16 --> C17
  C17 -->|"yes"| C11
  C17 -->|"no"| C18 --> C19 --> E
```

Notes:
- A rejected batch (invalid contract, ownership or references) indicates a defect rather than a network problem.
  It is shown as "failed", logged on the server with its reason (NFR-14), and retried with the normal back-off, so
  that a server-side fix or an app update lets it through without user action.
- Conflict resolution and versioning happen only on the server; the device never compares clocks (BR-SYNC-02).
- A program conflict copy is created with new IDs and is not active (INV-PROG-07 in the
  [domain model](domain-model.md#5-domain-invariants)).
- A full resync is needed only when a device has not synced for longer than tombstones are kept (BR-SYNC-05).
