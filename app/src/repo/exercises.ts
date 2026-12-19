import { and, asc, eq, isNull, like, or, sql } from 'drizzle-orm';
import dataset from '../data/exercises.json';
import { db, sqlite } from '../db/client';
import { notifyChange } from '../db/events';
import { newId, searchKey } from '../db/ids';
import { exercise, exerciseNote, plannedExercise, workoutExercise } from '../db/schema';
import type { TrackingType } from '../domain';

export type Exercise = typeof exercise.$inferSelect;

interface DatasetExercise {
  id: string;
  name: string;
  trackingType: TrackingType;
  unilateral: boolean;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  category: string;
  instructions: string;
  images: string[];
}

/** Public-domain dataset (free-exercise-db, Unlicense). Images are served from its repository. */
export const IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

/** Imports built-in exercises that are not on the device yet. Safe to run at every start. */
export function seedBuiltIns(): number {
  const existing = sqlite.getFirstSync<{ n: number }>("SELECT count(*) AS n FROM exercise WHERE kind = 'built_in'")?.n ?? 0;
  const rows = dataset as DatasetExercise[];
  if (existing >= rows.length) return 0;
  const now = Date.now();
  const stmt = sqlite.prepareSync(
    `INSERT OR IGNORE INTO exercise (id, kind, name, search_key, tracking_type, unilateral, primary_muscle,
      secondary_muscles, equipment, category, description, images, created_at, updated_at)
     VALUES (?, 'built_in', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  try {
    sqlite.withTransactionSync(() => {
      for (const e of rows) {
        stmt.executeSync([
          e.id, e.name, searchKey(e.name), e.trackingType, e.unilateral ? 1 : 0, e.primaryMuscle,
          JSON.stringify(e.secondaryMuscles), e.equipment, e.category, e.instructions, JSON.stringify(e.images), now, now,
        ]);
      }
    });
  } finally {
    stmt.finalizeSync();
  }
  return rows.length - existing;
}

export interface ExerciseFilter {
  query?: string;
  muscle?: string | null;
  equipment?: string | null;
  archived?: boolean;
}

/** EXER-01: search by name, filter by primary muscle and equipment. Archived custom exercises are hidden (BR-EX-02). */
export function listExercises(f: ExerciseFilter = {}): Exercise[] {
  const conds = [f.archived ? sql`${exercise.archivedAt} IS NOT NULL` : isNull(exercise.archivedAt)];
  if (f.query && f.query.trim()) conds.push(like(exercise.searchKey, `%${searchKey(f.query)}%`));
  if (f.muscle) conds.push(eq(exercise.primaryMuscle, f.muscle));
  if (f.equipment) conds.push(eq(exercise.equipment, f.equipment));
  return db.select().from(exercise).where(and(...conds)).orderBy(asc(exercise.searchKey)).limit(400).all();
}

export function getExercise(id: string): Exercise | undefined {
  return db.select().from(exercise).where(eq(exercise.id, id)).get();
}

export function getExercises(ids: string[]): Map<string, Exercise> {
  const map = new Map<string, Exercise>();
  if (ids.length === 0) return map;
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 500) {
    const chunk = unique.slice(i, i + 500);
    db.select().from(exercise).where(or(...chunk.map((id) => eq(exercise.id, id)))).all().forEach((e) => map.set(e.id, e));
  }
  return map;
}

export function imageUrls(e: Exercise): string[] {
  try {
    return (JSON.parse(e.images) as string[]).map((p) => IMAGE_BASE + p);
  } catch {
    return [];
  }
}

export interface CustomExerciseInput {
  name: string;
  trackingType: TrackingType;
  unilateral: boolean;
  primaryMuscle: string;
  equipment: string;
  description?: string | null;
}

export class ExerciseError extends Error {
  constructor(public code: 'name_taken' | 'name_invalid' | 'locked_after_use') {
    super(code);
  }
}

function assertNameFree(name: string, exceptId?: string) {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80) throw new ExerciseError('name_invalid');
  const clash = db.select({ id: exercise.id }).from(exercise)
    .where(and(eq(exercise.kind, 'custom'), isNull(exercise.archivedAt), eq(exercise.searchKey, searchKey(trimmed)))).all()
    .filter((r) => r.id !== exceptId);
  if (clash.length > 0) throw new ExerciseError('name_taken');
}

/** EXER-04, BR-EX-05. */
export function createCustomExercise(input: CustomExerciseInput): string {
  assertNameFree(input.name);
  const id = newId();
  const now = Date.now();
  const unilateral = input.trackingType === 'distance_duration' ? false : input.unilateral;
  db.insert(exercise).values({
    id, kind: 'custom', name: input.name.trim(), searchKey: searchKey(input.name), trackingType: input.trackingType,
    unilateral, primaryMuscle: input.primaryMuscle, secondaryMuscles: '[]', equipment: input.equipment,
    category: null, description: input.description ?? null, images: '[]', archivedAt: null, createdAt: now, updatedAt: now,
  }).run();
  notifyChange();
  return id;
}

/** BR-EX-01: tracking type and unilateral flag are locked once the exercise appears in a workout. */
export function isUsedInWorkouts(exerciseId: string): boolean {
  return !!db.select({ id: workoutExercise.id }).from(workoutExercise).where(eq(workoutExercise.exerciseId, exerciseId)).get();
}

export function isUsedInPrograms(exerciseId: string): boolean {
  return !!db.select({ id: plannedExercise.id }).from(plannedExercise).where(eq(plannedExercise.exerciseId, exerciseId)).get();
}

export function updateCustomExercise(id: string, input: CustomExerciseInput) {
  const current = getExercise(id);
  if (!current || current.kind !== 'custom') return;
  assertNameFree(input.name, id);
  const locked = isUsedInWorkouts(id);
  if (locked && (current.trackingType !== input.trackingType || current.unilateral !== input.unilateral)) {
    throw new ExerciseError('locked_after_use');
  }
  db.update(exercise).set({
    name: input.name.trim(), searchKey: searchKey(input.name), trackingType: input.trackingType,
    unilateral: input.trackingType === 'distance_duration' ? false : input.unilateral,
    primaryMuscle: input.primaryMuscle, equipment: input.equipment, description: input.description ?? null,
    updatedAt: Date.now(),
  }).where(eq(exercise.id, id)).run();
  notifyChange();
}

/** BR-EX-02: archive hides it from the library but keeps history; restore brings it back. */
export function setArchived(id: string, archived: boolean) {
  const current = getExercise(id);
  if (!current || current.kind !== 'custom') return;
  if (!archived) assertNameFree(current.name, id);
  db.update(exercise).set({ archivedAt: archived ? Date.now() : null, updatedAt: Date.now() }).where(eq(exercise.id, id)).run();
  notifyChange();
}

/** EXER-05: personal note, private to the user. */
export function getNote(exerciseId: string): string {
  return db.select().from(exerciseNote).where(eq(exerciseNote.exerciseId, exerciseId)).get()?.note ?? '';
}

export function setNote(exerciseId: string, note: string) {
  const text = note.slice(0, 1000);
  if (text.trim() === '') db.delete(exerciseNote).where(eq(exerciseNote.exerciseId, exerciseId)).run();
  else {
    db.insert(exerciseNote).values({ exerciseId, note: text, updatedAt: Date.now() })
      .onConflictDoUpdate({ target: exerciseNote.exerciseId, set: { note: text, updatedAt: Date.now() } }).run();
  }
  notifyChange();
}

export const MUSCLES = ['abdominals', 'abductors', 'adductors', 'biceps', 'calves', 'chest', 'forearms', 'glutes', 'hamstrings', 'lats', 'lower_back', 'middle_back', 'neck', 'quadriceps', 'shoulders', 'traps', 'triceps', 'other'] as const;
export const EQUIPMENT = ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebell', 'body_weight', 'band', 'ez_bar', 'medicine_ball', 'exercise_ball', 'foam_roll', 'other', 'none'] as const;
