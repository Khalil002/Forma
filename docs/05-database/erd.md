# Forma: Entity–relationship diagrams

Entity–relationship diagrams of the server PostgreSQL schema. The column-level specification is in
[schema.md](schema.md); the executable DDL is [migrations/V1__baseline.sql](migrations/V1__baseline.sql).

**Notation.** Solid lines are foreign keys. Dashed lines are **weak references**: an ID column with no foreign key,
which may point to a row that no longer exists (INV-SYNC-04, BR-PROG-08). `PK`, `FK` and `UK` mark primary,
foreign and unique keys. Member tables of an aggregate reference their parent with a composite key that also
carries the root ID and `user_id` (schema.md §3.1); the diagrams draw it as one relationship.

---

## 1. R1 overview

All 35 R1 tables and their relationships, without columns.

```mermaid
erDiagram
    app_user ||--o{ user_consent : "accepts"
    app_user ||--o| sign_in_throttle : "throttled by"
    app_user ||--o{ email_verification_token : "verifies with"
    app_user ||--o{ password_reset_token : "resets with"
    app_user ||--o{ registration_ticket : "registers with"
    app_user ||--o{ device : "signs in on"
    device ||--o{ auth_session : "holds"
    auth_session ||--o{ refresh_token : "rotates"
    app_user ||--o{ idempotency_record : "makes"
    app_user ||--|| preferences : "configures"

    muscle ||--o{ exercise : "primary muscle of"
    exercise_source ||--o{ exercise : "provides built-in"
    exercise_source ||--o{ exercise_media : "licenses"
    app_user |o--o{ exercise : "owns custom"
    exercise ||--o{ exercise_translation : "named in"
    exercise ||--o{ exercise_secondary_muscle : "also works"
    muscle ||--o{ exercise_secondary_muscle : "worked by"
    exercise ||--o{ exercise_equipment : "uses"
    equipment ||--o{ exercise_equipment : "used by"
    exercise ||--o{ exercise_media : "illustrated by"
    app_user ||--o{ exercise_note : "writes"
    exercise ||--o{ exercise_note : "noted in"

    app_user ||--o{ program : "owns"
    program ||--|{ program_week : "has"
    program_week ||--o{ program_workout : "has"
    program_workout ||--o{ planned_exercise : "has"
    planned_exercise ||--o{ planned_set : "has"
    exercise ||--o{ planned_exercise : "planned as"
    app_user ||--o| training_state : "follows"
    training_state ||--o{ program_position : "remembers"
    program |o..o{ program_position : "weak: position in"
    app_user ||--o{ skipped_entry : "skipped"
    program_workout |o..o{ skipped_entry : "weak: skipped"

    app_user ||--o{ workout : "performs"
    workout ||--o{ workout_exercise : "contains"
    workout_exercise ||--o{ workout_set : "contains"
    exercise ||--o{ workout_exercise : "performed as"
    program_workout |o..o{ workout : "weak: started from"
    planned_exercise |o..o{ workout_exercise : "weak: copied from"

    app_user ||--|| user_sync_state : "sequenced by"
    app_user ||--o{ sync_change : "changes"
    app_user ||--o{ sync_batch : "pushes"
    app_user ||--o{ sync_log : "loses versions to"
```

`preferences` and `user_sync_state` are created with the account, so they are drawn as exactly one per user;
`training_state` is created on first activation.

---

## 2. Identity, account and synchronization

