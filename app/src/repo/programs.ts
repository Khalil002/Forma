import { and, asc, desc, eq, gt, inArray, lt } from 'drizzle-orm';
import { db } from '../db/client';
import { notifyChange } from '../db/events';
import { newId } from '../db/ids';
import {
  plannedExercise, plannedSet, program, programPosition, programWeek, programWorkout, skippedEntry, trainingState, workout,
} from '../db/schema';
import { advanceAfter, resolveNext, startPosition, type SetType } from '../domain';
import { getExercises, type Exercise } from './exercises';

export type Program = typeof program.$inferSelect;
export type PlannedSet = typeof plannedSet.$inferSelect;
export type PlannedExercise = typeof plannedExercise.$inferSelect;
export type ProgramWorkout = typeof programWorkout.$inferSelect;

export interface PlannedExerciseNode extends PlannedExercise {
  exercise: Exercise | undefined;
  sets: PlannedSet[];
}
export interface ProgramWorkoutNode extends ProgramWorkout {
  exercises: PlannedExerciseNode[];
}
export interface WeekNode {
  id: string;
  position: number;
  workouts: ProgramWorkoutNode[];
}
export interface ProgramTree extends Program {
  weeks: WeekNode[];
}

const touch = (programId: string) => db.update(program).set({ updatedAt: Date.now() }).where(eq(program.id, programId)).run();

export function listPrograms(): Program[] {
  return db.select().from(program).orderBy(desc(program.updatedAt)).all();
}

export function getProgram(id: string): Program | undefined {
  return db.select().from(program).where(eq(program.id, id)).get();
}

/** Loads a whole program (one sync unit, BR-SYNC-09). */
export function getProgramTree(id: string): ProgramTree | undefined {
  const p = getProgram(id);
  if (!p) return undefined;
  const weeks = db.select().from(programWeek).where(eq(programWeek.programId, id)).orderBy(asc(programWeek.position)).all();
  const pws = db.select().from(programWorkout).where(eq(programWorkout.programId, id)).orderBy(asc(programWorkout.position)).all();
  const pes = db.select().from(plannedExercise).where(eq(plannedExercise.programId, id)).orderBy(asc(plannedExercise.position)).all();
  const pss = db.select().from(plannedSet).where(eq(plannedSet.programId, id)).orderBy(asc(plannedSet.position)).all();
  const exMap = getExercises(pes.map((e) => e.exerciseId));
  return {
    ...p,
    weeks: weeks.map((w) => ({
      id: w.id,
      position: w.position,
      workouts: pws.filter((pw) => pw.weekId === w.id).map((pw) => ({
        ...pw,
        exercises: pes.filter((pe) => pe.programWorkoutId === pw.id).map((pe) => ({
          ...pe,
          exercise: exMap.get(pe.exerciseId),
          sets: pss.filter((s) => s.plannedExerciseId === pe.id),
        })),
      })),
    })),
  };
}

export function getProgramWorkoutNode(pwId: string): { program: ProgramTree; node: ProgramWorkoutNode; weekPosition: number } | undefined {
  const pw = db.select().from(programWorkout).where(eq(programWorkout.id, pwId)).get();
  if (!pw) return undefined;
  const tree = getProgramTree(pw.programId);
  if (!tree) return undefined;
  for (const w of tree.weeks) {
    const node = w.workouts.find((x) => x.id === pwId);
    if (node) return { program: tree, node, weekPosition: w.position };
  }
  return undefined;
}

/** Program workouts in program order: week by week, then by position (BR-PROG-03). */
export function sequence(programId: string): { id: string; name: string; weekPosition: number }[] {
  const tree = getProgramTree(programId);
  if (!tree) return [];
  return tree.weeks.flatMap((w) => w.workouts.map((pw) => ({ id: pw.id, name: pw.name, weekPosition: w.position })));
}

export interface NewProgramInput {
  name: string;
  description?: string;
  repeating: boolean;
  weeks: number;
  defaultRestOn: boolean;
  defaultRestS: number | null;
}

