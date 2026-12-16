# Forma: Acceptance criteria (R1)

Every R1 functional requirement in the [SRS](srs.md) has at least one acceptance criterion here, written as
Given / When / Then. Each criterion becomes at least one test named `TC-<requirement ID>-<n>`.
Examples use kg unless stated.

## Accounts and preferences

**ACC-01 Register**
- AC-ACC-01-1: Given I'm online on the sign-up screen, when I submit a valid new email and an allowed password,
  then I see "Check your email" and receive a verification email.
- AC-ACC-01-5: Given I received the verification email, when I open the link within 24 hours, then my account is
  verified and the app signs me in and opens the home screen.
- AC-ACC-01-6: Given my account isn't verified, when I try to sign in, then I'm asked to verify and can re-send the
  email; given the link is older than 24 hours, then I'm offered a new one.
- AC-ACC-01-2: Given the password is 7 characters, or is on the common-password list, when I submit, then I see
  the rule that failed and no request is sent for the short one / no account is created for the common one.
- AC-ACC-01-3: Given `Ana@Example.com` is registered, when I register `ana@example.com`, then I'm told the email is
  in use and offered sign-in and password reset.
- AC-ACC-01-4: Given I'm offline, when I submit, then I'm told a connection is required and my input is kept.

**ACC-02 Initial preferences**
- AC-ACC-02-1: Given the device region is US, when the form opens, then lb and in are preselected; given it is CO,
  then kg and cm.
- AC-ACC-02-2: Given the device language is Spanish, when the form opens, then Spanish is preselected; given
  French, then English.

**ACC-03 Sign in and out**
- AC-ACC-03-1: Given valid credentials, when I sign in, then my data downloads and the home screen opens.
- AC-ACC-03-2: Given a wrong password, when I sign in, then I see "email or password is incorrect", with no hint
  which one.
- AC-ACC-03-3: Given 10 failed attempts in 15 minutes, when I try again with the right password, then I'm told to
  wait, and after 15 minutes I can sign in.

**ACC-04 Reset password**
- AC-ACC-04-1: Given any email, registered or not, when I request a reset, then I see the same confirmation.
- AC-ACC-04-2: Given a reset link younger than 1 hour, when I set a valid new password, then it works for sign-in
  and every other device's session is revoked.
- AC-ACC-04-3: Given a used or expired link, when I open it, then I'm offered a new link.

**ACC-05 Change preferences**
- AC-ACC-05-1: Given a set logged as 100 kg, when I switch to lb, then it shows 220.5 lb, and switching back shows
  100 kg (no rounding drift).
- AC-ACC-05-2: When I switch the language to Spanish, then every screen is in Spanish without restarting.

**ACC-06 Offline use after sign-in**
- AC-ACC-06-1: Given I signed in once, when the device is in airplane mode for 60 days, then I can still open the
  app and use all R1 features.
- AC-ACC-06-2: Given my session expired, when I'm online, then the app asks me to sign in again, and my local
  pending changes sync after I do.

**ACC-07 Sign out**
- AC-ACC-07-1: Given no pending changes, when I sign out and confirm, then none of my data remains on the device.
- AC-ACC-07-2: Given pending changes, when I tap sign out, then I'm warned and offered "Sync now", "Sign out
  anyway" and "Cancel".
- AC-ACC-07-3: Given a workout in progress, when I tap sign out, then I'm asked to finish or discard it first.

## Exercise library

**EXER-01 Search and filter**
- AC-EXER-01-1: Given I'm offline, when I search "bench", then matching built-in and custom exercises appear.
- AC-EXER-01-2: When I filter by primary muscle "chest" and equipment "dumbbell", then only exercises matching
  both appear.
- AC-EXER-01-3: Given no results, then I'm offered to create a custom exercise named after my search.

**EXER-02 Exercise details**
- AC-EXER-02-1: When I open a built-in exercise, then I see its name, description, muscles, equipment, tracking
  type, media (if any) and source attribution.
- AC-EXER-02-2: Given media isn't cached and I'm offline, then a placeholder is shown instead of an error.

**EXER-03 Licensed library**
- AC-EXER-03-1: (Inspection) Every built-in exercise has a recorded source and license that allows commercial use.