```mermaid
erDiagram
    app_user {
        uuid id PK
        text email UK "unique on lower(email)"
        text pending_email
        timestamptz email_verified_at
        text password_hash
        timestamptz password_changed_at
        text status "unverified, active"
        timestamptz created_at
        timestamptz updated_at
    }
    user_consent {
        uuid user_id PK, FK
        text document PK
        text document_version PK
        timestamptz accepted_at
    }
    sign_in_throttle {
        uuid user_id PK, FK
        integer failed_attempts
        timestamptz window_started_at
        timestamptz locked_until
    }
    email_verification_token {
        uuid id PK
        uuid user_id FK
        text purpose "registration, email_change"
        text email
        bytea token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz invalidated_at
    }
    password_reset_token {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK
        timestamptz expires_at
        timestamptz used_at
    }
    registration_ticket {
        uuid id PK "registrationId"
        uuid user_id FK
        uuid device_id
        bytea ticket_hash UK
        timestamptz expires_at
        timestamptz used_at
    }
    device {
        uuid user_id PK, FK
        uuid id PK
        text platform "android, web"
        text name
        text app_version
        bigint last_ack_seq
        timestamptz last_seen_at
    }
    auth_session {
        uuid id PK
        uuid user_id FK
        uuid device_id FK
        timestamptz last_refreshed_at
        timestamptz expires_at
        timestamptz revoked_at
        text revoke_reason
    }
    refresh_token {
        uuid id PK
        uuid session_id FK
        uuid user_id FK
        bytea token_hash UK
        timestamptz issued_at
        timestamptz used_at
        uuid replaced_by_id FK
    }
    idempotency_record {
        text operation PK
        uuid idempotency_key PK
        uuid user_id FK
        bytea subject_hash
        bytea request_hash
        smallint response_status
        jsonb response_body
    }
    preferences {
        uuid id PK "UUIDv5"
        uuid user_id FK, UK
        text weight_unit "kg, lb"
        text length_unit "cm, in"
        text language "en, es"
        smallint auto_finish_hours "NULL = off"
        boolean program_guide_seen
        bigint version
    }
    user_sync_state {
        uuid user_id PK, FK
        bigint last_seq
        bigint purge_horizon_seq
        uuid epoch
    }
    sync_change {
        text unit_type PK
        uuid unit_id PK
        uuid user_id FK
        bigint seq UK "unique with user_id"
        boolean deleted "tombstone"
        uuid last_change_id
        timestamptz changed_at
    }
    sync_batch {
        uuid user_id PK, FK
        uuid batch_id PK
        uuid device_id
        bytea request_hash
        jsonb response
        timestamptz created_at
    }
    sync_log {
        uuid id PK
        uuid user_id FK
        text unit_type
        uuid unit_id
        text reason "replaced, rejected"
        jsonb snapshot
        bigint server_version
        bigint new_version
        text error_code
        timestamptz created_at
    }

    app_user ||--o{ user_consent : "accepts"
    app_user ||--o| sign_in_throttle : "throttled by"
    app_user ||--o{ email_verification_token : "verifies with"
    app_user ||--o{ password_reset_token : "resets with"
    app_user ||--o{ registration_ticket : "registers with"
    app_user ||--o{ device : "signs in on"
    device ||--o{ auth_session : "holds"
    auth_session ||--o{ refresh_token : "rotates"
    refresh_token |o--o| refresh_token : "replaced by"
    app_user ||--o{ idempotency_record : "makes"
    app_user ||--|| preferences : "configures"
    app_user ||--|| user_sync_state : "sequenced by"
    app_user ||--o{ sync_change : "changes"
    app_user ||--o{ sync_batch : "pushes"
    app_user ||--o{ sync_log : "loses versions to"
```

---

## 3. Exercise library

```mermaid
erDiagram
    muscle {
        text code PK
        text body_region
        smallint display_order
        text label_en
        text label_es
    }
    equipment {
        text code PK
        smallint display_order
        text label_en
        text label_es
    }
    exercise_source {
        text code PK
        text name
        text license_spdx
        text license_url
        text attribution_text
        boolean commercial_use_allowed "must be true"
        boolean share_alike
        date license_reviewed_on
    }
    exercise {
        uuid id PK
        text kind "built_in, custom"
        uuid user_id FK "custom only"
        text name "custom only"
        text description "custom only"
        text tracking_type
        boolean unilateral
        text primary_muscle FK
        timestamptz archived_at
        bigint version "custom: sync version"
        bigint catalog_seq UK "built-in: feed position"
        text slug UK "built-in"
        text source_code FK "built-in"
        text source_record_id "built-in"
        text source_url "built-in"
    }
    exercise_translation {
        uuid exercise_id PK, FK
        text locale PK "en, es"
        text name "trigram index"
        text description
        text origin "source, forma"
    }
    exercise_secondary_muscle {
        uuid exercise_id PK, FK
        text muscle PK, FK
    }
    exercise_equipment {
        uuid exercise_id PK, FK
        text equipment PK, FK
    }
    exercise_media {
        uuid id PK
        uuid exercise_id FK
        smallint position
        text media_type "image, video"
        text object_key UK
        text source_code FK
        text author
        text attribution_text
    }
    exercise_note {
        uuid id PK "UUIDv5"
        uuid user_id FK
        uuid exercise_id FK
        text body
        bigint version
    }
    app_user {
        uuid id PK
    }

    app_user |o--o{ exercise : "owns custom"
    muscle ||--o{ exercise : "primary muscle of"
    exercise_source |o--o{ exercise : "provides built-in"
    exercise ||--o{ exercise_translation : "named in"
    exercise ||--o{ exercise_secondary_muscle : "also works"
    muscle ||--o{ exercise_secondary_muscle : "worked by"
    exercise ||--o{ exercise_equipment : "uses"
    equipment ||--o{ exercise_equipment : "used by"
    exercise ||--o{ exercise_media : "illustrated by"
    exercise_source ||--o{ exercise_media : "licenses"
    app_user ||--o{ exercise_note : "writes"
    exercise ||--o{ exercise_note : "noted in"
```