/** UC-09: creates the program with its weeks, each with one empty program workout. */
export function createProgram(input: NewProgramInput, workoutLabel: (n: number) => string): string {
  const id = newId();
  const now = Date.now();
  const weekCount = input.repeating ? 1 : Math.max(1, input.weeks);
  db.transaction((tx) => {
    tx.insert(program).values({
      id, name: input.name.trim() || 'Program', description: input.description ?? null, repeating: input.repeating,
      defaultRestOn: input.defaultRestOn, defaultRestS: input.defaultRestS, createdAt: now, updatedAt: now,
    }).run();
    for (let w = 1; w <= weekCount; w++) {
      const weekId = newId();
      tx.insert(programWeek).values({ id: weekId, programId: id, position: w }).run();
      tx.insert(programWorkout).values({ id: newId(), programId: id, weekId, position: 1, name: workoutLabel(1) }).run();
    }
  });
  notifyChange();
  return id;
}

export function updateProgram(id: string, patch: Partial<Pick<Program, 'name' | 'description' | 'repeating' | 'defaultRestOn' | 'defaultRestS'>>) {
  db.update(program).set({ ...patch, updatedAt: Date.now() }).where(eq(program.id, id)).run();
  notifyChange();
}

/** BR-PROG-08: deleting a program keeps finished workouts (they hold name snapshots). */
export function deleteProgram(id: string) {
  db.transaction((tx) => {
    const ts = tx.select().from(trainingState).where(eq(trainingState.id, 1)).get();
    if (ts?.activeProgramId === id) tx.update(trainingState).set({ activeProgramId: null }).where(eq(trainingState.id, 1)).run();
    tx.delete(program).where(eq(program.id, id)).run();
  });
  notifyChange();
}

function renumber<T extends { id: string }>(rows: T[], update: (id: string, position: number) => void) {
  rows.forEach((r, i) => update(r.id, i + 1));
}

export function addWeek(programId: string, workoutLabel: (n: number) => string) {
  const last = db.select().from(programWeek).where(eq(programWeek.programId, programId)).orderBy(desc(programWeek.position)).get();
  const weekId = newId();
  db.transaction((tx) => {
    tx.insert(programWeek).values({ id: weekId, programId, position: (last?.position ?? 0) + 1 }).run();
    tx.insert(programWorkout).values({ id: newId(), programId, weekId, position: 1, name: workoutLabel(1) }).run();
  });
  touch(programId);
  notifyChange();
}

function copyProgramWorkout(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], source: ProgramWorkoutNode, weekId: string, position: number, name?: string) {
  const pwId = newId();
  tx.insert(programWorkout).values({ id: pwId, programId: source.programId, weekId, position, name: name ?? source.name }).run();
  for (const pe of source.exercises) {
    const peId = newId();
    tx.insert(plannedExercise).values({
      id: peId, programId: source.programId, programWorkoutId: pwId, exerciseId: pe.exerciseId, position: pe.position,
      restOverrideS: pe.restOverrideS, note: pe.note,
    }).run();
    for (const s of pe.sets) tx.insert(plannedSet).values({ ...s, id: newId(), plannedExerciseId: peId }).run();
  }
}

/** PROG-06: inserts a full copy right after the week; later weeks shift by one. */
export function duplicateWeek(programId: string, weekId: string) {
  const tree = getProgramTree(programId);
  const week = tree?.weeks.find((w) => w.id === weekId);
  if (!tree || !week) return;
  db.transaction((tx) => {
    for (const w of tree.weeks.filter((x) => x.position > week.position)) {
      tx.update(programWeek).set({ position: w.position + 1 }).where(eq(programWeek.id, w.id)).run();
    }
    const newWeekId = newId();
    tx.insert(programWeek).values({ id: newWeekId, programId, position: week.position + 1 }).run();
    for (const pw of week.workouts) copyProgramWorkout(tx, pw, newWeekId, pw.position);
  });
  touch(programId);
  notifyChange();
}