**EXER-04 Custom exercises**
- AC-EXER-04-1: When I create "Cable Y-raise" with weight + reps, then it appears in my library marked custom, and
  no other user can see it.
- AC-EXER-04-2: Given I already have an active "Cable Y-raise", when I create another with the same name in any
  letter case, then I'm asked for a different name.
- AC-EXER-04-3: Given it was used in a workout, when I edit it, then tracking type and unilateral flag are locked
  and other fields are editable.
- AC-EXER-04-4: When I rename it, then history shows the new name.
- AC-EXER-04-5: When I archive it, then it's gone from the library and pickers, my history and programs still show
  it, and I can restore it from "Archived exercises".

**EXER-05 Personal note**
- AC-EXER-05-1: Given my note "seat 4" on Leg Press and the program note "pause at bottom", when I log Leg Press in
  that programmed workout, then I see "seat 4" followed by "pause at bottom".
- AC-EXER-05-2: Given an empty workout, when I add Leg Press, then I see "seat 4".

## Programs

**PROG-01 Program structure**
- AC-PROG-01-1: When I create a program with 2 weeks, 3 program workouts each and exercises with sets, then the
  structure and order are saved exactly as entered.

**PROG-02 Length**
- AC-PROG-02-1: Given a fixed 4-week program, when I finish or skip its last program workout, then it shows
  "Program complete".
- AC-PROG-02-2: Given a repeating 1-week program, when I finish its last program workout, then the next workout is
  the first one of week 1.

**PROG-03 Planned sets**
- AC-PROG-03-1: Given a weight + reps exercise, when I add a planned set, then I can set type, reps or rep range,
  weight and RPE, all optional except type.
- AC-PROG-03-2: Given a duration exercise, then the targets offered are duration (and RPE), not reps or weight.

**PROG-04 Program note**
- AC-PROG-04-1: When I add the note "pause at bottom" to a planned exercise, then it appears under that exercise in
  workouts started from that program workout.

**PROG-05 Edit structure**
- AC-PROG-05-1: When I drag program workout 3 above program workout 1, then the new order is saved and used for
  "next workout".
- AC-PROG-05-2: Given the next workout is "Pull A", when I delete "Pull A", then the next workout becomes the one
  that followed it.
- AC-PROG-05-3: When I delete a program, then it's gone from my programs, and its past workouts still show the
  program and program workout names.

**PROG-06 Duplicate**
- AC-PROG-06-1: When I duplicate week 1, then a new week 2 is inserted with identical program workouts, exercises,
  sets, targets, notes and rest times, and later weeks shift by one.
- AC-PROG-06-2: When I duplicate "Push A", then a copy is inserted right after it.

**PROG-07 Rest times**
- AC-PROG-07-1: Given the default is on at 120 s and Lateral raise overrides 60 s, when I complete a Bench set, then
  the timer starts at 120 s; for Lateral raise at 60 s.
- AC-PROG-07-2: Given the default is off and no override, when I complete a set, then no timer starts.

**PROG-08 Guide**
- AC-PROG-08-1: Given I have never created a program, when I tap "Create program", then the guide opens.
- AC-PROG-08-2: Given I created one before, then the guide doesn't open, and "Show guide" opens it.

**PROG-09 Active program**
- AC-PROG-09-1: When I activate a program and keep the default start, then the next workout is its first program
  workout.
- AC-PROG-09-2: Given program A is active at "Legs A", when I activate B and later reactivate A and choose
  "continue", then the next workout is "Legs A".
- AC-PROG-09-3: Given I finished "Push A" and then 10 days pass, then the next workout is still "Pull A".
- AC-PROG-09-4: Given the next workout is "Pull A", when I start and finish "Legs A" instead, then the next
  workout is the one after "Legs A".

**PROG-10 Skip**
- AC-PROG-10-1: Given the next workout is "Pull A", when I skip it, then history shows "Skipped: Pull A" with
  today's date, and the next workout is "Legs A".
- AC-PROG-10-2: When I delete that skipped entry, then the next workout stays "Legs A".

## Workout logging

**LOG-01 Start programmed workout**
- AC-LOG-01-1: When I tap Start on the next workout, then a workout opens with its exercises and a start time.
- AC-LOG-01-2: Given a workout in progress, when I start another, then I'm offered "Resume it" or "Discard it and
  start this one".