---

## 4. Programs and program progress

```mermaid
erDiagram
    program {
        uuid id PK
        uuid user_id FK
        text name
        text description
        text length_type "fixed, repeating"
        boolean default_rest_enabled
        integer default_rest_seconds
        text origin "created, conflict_copy"
        uuid conflict_of_program_id "weak"
        bigint version
    }
    program_week {
        uuid id PK
        uuid program_id FK
        uuid user_id FK
        integer position
    }
    program_workout {
        uuid id PK
        uuid week_id FK
        uuid program_id FK
        uuid user_id FK
        integer position
        text name
    }
    planned_exercise {
        uuid id PK
        uuid program_workout_id FK
        uuid program_id FK
        uuid user_id FK
        integer position
        uuid exercise_id FK
        text program_note
        text rest_mode "program_default, custom, off"
        integer rest_seconds
    }
    planned_set {
        uuid id PK
        uuid planned_exercise_id FK
        uuid program_id FK
        uuid user_id FK
        integer position
        text set_type "warm_up, working, drop"
        smallint target_reps_min
        smallint target_reps_max
        numeric target_weight_kg
        numeric target_rpe
        integer target_duration_s
        numeric target_distance_m
    }
    training_state {
        uuid id PK "UUIDv5"
        uuid user_id FK, UK
        uuid active_program_id "weak"
        bigint version
    }
    program_position {
        uuid training_state_id PK, FK
        uuid program_id PK "weak"
        uuid user_id FK
        uuid next_program_workout_id "weak"
        integer next_sequence_index
        text status "at_workout, complete"
    }
    skipped_entry {
        uuid id PK
        uuid user_id FK
        uuid program_id "weak"
        uuid program_workout_id "weak"
        text program_name_snapshot
        text program_workout_name_snapshot
        timestamptz skipped_at
        smallint utc_offset_minutes
        bigint version
    }
    exercise {
        uuid id PK
    }
    app_user {
        uuid id PK
    }

    app_user ||--o{ program : "owns"
    program ||--|{ program_week : "has"
    program_week ||--o{ program_workout : "has"
    program_workout ||--o{ planned_exercise : "has"
    planned_exercise ||--o{ planned_set : "has"
    exercise ||--o{ planned_exercise : "planned as"
    app_user ||--o| training_state : "follows"
    training_state ||--o{ program_position : "remembers"
    program |o..o| training_state : "weak: active"
    program |o..o{ program_position : "weak: position in"
    program_workout |o..o{ program_position : "weak: next"
    app_user ||--o{ skipped_entry : "skipped"
    program_workout |o..o{ skipped_entry : "weak: skipped"
    program |o..o{ program : "weak: conflict copy of"
```

---

## 5. Workout log

```mermaid
erDiagram
    workout {
        uuid id PK
        uuid user_id FK
        text name
        timestamptz started_at
        timestamptz finished_at
        smallint utc_offset_minutes
        boolean auto_finished
        text note
        uuid program_id "weak"
        uuid program_workout_id "weak"
        text program_name_snapshot
        integer default_rest_seconds
        bigint version
    }
    workout_exercise {
        uuid id PK
        uuid workout_id FK
        uuid user_id FK
        timestamptz workout_started_at FK "copy, cascades"
        integer position
        uuid exercise_id FK
        text tracking_type FK "copy, BR-EX-01 lock"
        boolean unilateral FK "copy, BR-EX-01 lock"
        uuid planned_exercise_id "weak"
        text program_note_snapshot
        text note
        integer rest_seconds
    }
    workout_set {
        uuid id PK
        uuid workout_exercise_id FK
        uuid workout_id FK
        uuid user_id FK
        text tracking_type FK
        boolean unilateral FK
        integer position
        text set_type
        boolean to_failure
        numeric rpe
        numeric weight_kg
        smallint reps
        smallint reps_left
        smallint reps_right
        integer duration_s
        integer duration_left_s
        integer duration_right_s
        numeric distance_m
        timestamptz done_at
        smallint target_reps_min
        smallint target_reps_max
        numeric target_weight_kg
        numeric target_rpe
        integer target_duration_s
        numeric target_distance_m
    }
    exercise {
        uuid id PK
        text tracking_type UK
        boolean unilateral UK
    }
    app_user {
        uuid id PK
    }
    program_workout {
        uuid id PK
    }
    planned_exercise {
        uuid id PK
    }

    app_user ||--o{ workout : "performs"
    workout ||--o{ workout_exercise : "contains"
    workout_exercise ||--o{ workout_set : "contains"
    exercise ||--o{ workout_exercise : "performed as"
    program_workout |o..o{ workout : "weak: started from"
    planned_exercise |o..o{ workout_exercise : "weak: copied from"
```

