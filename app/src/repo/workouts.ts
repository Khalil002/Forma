import { and, asc, desc, eq, gt, inArray, lt, ne } from 'drizzle-orm';
import { db } from '../db/client';
import { notifyChange } from '../db/events';
import { newId } from '../db/ids';
import { appNotice, skippedEntry, workout, workoutExercise, workoutSet } from '../db/schema';
import {
  computeRecords, countedSet, prsBeaten, restSecondsFor, shouldAutoFinish, validateDoneSet, volumeG, withSet,
  type CountedSet, type ExerciseRecords, type PrKind, type SetType, type ValueError,
} from '../domain';
import { getExercise, getExercises, getNote, type Exercise } from './exercises';
import { advancePosition, getProgramWorkoutNode } from './programs';

export type Workout = typeof workout.$inferSelect;
export type WorkoutExercise = typeof workoutExercise.$inferSelect;
export type WorkoutSet = typeof workoutSet.$inferSelect;

export interface WorkoutExerciseNode extends WorkoutExercise {
  exercise: Exercise | undefined;
  personalNote: string;
  sets: WorkoutSet[];
}
export interface WorkoutTree extends Workout {
  exercises: WorkoutExerciseNode[];
}

const offsetMinutes = () => -new Date().getTimezoneOffset();

function touch(tx: { update: typeof db.update }, workoutId: string) {
  tx.update(workout).set({ lastActivityAt: Date.now() }).where(eq(workout.id, workoutId)).run();
}

export function getInProgress(): Workout | undefined {
  return db.select().from(workout).where(eq(workout.status, 'in_progress')).get();
}

export function getWorkoutTree(id: string): WorkoutTree | undefined {
  const w = db.select().from(workout).where(eq(workout.id, id)).get();
  if (!w) return undefined;
  const wes = db.select().from(workoutExercise).where(eq(workoutExercise.workoutId, id)).orderBy(asc(workoutExercise.position)).all();
  const sets = db.select().from(workoutSet).where(eq(workoutSet.workoutId, id)).orderBy(asc(workoutSet.position)).all();
  const exMap = getExercises(wes.map((e) => e.exerciseId));
  return {
    ...w,
    exercises: wes.map((we) => ({
      ...we,
      exercise: exMap.get(we.exerciseId),
      personalNote: getNote(we.exerciseId),
      sets: sets.filter((s) => s.workoutExerciseId === we.id),
    })),
  };
}

export class WorkoutInProgressError extends Error {
  constructor(public workoutId: string) {
    super('workout_in_progress');
  }
}

function assertNoneInProgress() {
  const current = getInProgress();
  if (current) throw new WorkoutInProgressError(current.id);
}

/** BR-LOG-09: done sets of the most recent finished workout that contains the exercise, by position. */
export function previousPerformance(exerciseId: string, excludeWorkoutId?: string): WorkoutSet[] {
  const rows = db.select({ weId: workoutExercise.id, startedAt: workout.startedAt })
    .from(workoutExercise).innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .where(and(eq(workoutExercise.exerciseId, exerciseId), eq(workout.status, 'finished'), excludeWorkoutId ? ne(workout.id, excludeWorkoutId) : undefined))
    .orderBy(desc(workout.startedAt)).limit(1).all();
  if (rows.length === 0) return [];
  return db.select().from(workoutSet).where(and(eq(workoutSet.workoutExerciseId, rows[0].weId), eq(workoutSet.done, true))).orderBy(asc(workoutSet.position)).all();
}