**LOG-02 Empty workout**
- AC-LOG-02-1: When I start an empty workout on 16 Dec 2026, then it's named "Workout 16 Dec 2026" (localized),
  has no exercises and no program link.

**LOG-03 Copy from program**
- AC-LOG-03-1: When I start "Push A", then every planned exercise, set, target, rest time and note is present and
  sets are pre-filled with targets.
- AC-LOG-03-2: Given "Push A" is in progress, when I edit "Push A" in the program, then the running workout doesn't
  change.

**LOG-04 Log a set**
- AC-LOG-04-1: Given a pre-filled set of 80 kg × 8, when I tap done, then it's saved as done with those values.
- AC-LOG-04-2: Given reps is empty on a weight + reps exercise, when I tap done, then the set is not done and the
  reps field is highlighted.
- AC-LOG-04-3: Given a bodyweight + reps exercise, when I enter −20 kg, then it's saved as assisted; given a weight
  + reps exercise, a negative weight is rejected.
- AC-LOG-04-4: When I set type "drop set", tick "to failure" and RPE 9.5, then all three are saved.

**LOG-05 Unilateral**
- AC-LOG-05-1: Given both sides empty, when I enter 10 on the left, then the right shows 10.
- AC-LOG-05-2: When I then change the right to 8 and mark done, then the set is saved as L10 / R8.

**LOG-06 Edit during workout**
- AC-LOG-06-1: When I add an exercise, reorder exercises, add a set and delete a set, then the workout reflects all
  of it and the program is unchanged.
- AC-LOG-06-2: Given Bench with 2 done sets, when I replace it with Dumbbell press (same tracking type), then the
  done sets are kept under Dumbbell press.
- AC-LOG-06-3: Given Plank (duration), when I replace Bench with Plank, then I'm warned the done sets will be removed.
- AC-LOG-06-4: When I edit a done set's weight, then the new value is saved and PR badges are recalculated.

**LOG-07 Previous performance**
- AC-LOG-07-1: Given my last workout with Bench had 80×8 and 80×7, when I log Bench, then set 1 shows "80 × 8" and
  set 2 "80 × 7" as previous.
- AC-LOG-07-2: Given I've never done the exercise, then no previous values are shown.

**LOG-08 Notes**
- AC-LOG-08-1: When I write a workout note and a note on Squat, then both are saved with the workout and shown in history.

**LOG-09 Persistence and recovery**
- AC-LOG-09-1: Given 5 done sets, when the app is force-closed and reopened, then the workout opens with all 5 done
  sets and the original start time.
- AC-LOG-09-2: Given a workout in progress, when the device reboots, then the same holds.

**LOG-15 Auto-finish**
- AC-LOG-15-1: Given default settings and a workout whose last set was done at 19:05, when I open the app the next
  morning, then the workout is already in history as finished at 19:05 and I see a notice and its summary.
- AC-LOG-15-2: Given the auto-finish period is set to 4 hours, when 4 hours pass, then the workout is finished.
- AC-LOG-15-3: Given auto-finish is off, when I open the app 2 days later, then the workout is still in progress.
- AC-LOG-15-4: Given a forgotten workout with no done sets, when it reaches the period, then it is discarded and I'm told.

**LOG-10 Finish or discard**
- AC-LOG-10-1: Given 12 done and 3 not-done sets, when I tap Finish, then I'm told 3 sets aren't done; when I
  confirm, then only the 12 done sets are saved.
- AC-LOG-10-2: Given no done sets, when I tap Finish, then I'm offered to discard instead.
- AC-LOG-10-3: When I discard and confirm, then the workout is deleted and the next workout is unchanged.

**LOG-11 Timing**
- AC-LOG-11-1: Given I started at 18:00 and finished at 19:05 Bogotá time, then history shows 18:00, 19:05 and 1 h 5 min.
- AC-LOG-11-2: Given that workout, when I later view it in another time zone, then it still shows 18:00–19:05.

**LOG-12 History**
- AC-LOG-12-1: Then history lists finished workouts and skipped entries, newest first, with date, name, duration,
  volume and PR count.

