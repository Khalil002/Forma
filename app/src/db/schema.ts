import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const ts = (name: string) => integer(name, { mode: 'number' });
const bool = (name: string) => integer(name, { mode: 'boolean' });

export const preferences = sqliteTable('preferences', {
  id: integer('id').primaryKey(),
  weightUnit: text('weight_unit', { enum: ['kg', 'lb'] }).notNull(),
  lengthUnit: text('length_unit', { enum: ['cm', 'in'] }).notNull(),
  language: text('language', { enum: ['en', 'es'] }).notNull(),
  autoFinishHours: integer('auto_finish_hours'),
  programGuideSeen: bool('program_guide_seen').notNull(),
  onboarded: bool('onboarded').notNull(),
});

export const exercise = sqliteTable('exercise', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['built_in', 'custom'] }).notNull(),
  name: text('name').notNull(),
  searchKey: text('search_key').notNull(),
  trackingType: text('tracking_type', { enum: ['weight_reps', 'bodyweight_reps', 'duration', 'distance_duration'] }).notNull(),
  unilateral: bool('unilateral').notNull(),
  primaryMuscle: text('primary_muscle').notNull(),
  secondaryMuscles: text('secondary_muscles').notNull(), // JSON array
  equipment: text('equipment').notNull(),
  category: text('category'),
  description: text('description'),
  images: text('images').notNull(), // JSON array of relative paths in the public-domain dataset
  archivedAt: ts('archived_at'),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const exerciseNote = sqliteTable('exercise_note', {
  exerciseId: text('exercise_id').primaryKey(),
  note: text('note').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const program = sqliteTable('program', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  repeating: bool('repeating').notNull(),
  defaultRestOn: bool('default_rest_on').notNull(),
  defaultRestS: integer('default_rest_s'),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const programWeek = sqliteTable('program_week', {
  id: text('id').primaryKey(),
  programId: text('program_id').notNull(),
  position: integer('position').notNull(),
});

export const programWorkout = sqliteTable('program_workout', {
  id: text('id').primaryKey(),
  programId: text('program_id').notNull(),
  weekId: text('week_id').notNull(),
  position: integer('position').notNull(),
  name: text('name').notNull(),
});

export const plannedExercise = sqliteTable('planned_exercise', {
  id: text('id').primaryKey(),
  programId: text('program_id').notNull(),
  programWorkoutId: text('program_workout_id').notNull(),
  exerciseId: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  restOverrideS: integer('rest_override_s'),
  note: text('note'),
});

export const plannedSet = sqliteTable('planned_set', {
  id: text('id').primaryKey(),
  programId: text('program_id').notNull(),
  plannedExerciseId: text('planned_exercise_id').notNull(),
  position: integer('position').notNull(),
  setType: text('set_type', { enum: ['warm_up', 'working', 'drop'] }).notNull(),
  targetRepsMin: integer('target_reps_min'),
  targetRepsMax: integer('target_reps_max'),
  targetWeightG: integer('target_weight_g'),
  targetRpe: real('target_rpe'),
  targetDurationS: integer('target_duration_s'),
  targetDistanceCm: integer('target_distance_cm'),
});

export const trainingState = sqliteTable('training_state', {
  id: integer('id').primaryKey(),
  activeProgramId: text('active_program_id'),
});

export const programPosition = sqliteTable('program_position', {
  programId: text('program_id').primaryKey(),
  nextProgramWorkoutId: text('next_program_workout_id'),
  nextIndex: integer('next_index').notNull(),
  completed: bool('completed').notNull(),
});

export const skippedEntry = sqliteTable('skipped_entry', {
  id: text('id').primaryKey(),
  programId: text('program_id').notNull(),
  programWorkoutId: text('program_workout_id').notNull(),
  programName: text('program_name').notNull(),
  programWorkoutName: text('program_workout_name').notNull(),
  skippedAt: ts('skipped_at').notNull(),
});

export const workout = sqliteTable('workout', {
  id: text('id').primaryKey(),
  status: text('status', { enum: ['in_progress', 'finished'] }).notNull(),
  name: text('name').notNull(),
  startedAt: ts('started_at').notNull(),
  finishedAt: ts('finished_at'),
  lastActivityAt: ts('last_activity_at').notNull(),
  utcOffsetMinutes: integer('utc_offset_minutes').notNull(),
  autoFinished: bool('auto_finished').notNull(),
  note: text('note'),
  programId: text('program_id'),
  programWorkoutId: text('program_workout_id'),
  programNameSnapshot: text('program_name_snapshot'),
  defaultRestS: integer('default_rest_s'),
});

export const workoutExercise = sqliteTable('workout_exercise', {
  id: text('id').primaryKey(),
  workoutId: text('workout_id').notNull(),
  exerciseId: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  plannedExerciseId: text('planned_exercise_id'),
  programNote: text('program_note'),
  note: text('note'),
  restS: integer('rest_s'),
  startedAt: ts('started_at').notNull(),
});

export const workoutSet = sqliteTable('workout_set', {
  id: text('id').primaryKey(),
  workoutId: text('workout_id').notNull(),
  workoutExerciseId: text('workout_exercise_id').notNull(),
  position: integer('position').notNull(),
  setType: text('set_type', { enum: ['warm_up', 'working', 'drop'] }).notNull(),
  done: bool('done').notNull(),
  doneAt: ts('done_at'),
  toFailure: bool('to_failure').notNull(),
  rpe: real('rpe'),
  weightG: integer('weight_g'),
  reps: integer('reps'),
  repsLeft: integer('reps_left'),
  repsRight: integer('reps_right'),
  durationS: integer('duration_s'),
  durationLeftS: integer('duration_left_s'),
  durationRightS: integer('duration_right_s'),
  distanceCm: integer('distance_cm'),
  targetRepsMin: integer('target_reps_min'),
  targetRepsMax: integer('target_reps_max'),
  targetWeightG: integer('target_weight_g'),
  targetRpe: real('target_rpe'),
  targetDurationS: integer('target_duration_s'),
  targetDistanceCm: integer('target_distance_cm'),
});

export const restTimer = sqliteTable('rest_timer', {
  id: integer('id').primaryKey(),
  workoutId: text('workout_id').notNull(),
  durationS: integer('duration_s').notNull(),
  status: text('status', { enum: ['running', 'paused'] }).notNull(),
  endsAt: ts('ends_at'),
  remainingMs: integer('remaining_ms'),
  notificationId: text('notification_id'),
});

export const appNotice = sqliteTable('app_notice', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  payload: text('payload').notNull(),
  createdAt: ts('created_at').notNull(),
});