/** UC-12, BR-LOG-02/03: copies the program workout into a new workout and pre-fills targets. */
export function startFromProgram(programWorkoutId: string): string {
  assertNoneInProgress();
  const found = getProgramWorkoutNode(programWorkoutId);
  if (!found) throw new Error('program_workout_not_found');
  const { program: p, node } = found;
  const id = newId();
  const now = Date.now();
  db.transaction((tx) => {
    tx.insert(workout).values({
      id, status: 'in_progress', name: node.name, startedAt: now, finishedAt: null, lastActivityAt: now,
      utcOffsetMinutes: offsetMinutes(), autoFinished: false, note: null, programId: p.id, programWorkoutId: node.id,
      programNameSnapshot: p.name, defaultRestS: p.defaultRestOn ? p.defaultRestS : null,
    }).run();
    node.exercises.forEach((pe, i) => {
      const weId = newId();
      tx.insert(workoutExercise).values({
        id: weId, workoutId: id, exerciseId: pe.exerciseId, position: i + 1, plannedExerciseId: pe.id,
        programNote: pe.note, note: null, restS: restSecondsFor(pe.restOverrideS, p.defaultRestOn, p.defaultRestS), startedAt: now,
      }).run();
      const prev = previousPerformance(pe.exerciseId);
      pe.sets.forEach((s, j) => {
        const before = prev[j];
        tx.insert(workoutSet).values({
          id: newId(), workoutId: id, workoutExerciseId: weId, position: j + 1, setType: s.setType, done: false, doneAt: null,
          toFailure: false, rpe: null,
          weightG: s.targetWeightG ?? before?.weightG ?? null,
          reps: s.targetRepsMin ?? before?.reps ?? null,
          repsLeft: pe.exercise?.unilateral ? (s.targetRepsMin ?? before?.repsLeft ?? null) : null,
          repsRight: pe.exercise?.unilateral ? (s.targetRepsMin ?? before?.repsRight ?? null) : null,
          durationS: s.targetDurationS ?? before?.durationS ?? null, durationLeftS: null, durationRightS: null,
          distanceCm: s.targetDistanceCm ?? before?.distanceCm ?? null,
          targetRepsMin: s.targetRepsMin, targetRepsMax: s.targetRepsMax, targetWeightG: s.targetWeightG, targetRpe: s.targetRpe,
          targetDurationS: s.targetDurationS, targetDistanceCm: s.targetDistanceCm,
        }).run();
      });
    });
  });
  notifyChange();
  return id;
}

/** UC-13, BR-LOG-10. */
export function startEmpty(name: string): string {
  assertNoneInProgress();
  const id = newId();
  const now = Date.now();
  db.insert(workout).values({
    id, status: 'in_progress', name, startedAt: now, finishedAt: null, lastActivityAt: now, utcOffsetMinutes: offsetMinutes(),
    autoFinished: false, note: null, programId: null, programWorkoutId: null, programNameSnapshot: null, defaultRestS: null,
  }).run();
  notifyChange();
  return id;
}

function blankSet(workoutId: string, weId: string, position: number, from?: WorkoutSet) {
  return {
    id: newId(), workoutId, workoutExerciseId: weId, position, setType: (from?.setType ?? 'working') as SetType, done: false, doneAt: null,
    toFailure: false, rpe: null, weightG: from?.weightG ?? null, reps: from?.reps ?? null, repsLeft: from?.repsLeft ?? null,
    repsRight: from?.repsRight ?? null, durationS: from?.durationS ?? null, durationLeftS: from?.durationLeftS ?? null,
    durationRightS: from?.durationRightS ?? null, distanceCm: from?.distanceCm ?? null, targetRepsMin: null, targetRepsMax: null,
    targetWeightG: null, targetRpe: null, targetDurationS: null, targetDistanceCm: null,
  };
}

/** LOG-06: exercises added during a workout use the program default rest (BR-PROG-07) and previous values. */
export function addExercises(workoutId: string, exerciseIds: string[]) {
  const w = db.select().from(workout).where(eq(workout.id, workoutId)).get();
  if (!w) return;
  const last = db.select().from(workoutExercise).where(eq(workoutExercise.workoutId, workoutId)).orderBy(desc(workoutExercise.position)).get();
  let pos = last?.position ?? 0;
  db.transaction((tx) => {
    for (const exId of exerciseIds) {
      pos += 1;
      const weId = newId();
      tx.insert(workoutExercise).values({
        id: weId, workoutId, exerciseId: exId, position: pos, plannedExerciseId: null, programNote: null, note: null,
        restS: w.defaultRestS, startedAt: w.startedAt,
      }).run();
      const prev = previousPerformance(exId);
      const count = Math.max(1, Math.min(prev.length, 5));
      for (let i = 0; i < count; i++) tx.insert(workoutSet).values(blankSet(workoutId, weId, i + 1, prev[i])).run();
    }
    touch(tx, workoutId);
  });
  notifyChange();
}

