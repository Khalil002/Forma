# Forma: System sequence diagrams

These diagrams show the messages exchanged between the lifter, the Android app and the server for the key R1
scenarios. They are system-level: they name responsibilities and data, not classes or endpoints, which are
designed in phases 4 and 6. Rule IDs refer to the [business rules catalog](../02-specification/business-rules.md).

**Participants**

| Participant | Meaning |
|---|---|
| Lifter | The person using the app (a guest before signing in) |
| Android App | The mobile client, including its background sync service |
| Local DB | The on-device database (SW-01). Session credentials are kept separately in secure storage (SEC-02) |
| Sync Service / API | The server's HTTPS API (COM-01, COM-02), including the sync endpoints |
| Server DB | The server database |
| Email provider | External transactional email service (SW-03) |
| Android OS | Notification and alarm services used by the rest timer (SW-02) |

Solid arrows are requests or actions; dashed arrows are responses. Example HTTP status codes are indicative.

## 1. Registration and email verification (UC-01)

After registering, the app holds a short-lived *pending-registration credential*. It can do only two things:
ask whether the email has been verified, and exchange itself for the first session once it has. The app therefore
never keeps the password, and the email link can be opened on any device.

```mermaid
sequenceDiagram
  autonumber
  actor L as Lifter
  participant App as Android App
  participant LDB as Local DB
  participant API as Sync Service / API
  participant SDB as Server DB
  participant Mail as Email provider

  L->>App: Open sign-up
  App->>App: Preselect units and language from device (BR-ACC-02)
  L->>App: Email, password, preferences, accept terms
  App->>App: Validate format and length (BR-ACC-01)
  App->>API: Register(email, password, preferences)
  API->>SDB: Find account by email, ignoring case
  alt Email already registered
    API-->>App: 409 email in use
    App-->>L: Offer Sign in and Reset password
  else New email
    API->>API: Check common and breached password list, hash password
    API->>SDB: Insert account UNVERIFIED, preferences, verification token hash (24 h)
    API->>Mail: Send verification email with link
    API-->>App: 202 with pending-registration credential
    App-->>L: Check your email (Re-send, Change address)
    Mail-->>L: Verification email
    L->>API: Open verification link
    API->>SDB: Find token, check unused and unexpired
    alt Token valid
      API->>SDB: Mark email verified, account ACTIVE, token used
      API-->>L: Page "Email verified, return to the app"
    else Token expired or used
      API-->>L: Page offers a new link (BR-ACC-07)
    end
    loop While the check-email screen is open (and on "I've verified")
      App->>API: Verification status(pending credential)
      API->>SDB: Read account status
      API-->>App: Not yet, or verified plus first session
    end
    API->>SDB: Register device, store refresh credential hash (BR-ACC-03)
    App->>App: Store session in secure storage
    App->>API: Pull built-in library and user data (cursor 0)
    API->>SDB: Read catalog and the user's units
    API-->>App: Pages of data
    App->>LDB: Save data and pull cursor
    App-->>L: Home screen
  end
```

## 2. Sign in (UC-02)

```mermaid
sequenceDiagram
  autonumber
  actor L as Lifter
  participant App as Android App
  participant LDB as Local DB
  participant API as Sync Service / API
  participant SDB as Server DB

  L->>App: Email and password
  App->>API: Sign in(email, password, device ID)
  API->>SDB: Load account and sign-in throttle
  alt Account locked (BR-ACC-04)
    API-->>App: 429 try again later
    App-->>L: Wait message with remaining time
  else Not locked
    API->>API: Verify password hash
    alt Wrong email or password
      API->>SDB: Count failed attempt, lock after 10 in 15 min
      API-->>App: 401 generic error
      App-->>L: "Email or password is incorrect"
    else Correct, email not verified
      API-->>App: 403 email not verified
      App-->>L: Check your email, with Re-send (BR-ACC-07)
    else Correct and verified
      API->>SDB: Reset throttle, register device, create session
      API-->>App: Access credential (15 min) and refresh credential (30 days)
      App->>App: Store credentials in secure storage
      loop Until all pages are downloaded
        App->>API: Pull changes since cursor
        API->>SDB: Units and tombstones with version above cursor
        API-->>App: Page of units, new cursor
        App->>LDB: Upsert units, save cursor
      end
      App-->>L: Home screen
    end
  end
```

The home screen can open before the download completes, using what has arrived so far (UC-02 alternate 3a).

## 3. Programmed workout: start, log, finish (UC-12, UC-14, UC-17)

```mermaid
sequenceDiagram
  autonumber
  actor L as Lifter
  participant App as Android App
  participant LDB as Local DB
  participant OS as Android OS
  participant API as Sync Service / API

  L->>App: Start next workout "Pull A"
  App->>LDB: Any workout in progress? (BR-LOG-01)
  LDB-->>App: None
  App->>LDB: Read plan of "Pull A", previous performance, personal notes
  App->>LDB: Insert workout, exercises and sets in one transaction (BR-LOG-02, 03)
  App-->>L: Workout screen with pre-filled sets and notes

  loop For each set
    L->>App: Tap done on a pre-filled set
    App->>App: Validate values (BR-LOG-07)
    App->>LDB: Save set done, update lastActivityAt
    App->>LDB: Read best values of this exercise from other finished workouts
    App->>App: Compare with this set and earlier sets (BR-PR-09)
    opt New PR
      App-->>L: PR badge on the set
    end
    opt Rest time applies (BR-PROG-07)
      App->>OS: Show ongoing timer notification, schedule alert at end time
      App-->>L: Rest timer running
      OS-->>L: Sound or vibration when rest ends (BR-TIMER-03)
    end
  end

  L->>App: Finish
  App-->>L: Confirm, 2 sets not done
  L->>App: Confirm
  App->>LDB: In one transaction - set finishedAt, remove sets not done, status FINISHED, advance program position, mark pending (BR-LOG-08, BR-PROG-05)
  App->>OS: Cancel timer alert and notification (BR-TIMER-04)
  App-->>L: Summary - duration, volume, done sets, PRs
  Note over App,API: Finishing triggers a sync (BR-SYNC-08), see diagram 4
```

