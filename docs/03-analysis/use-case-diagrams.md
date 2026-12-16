# Forma: Use-case diagrams

These diagrams show which actors use which parts of Forma. Each R1 use case is described step by step in the
[use-case descriptions](../02-specification/use-cases.md); this document gives the visual overview.

**Notation** (UML use-case diagrams drawn as Mermaid flowcharts)
- Round nodes are actors; rounded "stadium" nodes are use cases.
- The box around the use cases is the system boundary.
- A solid line connects an actor with a use case it takes part in.
- A dashed arrow labelled `«include»` means the base use case always performs the included one; `«extend»` means
  the extending use case may optionally be added to the base one.
- A thick arrow labelled `«generalizes»` points from a specialized actor to the actor it inherits from.

## 1. Actors

| Actor | Kind | From | Description |
|---|---|---|---|
| Guest | Primary, human | R1 | A person who is not signed in |
| Lifter | Primary, human | R1 | A signed-in user who plans and logs training |
| Trainer | Primary, human | R4 | A lifter approved as trainer; inherits every lifter use case |
| Admin | Primary, human | R3 (moderation), R4 | Manages trainers, public programs and built-in exercises; inherits every lifter use case |
| Sync service | Primary, system | R1 | Background actor on the device that exchanges changes with the server |
| Email provider | Secondary, external system | R1 | Delivers verification and password-reset emails (SW-03) |
| Android OS | Secondary, external system | R1 | Delivers rest-timer notifications and alerts (SW-02, HW-01) |

```mermaid
flowchart BT
  Lifter(("Lifter"))
  Trainer(("Trainer<br/>R4"))
  Admin(("Admin<br/>R3/R4"))
  Trainer ==>|"«generalizes»"| Lifter
  Admin ==>|"«generalizes»"| Lifter
```

## 2. R1: accounts and preferences

```mermaid
flowchart LR
  Guest(("Guest"))
  Lifter(("Lifter"))
  Email(("Email<br/>provider"))

  subgraph SYS["Forma (R1)"]
    UC01(["UC-01 Register account"])
    UC02(["UC-02 Sign in"])
    UC03(["UC-03 Reset password"])
    VER(["Verify email"])
    UC04(["UC-04 Sign out"])
    UC05(["UC-05 Change preferences"])
    CHE(["Change email address<br/>ACC-11"])
    UC22(["UC-22 Synchronize changes"])
  end

  Guest --- UC01
  Guest --- UC02
  Guest --- UC03
  Lifter --- UC04
  Lifter --- UC05
  Lifter --- CHE
  UC01 -.->|"«include»"| VER
  CHE -.->|"«include»"| VER
  VER -.->|"«extend» email not verified"| UC02
  UC22 -.->|"«extend» unsynced changes, Sync now"| UC04
  VER --- Email
  UC03 --- Email
```

## 3. R1: exercise library and programs

```mermaid
flowchart LR
  Lifter(("Lifter"))

  subgraph SYS["Forma (R1)"]
    UC06(["UC-06 Browse exercise library"])
    UC07(["UC-07 Manage custom exercise"])
    UC08(["UC-08 Edit personal exercise note"])
    UC09(["UC-09 Create program"])
    UC10(["UC-10 Edit program structure"])
    UC11(["UC-11 Activate program"])
    UC19(["UC-19 Skip program workout"])
    UC21(["UC-21 View exercise records"])
    GUIDE(["Show program guide<br/>PROG-08"])
    DUP(["Duplicate week or<br/>program workout"])
  end

  Lifter --- UC06
  Lifter --- UC07
  Lifter --- UC08
  Lifter --- UC09
  Lifter --- UC10
  Lifter --- UC11
  Lifter --- UC19
  Lifter --- UC21

  UC09 -.->|"«include»"| UC10
  GUIDE -.->|"«extend» first program, or on demand"| UC09
  DUP -.->|"«extend»"| UC10
  UC10 -.->|"«include» add exercise"| UC06
  UC07 -.->|"«extend» no search results"| UC06
```

## 4. R1: workout logging