export function deleteWeek(programId: string, weekId: string) {
  db.transaction((tx) => {
    tx.delete(programWeek).where(eq(programWeek.id, weekId)).run();
    const rest = tx.select().from(programWeek).where(eq(programWeek.programId, programId)).orderBy(asc(programWeek.position)).all();
    renumber(rest, (id, position) => tx.update(programWeek).set({ position }).where(eq(programWeek.id, id)).run());
  });
  touch(programId);
  notifyChange();
}

export function addProgramWorkout(programId: string, weekId: string, name: string): string {
  const last = db.select().from(programWorkout).where(eq(programWorkout.weekId, weekId)).orderBy(desc(programWorkout.position)).get();
  const id = newId();
  db.insert(programWorkout).values({ id, programId, weekId, position: (last?.position ?? 0) + 1, name }).run();
  touch(programId);
  notifyChange();
  return id;
}

export function renameProgramWorkout(id: string, name: string) {
  const pw = db.select().from(programWorkout).where(eq(programWorkout.id, id)).get();
  if (!pw) return;
  db.update(programWorkout).set({ name: name.trim() || pw.name }).where(eq(programWorkout.id, id)).run();
  touch(pw.programId);
  notifyChange();
}

/** PROG-06: copy inserted right after the original. */
export function duplicateProgramWorkout(id: string, copySuffix: string) {
  const found = getProgramWorkoutNode(id);
  if (!found) return;
  const { node } = found;
  db.transaction((tx) => {
    const siblings = tx.select().from(programWorkout).where(and(eq(programWorkout.weekId, node.weekId), gt(programWorkout.position, node.position))).all();
    for (const s of siblings) tx.update(programWorkout).set({ position: s.position + 1 }).where(eq(programWorkout.id, s.id)).run();
    copyProgramWorkout(tx, node, node.weekId, node.position + 1, `${node.name} ${copySuffix}`);
  });
  touch(node.programId);
  notifyChange();
}

export function deleteProgramWorkout(id: string) {
  const pw = db.select().from(programWorkout).where(eq(programWorkout.id, id)).get();
  if (!pw) return;
  db.transaction((tx) => {
    tx.delete(programWorkout).where(eq(programWorkout.id, id)).run();
    const rest = tx.select().from(programWorkout).where(eq(programWorkout.weekId, pw.weekId)).orderBy(asc(programWorkout.position)).all();
    renumber(rest, (rid, position) => tx.update(programWorkout).set({ position }).where(eq(programWorkout.id, rid)).run());
  });
  touch(pw.programId);
  notifyChange();
}

export function moveProgramWorkout(id: string, dir: -1 | 1) {
  const pw = db.select().from(programWorkout).where(eq(programWorkout.id, id)).get();
  if (!pw) return;
  const other = db.select().from(programWorkout)
    .where(and(eq(programWorkout.weekId, pw.weekId), dir < 0 ? lt(programWorkout.position, pw.position) : gt(programWorkout.position, pw.position)))
    .orderBy(dir < 0 ? desc(programWorkout.position) : asc(programWorkout.position)).get();
  if (!other) return;
  db.transaction((tx) => {
    tx.update(programWorkout).set({ position: other.position }).where(eq(programWorkout.id, pw.id)).run();
    tx.update(programWorkout).set({ position: pw.position }).where(eq(programWorkout.id, other.id)).run();
  });
  touch(pw.programId);
  notifyChange();
}

export function addPlannedExercises(pwId: string, exerciseIds: string[]) {
  const pw = db.select().from(programWorkout).where(eq(programWorkout.id, pwId)).get();
  if (!pw) return;
  const exMap = getExercises(exerciseIds);
  const last = db.select().from(plannedExercise).where(eq(plannedExercise.programWorkoutId, pwId)).orderBy(desc(plannedExercise.position)).get();
  let pos = last?.position ?? 0;
  db.transaction((tx) => {
    for (const exId of exerciseIds) {
      pos += 1;
      const peId = newId();
      tx.insert(plannedExercise).values({ id: peId, programId: pw.programId, programWorkoutId: pwId, exerciseId: exId, position: pos, restOverrideS: null, note: null }).run();
      const ex = exMap.get(exId);
      const reps = ex && (ex.trackingType === 'weight_reps' || ex.trackingType === 'bodyweight_reps');
      for (let i = 1; i <= 3; i++) {
        tx.insert(plannedSet).values({
          id: newId(), programId: pw.programId, plannedExerciseId: peId, position: i, setType: 'working',
          targetRepsMin: reps ? 8 : null, targetRepsMax: reps ? 12 : null, targetWeightG: null, targetRpe: null,
          targetDurationS: ex?.trackingType === 'duration' ? 60 : null, targetDistanceCm: null,
        }).run();
      }
    }
  });
  touch(pw.programId);
  notifyChange();
}