## 4. Sync push and pull with a program conflict (UC-22)

Scenario: the lifter edited program "PPL" on the phone while offline, based on version 40. Meanwhile, the program
was edited on another device and the server now holds version 52. The phone has also finished a workout, which
advanced the program position.

```mermaid
sequenceDiagram
  autonumber
  actor L as Lifter
  participant App as Android App
  participant LDB as Local DB
  participant API as Sync Service / API
  participant SDB as Server DB

  App->>LDB: Read pending units (in-progress workout excluded)
  LDB-->>App: Program PPL base 40, workout W new, program progress base 45
  App->>API: Push batch b1 (each unit with ID, base version, content)
  API->>SDB: Was batch b1 already applied?
  SDB-->>API: No
  API->>SDB: Begin transaction
  API->>SDB: Load PPL
  SDB-->>API: Current version 52
  Note over API: Base 40 is not current - program conflict (BR-SYNC-03). Server keeps version 52.
  API->>SDB: Insert new program "PPL (conflict copy)" from the device content, new IDs, version 61
  API->>SDB: Insert workout W, version 62
  API->>SDB: Update program progress (base 45 is current), version 63
  API->>SDB: Store result of b1, commit
  API-->>App: Results - PPL conflict (server kept 52, copy created), W at 62, progress at 63
  App->>LDB: Store versions, clear pending flags of W and progress

  App->>API: Pull changes since 50
  API->>SDB: Units and tombstones with version above 50
  API-->>App: PPL version 52, PPL (conflict copy) 61, W 62, progress 63
  App->>LDB: Replace local PPL with version 52, add conflict copy, save cursor 63
  App-->>L: Notice - "PPL was changed elsewhere. Your version is saved as PPL (conflict copy)."

  opt Response to the push is lost and the app retries b1
    App->>API: Push batch b1 again
    API->>SDB: Was batch b1 already applied?
    SDB-->>API: Yes, stored result
    API-->>App: Same results, nothing applied twice (BR-SYNC-01)
  end
```

For workouts, body entries and the other small units, the conflict branch differs: the incoming version is applied
and the version it replaced is written to the sync log (BR-SYNC-03). If the unit had been deleted on the server, an
incoming edit restores it (BR-SYNC-04).

## 5. Password reset (UC-03)

The reset link is an Android App Link that opens the app's reset screen. On a device without the app, the same link
opens a minimal reset page served by the server.

```mermaid
sequenceDiagram
  autonumber
  actor L as Lifter
  participant App as Android App
  participant API as Sync Service / API
  participant SDB as Server DB
  participant Mail as Email provider

  L->>App: Forgot password, enter email
  App->>API: Request reset(email)
  API->>SDB: Find account by email, ignoring case
  opt Account exists
    API->>SDB: Store reset token hash (1 h, single use), invalidate older tokens
    API->>Mail: Send reset link
  end
  API-->>App: 202 accepted, same answer in every case (BR-ACC-05)
  App-->>L: "If an account exists, we sent a link"
  Mail-->>L: Reset email
  L->>App: Open reset link
  App-->>L: New password form
  L->>App: New password
  App->>API: Confirm reset(token, new password)
  API->>SDB: Find token, check unused and unexpired
  alt Token expired or used
    API-->>App: 410 link no longer valid
    App-->>L: Offer to send a new link
  else Token valid
    API->>API: Check password rules (BR-ACC-01), hash
    API->>SDB: Save hash, mark token used, revoke all sessions, clear throttle
    API-->>App: 204 done
    App-->>L: Password changed, sign in (UC-02)
  end
  Note over App,SDB: Other devices learn of the revocation at their next refresh. They keep local data and ask the user to sign in again (ACC-06).
```

## 6. Auto-finish on app open (UC-23, BR-LOG-12)

```mermaid
sequenceDiagram
  autonumber
  actor L as Lifter
  participant App as Android App
  participant LDB as Local DB
  participant OS as Android OS
  participant API as Sync Service / API
  participant SDB as Server DB

  L->>App: Open the app
  App->>LDB: Read in-progress workout and auto-finish period
  LDB-->>App: Workout started 14 h ago, period 12 h, last change at 19:05
  alt No workout in progress, auto-finish off, or period not exceeded
    App-->>L: Restore workout screen at its last saved state (UC-23)
  else Period exceeded and at least one done set
    App->>LDB: In one transaction - finishedAt = 19:05, autoFinished, remove sets not done, status FINISHED, advance program position, mark pending
    App->>OS: Cancel timer notification if any
    App-->>L: Notice "Your workout was finished automatically", then summary
    App->>API: Push batch (workout, program progress)
    API->>SDB: Apply in one transaction, assign versions
    API-->>App: New versions
    App->>LDB: Clear pending flags
  else Period exceeded and no done set
    App->>LDB: Delete the workout, program position unchanged (BR-LOG-05)
    App-->>L: Notice "Your unfinished workout was discarded"
  end
```