```mermaid
flowchart LR
  Lifter(("Lifter"))
  OS(("Android OS"))

  subgraph SYS["Forma (R1)"]
    UC12(["UC-12 Start programmed workout"])
    UC13(["UC-13 Start empty workout"])
    UC14(["UC-14 Log a set"])
    UC15(["UC-15 Modify workout in progress"])
    UC16(["UC-16 Use rest timer"])
    UC17(["UC-17 Finish workout"])
    UC18(["UC-18 Discard workout"])
    UC20(["UC-20 Review and edit history"])
    UC23(["UC-23 Recover in-progress workout"])
    PREV(["Show previous performance<br/>and notes"])
    PR(["Mark PR"])
    AF(["Auto-finish workout<br/>BR-LOG-12"])
    UC06(["UC-06 Browse exercise library"])
  end

  Lifter --- UC12
  Lifter --- UC13
  Lifter --- UC14
  Lifter --- UC15
  Lifter --- UC16
  Lifter --- UC17
  Lifter --- UC18
  Lifter --- UC20
  Lifter --- UC23
  UC16 --- OS

  UC12 -.->|"«include»"| PREV
  UC14 -.->|"«include»"| PR
  UC16 -.->|"«extend» set done and rest time applies"| UC14
  UC15 -.->|"«include» add or replace exercise"| UC06
  UC18 -.->|"«extend» no done set"| UC17
  UC18 -.->|"«extend» another workout in progress"| UC12
  AF -.->|"«extend» period exceeded"| UC23
```

## 5. R1: synchronization

```mermaid
flowchart LR
  SyncSvc(("Sync service"))
  Lifter(("Lifter"))

  subgraph SYS["Forma (R1)"]
    UC22(["UC-22 Synchronize changes"])
    PUSH(["Push pending changes"])
    PULL(["Pull server changes"])
    RES(["Resolve conflict<br/>BR-SYNC-03, 04"])
    STATUS(["View sync status and retry<br/>SYNC-04"])
    REAUTH(["Sign in again<br/>session expired"])
  end

  SyncSvc --- UC22
  Lifter --- STATUS
  UC22 -.->|"«include»"| PUSH
  UC22 -.->|"«include»"| PULL
  RES -.->|"«extend» base version is stale"| PUSH
  STATUS -.->|"«include» Sync now"| UC22
  REAUTH -.->|"«extend» session expired"| UC22
  Lifter --- REAUTH
```

Sync triggers (BR-SYNC-08): app to foreground, connectivity restored, workout finished, every 15 minutes while open,
and "Sync now".

## 6. R2–R5 overview

Later releases add use cases for the existing actors and introduce the Trainer and Admin roles. Guests gain access
to the public web pages in R3. Use cases are named here; they are specified before their release.

```mermaid
flowchart LR
  Guest(("Guest"))
  Lifter(("Lifter"))
  Trainer(("Trainer"))
  Admin(("Admin"))

  subgraph R2["R2 Progress"]
    B1(["Log bodyweight and measurements"])
    B2(["Take or attach progress photo"])
    B3(["View progress charts and calendar"])
  end

  subgraph R3["R3 Web and public launch"]
    W1(["Use history, records, charts on web"])
    W2(["Edit programs on web"])
    P1(["Browse and search public programs"])
    P2(["Copy public program"])
    P3(["Publish or unpublish own program"])
    P4(["Like public program"])
    P5(["Report public program"])
    A1(["Export my data"])
    A2(["Delete my account"])
    M1(["Review reports and remove program"])
  end

  subgraph R4["R4 Trainers and admin"]
    T0(["Apply to become trainer"])
    T1(["Invite trainee or request trainer"])
    T2(["Accept or decline link"])
    T3(["End trainer link"])
    T4(["Send program to trainee"])
    T5(["View trainee workouts, records, programs"])
    M2(["Approve or reject trainer application"])
    M3(["Publish admin program"])
    M4(["Manage built-in exercises"])
    M5(["View aggregate usage"])
  end

  subgraph R5["R5 Social"]
    S1(["Follow user"])
    S2(["Make profile private"])
    S3(["Approve follow request"])
  end

  Guest --- P1
  Lifter --- B1
  Lifter --- B2
  Lifter --- B3
  Lifter --- W1
  Lifter --- W2
  Lifter --- P1
  Lifter --- P2
  Lifter --- P3
  Lifter --- P4
  Lifter --- P5
  Lifter --- A1
  Lifter --- A2
  Lifter --- T0
  Lifter --- T1
  Lifter --- T2
  Lifter --- T3
  Lifter --- S1
  Lifter --- S2
  Lifter --- S3
  Trainer --- T1
  Trainer --- T2
  Trainer --- T3
  Trainer --- T4
  Trainer --- T5
  Admin --- M1
  Admin --- M2
  Admin --- M3
  Admin --- M4
  Admin --- M5
```

Notes:
- Trainer and Admin also perform every Lifter use case (§1). Lines from Trainer to T1–T3 show the trainer side of
  the link; the lifter side (trainee) is the Lifter line.
- Admins see only aggregate usage and never an individual user's training data (BR-OWN-07, ADM-01).
- R6 (subscriptions, Google and Apple sign-in, iOS) adds no new actors: it changes how a Lifter signs in and which
  features their plan entitles them to.