export function removeExercise(weId: string) {
  const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, weId)).get();
  if (!we) return;
  db.transaction((tx) => {
    tx.delete(workoutExercise).where(eq(workoutExercise.id, weId)).run();
    const rest = tx.select().from(workoutExercise).where(eq(workoutExercise.workoutId, we.workoutId)).orderBy(asc(workoutExercise.position)).all();
    rest.forEach((r, i) => tx.update(workoutExercise).set({ position: i + 1 }).where(eq(workoutExercise.id, r.id)).run());
    touch(tx, we.workoutId);
  });
  notifyChange();
}

export function moveExercise(weId: string, dir: -1 | 1) {
  const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, weId)).get();
  if (!we) return;
  const other = db.select().from(workoutExercise)
    .where(and(eq(workoutExercise.workoutId, we.workoutId), dir < 0 ? lt(workoutExercise.position, we.position) : gt(workoutExercise.position, we.position)))
    .orderBy(dir < 0 ? desc(workoutExercise.position) : asc(workoutExercise.position)).get();
  if (!other) return;
  db.transaction((tx) => {
    tx.update(workoutExercise).set({ position: other.position }).where(eq(workoutExercise.id, we.id)).run();
    tx.update(workoutExercise).set({ position: we.position }).where(eq(workoutExercise.id, other.id)).run();
    touch(tx, we.workoutId);
  });
  notifyChange();
}

/** UC-15: done sets are kept only when the new exercise has the same tracking type. */
export function replaceExercise(weId: string, newExerciseId: string) {
  const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, weId)).get();
  const next = getExercise(newExerciseId);
  if (!we || !next) return;
  const current = getExercise(we.exerciseId);
  const keep = current?.trackingType === next.trackingType && current?.unilateral === next.unilateral;
  db.transaction((tx) => {
    tx.update(workoutExercise).set({ exerciseId: newExerciseId, plannedExerciseId: we.plannedExerciseId }).where(eq(workoutExercise.id, weId)).run();
    if (!keep) {
      tx.delete(workoutSet).where(eq(workoutSet.workoutExerciseId, weId)).run();
      tx.insert(workoutSet).values(blankSet(we.workoutId, weId, 1)).run();
    }
    touch(tx, we.workoutId);
  });
  notifyChange();
}

export function replaceKeepsSets(weId: string, newExerciseId: string): boolean {
  const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, weId)).get();
  const current = we && getExercise(we.exerciseId);
  const next = getExercise(newExerciseId);
  return !!current && !!next && current.trackingType === next.trackingType && current.unilateral === next.unilateral;
}

export function addSet(weId: string) {
  const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, weId)).get();
  if (!we) return;
  const last = db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, weId)).orderBy(desc(workoutSet.position)).get();
  db.transaction((tx) => {
    tx.insert(workoutSet).values(blankSet(we.workoutId, weId, (last?.position ?? 0) + 1, last)).run();
    touch(tx, we.workoutId);
  });
  notifyChange();
}

export function removeSet(setId: string) {
  const s = db.select().from(workoutSet).where(eq(workoutSet.id, setId)).get();
  if (!s) return;
  db.transaction((tx) => {
    tx.delete(workoutSet).where(eq(workoutSet.id, setId)).run();
    const rest = tx.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, s.workoutExerciseId)).orderBy(asc(workoutSet.position)).all();
    rest.forEach((r, i) => tx.update(workoutSet).set({ position: i + 1 }).where(eq(workoutSet.id, r.id)).run());
    touch(tx, s.workoutId);
  });
  notifyChange();
}