**LOG-13 Edit history**
- AC-LOG-13-1: Given a finished workout with my Bench PR, when I lower that set's weight, then the PR moves to the
  next best set.
- AC-LOG-13-2: When I delete a finished workout and confirm, then it's gone from history and records are recalculated.

**LOG-14 Summary**
- AC-LOG-14-1: When I finish a workout, then I see its duration, total volume, number of done sets and each PR hit.

## Rest timer

**TIMER-01 Automatic start**
- AC-TIMER-01-1: Given a rest time of 90 s applies, when I mark a set done, then a 90 s timer starts and an ongoing
  notification shows it.
- AC-TIMER-01-2: Given a timer is running, when I mark another set done, then the timer restarts with that set's rest time.

**TIMER-02 Manual start**
- AC-TIMER-02-1: Given no rest time applies, when I tap the timer button and choose 75 s, then a 75 s timer starts.

**TIMER-03 Controls**
- AC-TIMER-03-1: Given 60 s left, when I pause for 30 s and resume, then 60 s are left.
- AC-TIMER-03-2: When I tap +15 s, then 15 s are added; when I tap skip, then the timer stops without an alert.

**TIMER-04 Alert**
- AC-TIMER-04-1: Given notification permission is granted and the screen is locked, when the timer reaches zero,
  then the device plays the alert and/or vibrates according to its settings.
- AC-TIMER-04-2: Given permission was denied, when a timer starts, then the app explains that background alerts
  need the permission.
- AC-TIMER-04-3: When I finish or discard the workout, then the timer stops and its notification disappears.

## Records

**STAT-01 Records per exercise**
- AC-STAT-01-1: Given counted Bench sets 100×5, 90×8 and a warm-up 110×1, then max weight is 100 kg, the 5-rep PR is
  100 kg, the 8-rep PR is 90 kg, and the warm-up is ignored.
- AC-STAT-01-2: Given 100×5, then e1RM is 116.7 kg (100 × (1 + 5/30)); given 60×15, then it doesn't contribute to e1RM.
- AC-STAT-01-3: Given Bench sets 100×5 and 90×8 in one workout, then that session's volume is 1220 kg.
- AC-STAT-01-4: Given a unilateral set of 20 kg L10/R8, then volume counts 360 kg and the rep PR is for 8 reps.
- AC-STAT-01-5: Given a duration exercise, then the records tab explains that it has no PRs.

**STAT-02 PR badge**
- AC-STAT-02-1: Given my best 6-rep Bench is 95 kg, when I complete a working set of 100×6, then it is marked as a
  6-rep PR and an e1RM PR.
- AC-STAT-02-2: Given my best is 100×6, when I complete 100×6 again, then no PR is shown (ties don't count).
- AC-STAT-02-3: When I complete a warm-up heavier than my max, then no PR is shown.

## Synchronization

**SYNC-01 Offline operation**
- AC-SYNC-01-1: Given airplane mode, then I can create a program, start, log and finish a workout, skip a workout,
  create a custom exercise and change preferences.

**SYNC-02 Automatic sync**
- AC-SYNC-02-1: Given pending changes, when connectivity returns with the app open, then they reach the server
  within 30 s and status shows "synced".
- AC-SYNC-02-2: Given an upload whose response was lost, when it's retried, then the server has exactly one copy.
- AC-SYNC-02-3: Given a change made on another device, when this device syncs, then the change appears here.
- AC-SYNC-02-4: Given a workout in progress, when sync runs, then the in-progress workout is not uploaded.

**SYNC-03 Conflicts**
- AC-SYNC-03-1: Given "PPL" was changed on the server after my offline edit started, when I sync, then the server
  version stays as "PPL" and mine appears as "PPL (conflict copy)" with a notice.
- AC-SYNC-03-2: Given the same finished workout was edited on two devices, when both sync, then the later-arriving
  edit is kept and the other is recorded in the sync log.
- AC-SYNC-03-3: Given a program deleted on one device and edited on another, when both sync, then the program exists
  with the edit.

**SYNC-04 Status and retry**
- AC-SYNC-04-1: Given the server is unreachable, when a sync fails, then status shows "failed" and retries happen
  automatically with growing delays.
- AC-SYNC-04-2: When I tap "Sync now" while online, then a sync runs immediately.