export function updatePlannedExercise(id: string, patch: Partial<Pick<PlannedExercise, 'restOverrideS' | 'note'>>) {
  const pe = db.select().from(plannedExercise).where(eq(plannedExercise.id, id)).get();
  if (!pe) return;
  db.update(plannedExercise).set(patch).where(eq(plannedExercise.id, id)).run();
  touch(pe.programId);
  notifyChange();
}

export function deletePlannedExercise(id: string) {
  const pe = db.select().from(plannedExercise).where(eq(plannedExercise.id, id)).get();
  if (!pe) return;
  db.transaction((tx) => {
    tx.delete(plannedExercise).where(eq(plannedExercise.id, id)).run();
    const rest = tx.select().from(plannedExercise).where(eq(plannedExercise.programWorkoutId, pe.programWorkoutId)).orderBy(asc(plannedExercise.position)).all();
    renumber(rest, (rid, position) => tx.update(plannedExercise).set({ position }).where(eq(plannedExercise.id, rid)).run());
  });
  touch(pe.programId);
  notifyChange();
}

export function movePlannedExercise(id: string, dir: -1 | 1) {
  const pe = db.select().from(plannedExercise).where(eq(plannedExercise.id, id)).get();
  if (!pe) return;
  const other = db.select().from(plannedExercise)
    .where(and(eq(plannedExercise.programWorkoutId, pe.programWorkoutId), dir < 0 ? lt(plannedExercise.position, pe.position) : gt(plannedExercise.position, pe.position)))
    .orderBy(dir < 0 ? desc(plannedExercise.position) : asc(plannedExercise.position)).get();
  if (!other) return;
  db.transaction((tx) => {
    tx.update(plannedExercise).set({ position: other.position }).where(eq(plannedExercise.id, pe.id)).run();
    tx.update(plannedExercise).set({ position: pe.position }).where(eq(plannedExercise.id, other.id)).run();
  });
  touch(pe.programId);
  notifyChange();
}

export function addPlannedSet(plannedExerciseId: string) {
  const pe = db.select().from(plannedExercise).where(eq(plannedExercise.id, plannedExerciseId)).get();
  if (!pe) return;
  const last = db.select().from(plannedSet).where(eq(plannedSet.plannedExerciseId, plannedExerciseId)).orderBy(desc(plannedSet.position)).get();
  db.insert(plannedSet).values(last
    ? { ...last, id: newId(), position: last.position + 1 }
    : { id: newId(), programId: pe.programId, plannedExerciseId, position: 1, setType: 'working', targetRepsMin: null, targetRepsMax: null, targetWeightG: null, targetRpe: null, targetDurationS: null, targetDistanceCm: null }).run();
  touch(pe.programId);
  notifyChange();
}

export function updatePlannedSet(id: string, patch: Partial<Omit<PlannedSet, 'id' | 'programId' | 'plannedExerciseId' | 'position'>> & { setType?: SetType }) {
  const s = db.select().from(plannedSet).where(eq(plannedSet.id, id)).get();
  if (!s) return;
  db.update(plannedSet).set(patch).where(eq(plannedSet.id, id)).run();
  touch(s.programId);
  notifyChange();
}

export function deletePlannedSet(id: string) {
  const s = db.select().from(plannedSet).where(eq(plannedSet.id, id)).get();
  if (!s) return;
  db.transaction((tx) => {
    tx.delete(plannedSet).where(eq(plannedSet.id, id)).run();
    const rest = tx.select().from(plannedSet).where(eq(plannedSet.plannedExerciseId, s.plannedExerciseId)).orderBy(asc(plannedSet.position)).all();
    renumber(rest, (rid, position) => tx.update(plannedSet).set({ position }).where(eq(plannedSet.id, rid)).run());
  });
  touch(s.programId);
  notifyChange();
}