export type SetPatch = Partial<Pick<WorkoutSet,
  'setType' | 'toFailure' | 'rpe' | 'weightG' | 'reps' | 'repsLeft' | 'repsRight' | 'durationS' | 'durationLeftS' | 'durationRightS' | 'distanceCm'>>;

/** LOG-04/06: edits a set (also a done one); a done set must stay valid (BR-LOG-07). */
export function updateSet(setId: string, patch: SetPatch): ValueError[] {
  const s = db.select().from(workoutSet).where(eq(workoutSet.id, setId)).get();
  if (!s) return [];
  if (s.done) {
    const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, s.workoutExerciseId)).get();
    const ex = we && getExercise(we.exerciseId);
    if (ex) {
      const errors = validateDoneSet(ex, { ...s, ...patch });
      if (errors.length > 0) return errors;
    }
  }
  db.transaction((tx) => {
    tx.update(workoutSet).set(patch).where(eq(workoutSet.id, setId)).run();
    touch(tx, s.workoutId);
  });
  notifyChange();
  return [];
}

export interface ToggleResult {
  errors: ValueError[];
  done: boolean;
  restS: number | null;
  prs: PrKind[];
}

/** UC-14: marks a set done (validating it) or not done; returns the rest time and PRs to show. */
export function toggleDone(setId: string): ToggleResult {
  const s = db.select().from(workoutSet).where(eq(workoutSet.id, setId)).get();
  if (!s) return { errors: [], done: false, restS: null, prs: [] };
  const we = db.select().from(workoutExercise).where(eq(workoutExercise.id, s.workoutExerciseId)).get();
  const ex = we && getExercise(we.exerciseId);
  if (!we || !ex) return { errors: [], done: s.done, restS: null, prs: [] };
  if (s.done) {
    db.transaction((tx) => {
      tx.update(workoutSet).set({ done: false, doneAt: null }).where(eq(workoutSet.id, setId)).run();
      touch(tx, s.workoutId);
    });
    notifyChange();
    return { errors: [], done: false, restS: null, prs: [] };
  }
  const errors = validateDoneSet(ex, { ...s, done: true });
  if (errors.length > 0) return { errors, done: false, restS: null, prs: [] };
  db.transaction((tx) => {
    tx.update(workoutSet).set({ done: true, doneAt: Date.now() }).where(eq(workoutSet.id, setId)).run();
    touch(tx, s.workoutId);
  });
  notifyChange();
  const prs = workoutPrs(s.workoutId).get(setId) ?? [];
  return { errors: [], done: true, restS: we.restS, prs };
}

export function updateWorkoutNote(workoutId: string, note: string) {
  db.update(workout).set({ note: note.slice(0, 1000) || null, lastActivityAt: Date.now() }).where(eq(workout.id, workoutId)).run();
  notifyChange();
}

export function updateWorkoutMeta(workoutId: string, patch: Partial<Pick<Workout, 'name' | 'startedAt' | 'finishedAt'>>) {
  db.update(workout).set(patch).where(eq(workout.id, workoutId)).run();
  notifyChange();
}

export function updateExerciseNote(weId: string, note: string) {
  db.update(workoutExercise).set({ note: note.slice(0, 1000) || null }).where(eq(workoutExercise.id, weId)).run();
  notifyChange();
}

export interface WorkoutSummary {
  workoutId: string;
  durationMs: number;
  volumeG: number;
  doneSets: number;
  prs: { exerciseName: string; kinds: PrKind[]; weightG: number; reps: number }[];
}