---

## 6. Extensions for R2 to R6

Tables added by later releases (schema.md §6). Existing R1 tables are shown only as anchors.

```mermaid
erDiagram
    app_user {
        uuid id PK
    }
    program {
        uuid id PK
        text origin "R3 adds copied_public, R4 received_from_trainer"
    }
    body_entry {
        uuid id PK
        uuid user_id FK
        date entry_date
        timestamptz recorded_at
        numeric bodyweight_kg
        numeric body_fat_percent
        numeric waist_cm "and 12 more measurements"
        bigint version
    }
    user_profile {
        uuid user_id PK, FK
        text display_name
        text visibility "R5"
    }
    user_role {
        uuid user_id PK, FK
        text role PK "trainer, admin"
        uuid granted_by FK
    }
    public_program {
        uuid id PK
        uuid author_id FK "SET NULL on deletion"
        uuid source_program_id "weak"
        text name
        jsonb content "snapshot"
        text status
        integer copy_count
        integer like_count
    }
    public_program_like {
        uuid public_program_id PK, FK
        uuid user_id PK, FK
        timestamptz liked_at
    }
    public_program_report {
        uuid id PK
        uuid public_program_id FK
        uuid reporter_id FK
        text reason
        text status
    }
    data_export {
        uuid id PK
        uuid user_id FK
        text status
        text object_key
    }
    trainer_application {
        uuid id PK
        uuid user_id FK
        text status
        uuid decided_by FK
    }
    coaching_link {
        uuid id PK
        uuid trainer_id FK
        uuid trainee_id FK "one active per trainee"
        text status
    }
    program_delivery {
        uuid id PK
        uuid trainee_id FK
        uuid trainer_id FK
        uuid coaching_link_id FK
        uuid delivered_program_id "weak"
    }
    admin_audit_log {
        uuid id PK
        uuid actor_id FK
        text action
        text target_type
    }
    follow {
        uuid follower_id PK, FK
        uuid followee_id PK, FK
        text status "requested, accepted"
    }
    plan {
        text code PK
    }
    plan_feature {
        text plan_code PK, FK
        text feature PK
    }
    subscription {
        uuid id PK
        uuid user_id FK
        text plan_code FK
        text status
        timestamptz current_period_end
    }
    entitlement {
        uuid user_id PK, FK
        text feature PK
        text source PK "plan, grant, trial"
        timestamptz valid_until
    }
    billing_event {
        uuid id PK
        text provider_event_id UK
        jsonb payload
    }

    app_user ||--o{ body_entry : "R2 logs"
    app_user ||--o| user_profile : "R3 presents"
    app_user ||--o{ user_role : "R3 has role"
    app_user |o--o{ public_program : "R3 authored"
    program |o..o{ public_program : "R3 weak: published from"
    public_program ||--o{ public_program_like : "R3 liked"
    app_user ||--o{ public_program_like : "R3 likes"
    public_program ||--o{ public_program_report : "R3 reported"
    app_user |o--o{ public_program_report : "R3 reports"
    app_user ||--o{ data_export : "R3 exports"
    app_user ||--o{ trainer_application : "R4 applies"
    app_user ||--o{ coaching_link : "R4 as trainer"
    app_user ||--o{ coaching_link : "R4 as trainee"
    coaching_link |o--o{ program_delivery : "R4 delivers"
    program |o..o{ program_delivery : "R4 weak: delivered copy"
    app_user |o--o{ admin_audit_log : "R4 acts"
    app_user ||--o{ follow : "R5 follows"
    app_user ||--o{ follow : "R5 followed by"
    app_user ||--o{ subscription : "R6 subscribes"
    plan ||--o{ subscription : "R6 sold as"
    plan ||--o{ plan_feature : "R6 includes"
    app_user ||--o{ entitlement : "R6 may use"
```

Progress photos (R2) are not in the server database: they live only in the device database and file storage
([device-schema.md §5](device-schema.md#5-local-only-tables)).