// ---- Active program and position (training state) ----

export function getActiveProgramId(): string | null {
  return db.select().from(trainingState).where(eq(trainingState.id, 1)).get()?.activeProgramId ?? null;
}

export function getPosition(programId: string) {
  return db.select().from(programPosition).where(eq(programPosition.programId, programId)).get();
}

/** UC-11, BR-PROG-02/10: one active program; its saved position is kept unless restarting. */
export function activateProgram(programId: string, opts: { restart?: boolean; startProgramWorkoutId?: string } = {}) {
  const seq = sequence(programId);
  const existing = getPosition(programId);
  db.transaction((tx) => {
    tx.update(trainingState).set({ activeProgramId: programId }).where(eq(trainingState.id, 1)).run();
    if (!existing || opts.restart || opts.startProgramWorkoutId) {
      const p = startPosition(seq, opts.startProgramWorkoutId);
      tx.insert(programPosition).values({ programId, nextProgramWorkoutId: p.nextProgramWorkoutId, nextIndex: p.nextIndex, completed: false })
        .onConflictDoUpdate({ target: programPosition.programId, set: { nextProgramWorkoutId: p.nextProgramWorkoutId, nextIndex: p.nextIndex, completed: false } }).run();
    }
  });
  notifyChange();
}

export function deactivateProgram() {
  db.update(trainingState).set({ activeProgramId: null }).where(eq(trainingState.id, 1)).run();
  notifyChange();
}

export interface NextWorkout {
  program: Program;
  completed: boolean;
  next: { id: string; name: string; weekPosition: number; index: number; total: number } | null;
}

export function getNextWorkout(): NextWorkout | null {
  const activeId = getActiveProgramId();
  if (!activeId) return null;
  const p = getProgram(activeId);
  if (!p) return null;
  const seq = sequence(activeId);
  const pos = getPosition(activeId) ?? { programId: activeId, ...startPosition(seq) };
  const nextId = resolveNext(seq, pos);
  const idx = seq.findIndex((s) => s.id === nextId);
  return {
    program: p,
    completed: !!pos.completed,
    next: idx >= 0 ? { ...seq[idx], index: idx + 1, total: seq.length } : null,
  };
}

/** BR-PROG-04/05/06: move the position after a finished or skipped program workout. */
export function advancePosition(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], programId: string, programWorkoutId: string) {
  const p = getProgram(programId);
  if (!p) return;
  const seq = sequence(programId);
  const next = advanceAfter(seq, programWorkoutId, p.repeating);
  tx.insert(programPosition).values({ programId, nextProgramWorkoutId: next.nextProgramWorkoutId, nextIndex: next.nextIndex, completed: next.completed })
    .onConflictDoUpdate({ target: programPosition.programId, set: { nextProgramWorkoutId: next.nextProgramWorkoutId, nextIndex: next.nextIndex, completed: next.completed } }).run();
}

/** UC-19: records a skipped entry and advances. */
export function skipProgramWorkout(programWorkoutId: string) {
  const found = getProgramWorkoutNode(programWorkoutId);
  if (!found) return;
  db.transaction((tx) => {
    tx.insert(skippedEntry).values({
      id: newId(), programId: found.program.id, programWorkoutId, programName: found.program.name,
      programWorkoutName: found.node.name, skippedAt: Date.now(),
    }).run();
    advancePosition(tx, found.program.id, programWorkoutId);
  });
  notifyChange();
}

export function deleteSkippedEntry(id: string) {
  db.delete(skippedEntry).where(eq(skippedEntry.id, id)).run();
  notifyChange();
}

export function programHasWorkouts(programId: string): number {
  return db.select({ id: workout.id }).from(workout).where(and(eq(workout.programId, programId), inArray(workout.status, ['finished']))).all().length;
}