/** UC-17, BR-LOG-08, BR-PROG-05: drops undone sets and empty exercises, finishes, advances the program. */
export function finishWorkout(workoutId: string, opts: { auto?: boolean } = {}): WorkoutSummary | null {
  const w = db.select().from(workout).where(eq(workout.id, workoutId)).get();
  if (!w || w.status !== 'in_progress') return null;
  db.transaction((tx) => {
    tx.delete(workoutSet).where(and(eq(workoutSet.workoutId, workoutId), eq(workoutSet.done, false))).run();
    const wes = tx.select().from(workoutExercise).where(eq(workoutExercise.workoutId, workoutId)).orderBy(asc(workoutExercise.position)).all();
    let pos = 0;
    for (const we of wes) {
      const has = tx.select({ id: workoutSet.id }).from(workoutSet).where(eq(workoutSet.workoutExerciseId, we.id)).get();
      if (!has) tx.delete(workoutExercise).where(eq(workoutExercise.id, we.id)).run();
      else tx.update(workoutExercise).set({ position: ++pos }).where(eq(workoutExercise.id, we.id)).run();
    }
    const finishedAt = opts.auto ? w.lastActivityAt : Date.now();
    tx.update(workout).set({ status: 'finished', finishedAt, autoFinished: !!opts.auto }).where(eq(workout.id, workoutId)).run();
    if (w.programId && w.programWorkoutId) advancePosition(tx, w.programId, w.programWorkoutId);
  });
  notifyChange();
  return workoutSummary(workoutId);
}

/** UC-18, BR-LOG-05: permanent; the program position does not change. */
export function discardWorkout(workoutId: string) {
  db.delete(workout).where(eq(workout.id, workoutId)).run();
  notifyChange();
}

export function deleteWorkout(workoutId: string) {
  db.delete(workout).where(eq(workout.id, workoutId)).run();
  notifyChange();
}

export function hasDoneSets(workoutId: string): boolean {
  return !!db.select({ id: workoutSet.id }).from(workoutSet).where(and(eq(workoutSet.workoutId, workoutId), eq(workoutSet.done, true))).get();
}

// ---- Records ----

/** Counted sets of an exercise per finished workout, oldest first, optionally only before a time. */
function sessionsFor(exerciseId: string, ex: Exercise, opts: { beforeStartedAt?: number; excludeWorkoutId?: string } = {}): CountedSet[][] {
  const rows = db.select({ set: workoutSet, workoutId: workout.id, startedAt: workout.startedAt })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(
      eq(workoutExercise.exerciseId, exerciseId), eq(workout.status, 'finished'), eq(workoutSet.done, true),
      opts.beforeStartedAt != null ? lt(workout.startedAt, opts.beforeStartedAt) : undefined,
      opts.excludeWorkoutId ? ne(workout.id, opts.excludeWorkoutId) : undefined,
    ))
    .orderBy(asc(workout.startedAt), asc(workoutSet.position)).all();
  const byWorkout = new Map<string, CountedSet[]>();
  for (const r of rows) {
    const c = countedSet(ex, r.set);
    if (!c) continue;
    const list = byWorkout.get(r.workoutId) ?? [];
    list.push(c);
    byWorkout.set(r.workoutId, list);
  }
  return [...byWorkout.values()];
}

export interface RecordWithSource extends ExerciseRecords {
  sessions: number;
}

/** STAT-01: records derived from current history (BR-PR-08). */
export function exerciseRecords(exerciseId: string): RecordWithSource | null {
  const ex = getExercise(exerciseId);
  if (!ex) return null;
  const sessions = sessionsFor(exerciseId, ex);
  return { ...computeRecords(sessions), sessions: sessions.length };
}

