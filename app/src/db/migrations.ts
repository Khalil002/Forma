/**
 * Device migrations, applied in order at startup. `PRAGMA user_version` records the last one applied.
 * Never edit a released migration; add a new one.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    weight_unit TEXT NOT NULL CHECK (weight_unit IN ('kg','lb')),
    length_unit TEXT NOT NULL CHECK (length_unit IN ('cm','in')),
    language TEXT NOT NULL CHECK (language IN ('en','es')),
    auto_finish_hours INTEGER CHECK (auto_finish_hours IS NULL OR auto_finish_hours BETWEEN 1 AND 72),
    program_guide_seen INTEGER NOT NULL DEFAULT 0,
    onboarded INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE exercise (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('built_in','custom')),
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    search_key TEXT NOT NULL,
    tracking_type TEXT NOT NULL CHECK (tracking_type IN ('weight_reps','bodyweight_reps','duration','distance_duration')),
    unilateral INTEGER NOT NULL DEFAULT 0,
    primary_muscle TEXT NOT NULL,
    secondary_muscles TEXT NOT NULL DEFAULT '[]',
    equipment TEXT NOT NULL,
    category TEXT,
    description TEXT,
    images TEXT NOT NULL DEFAULT '[]',
    archived_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX ix_exercise_kind_archived ON exercise (kind, archived_at);
  CREATE UNIQUE INDEX uq_exercise_custom_name ON exercise (search_key) WHERE kind = 'custom' AND archived_at IS NULL;
  CREATE TABLE exercise_note (
    exercise_id TEXT PRIMARY KEY,
    note TEXT NOT NULL CHECK (length(note) <= 1000),
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE program (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    repeating INTEGER NOT NULL,
    default_rest_on INTEGER NOT NULL,
    default_rest_s INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE program_week (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES program(id) ON DELETE CASCADE,
    position INTEGER NOT NULL
  );
  CREATE INDEX ix_program_week ON program_week (program_id, position);
  CREATE TABLE program_workout (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES program(id) ON DELETE CASCADE,
    week_id TEXT NOT NULL REFERENCES program_week(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL
  );
  CREATE INDEX ix_program_workout ON program_workout (week_id, position);
  CREATE TABLE planned_exercise (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES program(id) ON DELETE CASCADE,
    program_workout_id TEXT NOT NULL REFERENCES program_workout(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    rest_override_s INTEGER,
    note TEXT
  );
  CREATE INDEX ix_planned_exercise ON planned_exercise (program_workout_id, position);
  CREATE TABLE planned_set (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES program(id) ON DELETE CASCADE,
    planned_exercise_id TEXT NOT NULL REFERENCES planned_exercise(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    set_type TEXT NOT NULL CHECK (set_type IN ('warm_up','working','drop')),
    target_reps_min INTEGER,
    target_reps_max INTEGER,
    target_weight_g INTEGER,
    target_rpe REAL,
    target_duration_s INTEGER,
    target_distance_cm INTEGER
  );
  CREATE INDEX ix_planned_set ON planned_set (planned_exercise_id, position);
  CREATE TABLE training_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    active_program_id TEXT
  );
  CREATE TABLE program_position (
    program_id TEXT PRIMARY KEY REFERENCES program(id) ON DELETE CASCADE,
    next_program_workout_id TEXT,
    next_index INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE skipped_entry (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL,
    program_workout_id TEXT NOT NULL,
    program_name TEXT NOT NULL,
    program_workout_name TEXT NOT NULL,
    skipped_at INTEGER NOT NULL
  );
  CREATE INDEX ix_skipped_entry_history ON skipped_entry (skipped_at);
  CREATE TABLE workout (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('in_progress','finished')),
    name TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    last_activity_at INTEGER NOT NULL,
    utc_offset_minutes INTEGER NOT NULL,
    auto_finished INTEGER NOT NULL DEFAULT 0,
    note TEXT,
    program_id TEXT,
    program_workout_id TEXT,
    program_name_snapshot TEXT,
    default_rest_s INTEGER,
    CHECK ((status = 'finished') = (finished_at IS NOT NULL))
  );
  CREATE UNIQUE INDEX uq_workout_in_progress ON workout (status) WHERE status = 'in_progress';
  CREATE INDEX ix_workout_history ON workout (status, started_at);
  CREATE TABLE workout_exercise (
    id TEXT PRIMARY KEY,
    workout_id TEXT NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    planned_exercise_id TEXT,
    program_note TEXT,
    note TEXT,
    rest_s INTEGER,
    started_at INTEGER NOT NULL
  );
  CREATE INDEX ix_workout_exercise_workout ON workout_exercise (workout_id, position);
  CREATE INDEX ix_workout_exercise_exercise ON workout_exercise (exercise_id, started_at);
  CREATE TABLE workout_set (
    id TEXT PRIMARY KEY,
    workout_id TEXT NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
    workout_exercise_id TEXT NOT NULL REFERENCES workout_exercise(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    set_type TEXT NOT NULL CHECK (set_type IN ('warm_up','working','drop')),
    done INTEGER NOT NULL DEFAULT 0,
    done_at INTEGER,
    to_failure INTEGER NOT NULL DEFAULT 0,
    rpe REAL,
    weight_g INTEGER,
    reps INTEGER,
    reps_left INTEGER,
    reps_right INTEGER,
    duration_s INTEGER,
    duration_left_s INTEGER,
    duration_right_s INTEGER,
    distance_cm INTEGER,
    target_reps_min INTEGER,
    target_reps_max INTEGER,
    target_weight_g INTEGER,
    target_rpe REAL,
    target_duration_s INTEGER,
    target_distance_cm INTEGER
  );
  CREATE INDEX ix_workout_set_exercise ON workout_set (workout_exercise_id, position);
  CREATE INDEX ix_workout_set_workout ON workout_set (workout_id);
  CREATE TABLE rest_timer (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    workout_id TEXT NOT NULL,
    duration_s INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('running','paused')),
    ends_at INTEGER,
    remaining_ms INTEGER,
    notification_id TEXT
  );
  CREATE TABLE app_notice (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  INSERT INTO training_state (id, active_program_id) VALUES (1, NULL);
  `,
];