/** BR-PR-09: PR kinds per set of a workout, against earlier workouts and earlier done sets of this one. */
export function workoutPrs(workoutId: string): Map<string, PrKind[]> {
  const tree = getWorkoutTree(workoutId);
  const result = new Map<string, PrKind[]>();
  if (!tree) return result;
  const baselines = new Map<string, ExerciseRecords>();
  const allSets = tree.exercises.flatMap((we) => we.sets.filter((s) => s.done).map((s) => ({ s, we })))
    .sort((a, b) => (a.s.doneAt ?? 0) - (b.s.doneAt ?? 0));
  for (const { s, we } of allSets) {
    if (!we.exercise) continue;
    const c = countedSet(we.exercise, s);
    if (!c) continue;
    let base = baselines.get(we.exerciseId);
    if (!base) {
      base = computeRecords(sessionsFor(we.exerciseId, we.exercise, { beforeStartedAt: tree.startedAt, excludeWorkoutId: tree.id }));
    }
    const kinds = prsBeaten(base, c);
    if (kinds.length > 0) result.set(s.id, kinds);
    baselines.set(we.exerciseId, withSet(base, c));
  }
  return result;
}

export function workoutSummary(workoutId: string): WorkoutSummary | null {
  const tree = getWorkoutTree(workoutId);
  if (!tree) return null;
  const prs = workoutPrs(workoutId);
  let vol = 0;
  let done = 0;
  const prList: WorkoutSummary['prs'] = [];
  for (const we of tree.exercises) {
    const counted: CountedSet[] = [];
    for (const s of we.sets) {
      if (!s.done) continue;
      done += 1;
      const c = we.exercise ? countedSet(we.exercise, s) : null;
      if (c) counted.push(c);
      const kinds = prs.get(s.id);
      if (kinds && c) prList.push({ exerciseName: we.exercise?.name ?? '?', kinds, weightG: c.weightG, reps: c.reps });
    }
    vol += volumeG(counted);
  }
  const end = tree.finishedAt ?? Date.now();
  return { workoutId, durationMs: end - tree.startedAt, volumeG: vol, doneSets: done, prs: prList };
}

// ---- History ----

export type HistoryItem =
  | { kind: 'workout'; id: string; at: number; name: string; durationMs: number; volumeG: number; prCount: number; programName: string | null }
  | { kind: 'skipped'; id: string; at: number; name: string; programName: string };

export function history(): HistoryItem[] {
  const ws = db.select().from(workout).where(eq(workout.status, 'finished')).orderBy(desc(workout.startedAt)).limit(200).all();
  const items: HistoryItem[] = ws.map((w) => {
    const s = workoutSummary(w.id);
    return {
      kind: 'workout', id: w.id, at: w.startedAt, name: w.name, durationMs: (w.finishedAt ?? w.startedAt) - w.startedAt,
      volumeG: s?.volumeG ?? 0, prCount: s?.prs.length ?? 0, programName: w.programNameSnapshot,
    };
  });
  const skips = db.select().from(skippedEntry).orderBy(desc(skippedEntry.skippedAt)).limit(200).all();
  for (const k of skips) items.push({ kind: 'skipped', id: k.id, at: k.skippedAt, name: k.programWorkoutName, programName: k.programName });
  return items.sort((a, b) => b.at - a.at);
}

// ---- Auto-finish and notices ----

/** BR-LOG-12: run at start and when the app returns to the foreground. */
export function runAutoFinish(periodHours: number | null): void {
  const w = getInProgress();
  if (!w || !shouldAutoFinish(w.startedAt, Date.now(), periodHours)) return;
  if (hasDoneSets(w.id)) {
    finishWorkout(w.id, { auto: true });
    addNotice('auto_finished', { workoutId: w.id, name: w.name });
  } else {
    discardWorkout(w.id);
    addNotice('auto_discarded', { name: w.name });
  }
}

export function addNotice(kind: string, payload: object) {
  db.insert(appNotice).values({ id: newId(), kind, payload: JSON.stringify(payload), createdAt: Date.now() }).run();
  notifyChange();
}

export function listNotices() {
  return db.select().from(appNotice).orderBy(desc(appNotice.createdAt)).all();
}

export function dismissNotice(id: string) {
  db.delete(appNotice).where(eq(appNotice.id, id)).run();
  notifyChange();
}

export function workoutsUsingProgram(programId: string): number {
  return db.select({ id: workout.id }).from(workout).where(and(eq(workout.programId, programId), inArray(workout.status, ['finished']))).all().length;
}
