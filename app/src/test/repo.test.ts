/* eslint-disable import/first, @typescript-eslint/no-require-imports -- module mocks must be declared before the imports they affect */
/** Runs the repositories against a real SQLite engine (Node's built-in), covering the main offline flows. */
jest.mock('expo-sqlite', () => require('./expoSqliteNode'));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en', regionCode: 'CO' }] }));

import { describe, expect, it } from '@jest/globals';
import { migrate, sqlite } from '../db/client';
import { createCustomExercise, ExerciseError, listExercises, seedBuiltIns } from '../repo/exercises';
import { getPrefs } from '../repo/preferences';
import {
  activateProgram, addPlannedExercises, deleteProgram, getNextWorkout, getProgramTree, sequence, skipProgramWorkout, updatePlannedSet, createProgram,
} from '../repo/programs';
import {
  exerciseRecords, finishWorkout, getInProgress, getWorkoutTree, history, listNotices, runAutoFinish, startEmpty, startFromProgram, toggleDone,
  updateSet, addExercises, WorkoutInProgressError,
} from '../repo/workouts';

const label = (n: number) => `Day ${n}`;

describe('offline repositories', () => {
  let benchId = '';
  let programId = '';

  it('migrates, seeds the library and creates preferences', () => {
    expect(migrate()).toBe(1);
    expect(seedBuiltIns()).toBeGreaterThan(700);
    expect(seedBuiltIns()).toBe(0);
    const prefs = getPrefs();
    expect(prefs.weightUnit).toBe('kg');
    expect(prefs.autoFinishHours).toBe(12);
    const bench = listExercises({ query: 'barbell bench press' })[0];
    expect(bench).toBeDefined();
    benchId = bench.id;
  });

  it('creates custom exercises with unique names', () => {
    createCustomExercise({ name: 'Landmine Press', trackingType: 'weight_reps', unilateral: true, primaryMuscle: 'shoulders', equipment: 'barbell' });
    expect(() => createCustomExercise({ name: ' landmine press ', trackingType: 'weight_reps', unilateral: false, primaryMuscle: 'shoulders', equipment: 'barbell' }))
      .toThrow(ExerciseError);
  });

  it('builds a fixed program and activates it', () => {
    programId = createProgram({ name: 'Strength', repeating: false, weeks: 2, defaultRestOn: true, defaultRestS: 90 }, label);
    const seq = sequence(programId);
    expect(seq).toHaveLength(2);
    for (const s of seq) addPlannedExercises(s.id, [benchId]);
    const tree = getProgramTree(programId)!;
    const firstSet = tree.weeks[0].workouts[0].exercises[0].sets[0];
    updatePlannedSet(firstSet.id, { targetWeightG: 60000, targetRepsMin: 5, targetRepsMax: 5 });
    activateProgram(programId);
    const next = getNextWorkout()!;
    expect(next.next?.id).toBe(seq[0].id);
  });

  it('logs a program workout, finishes it and advances', () => {
    const seq = sequence(programId);
    const id = startFromProgram(seq[0].id);
    expect(() => startEmpty('Other')).toThrow(WorkoutInProgressError);
    const tree = getWorkoutTree(id)!;
    expect(tree.exercises[0].restS).toBe(90);
    const [s1, s2] = tree.exercises[0].sets;
    expect(s1.weightG).toBe(60000);
    expect(s1.reps).toBe(5);
    expect(toggleDone(s1.id)).toMatchObject({ done: true, restS: 90, errors: [] });
    // Second set has no weight yet: it cannot be marked done.
    expect(toggleDone(s2.id).errors).toContain('weight_required');
    expect(updateSet(s2.id, { weightG: 60100, reps: 5 })).toEqual([]);
    expect(toggleDone(s2.id).errors).toContain('weight_grid');
    updateSet(s2.id, { weightG: 62500 });
    expect(toggleDone(s2.id).done).toBe(true);
    const summary = finishWorkout(id)!;
    expect(summary.doneSets).toBe(2);
    expect(summary.volumeG).toBe(60000 * 5 + 62500 * 5);
    expect(getInProgress()).toBeUndefined();
    // Unchecked sets were dropped on finish.
    expect(getWorkoutTree(id)!.exercises[0].sets).toHaveLength(2);
    expect(getNextWorkout()!.next?.id).toBe(seq[1].id);
  });

  it('flags a PR only when an earlier record is beaten', () => {
    const id = startEmpty('Extra');
    addExercises(id, [benchId]);
    const set = getWorkoutTree(id)!.exercises[0].sets[0];
    // Pre-filled from the previous workout.
    expect(set.weightG).toBe(60000);
    updateSet(set.id, { weightG: 70000, reps: 3 });
    const r = toggleDone(set.id);
    expect(r.prs).toEqual(expect.arrayContaining(['max_weight', 'e1rm']));
    finishWorkout(id);
    const rec = exerciseRecords(benchId)!;
    expect(rec.maxWeightG).toBe(70000);
    expect(rec.sessions).toBe(2);
  });

  it('records a skip and completes the fixed program', () => {
    const seq = sequence(programId);
    skipProgramWorkout(seq[1].id);
    expect(getNextWorkout()!.completed).toBe(true);
    const items = history();
    expect(items.filter((i) => i.kind === 'skipped')).toHaveLength(1);
    expect(items.filter((i) => i.kind === 'workout')).toHaveLength(2);
  });

  it('auto-finishes a forgotten workout at its last activity', () => {
    const id = startEmpty('Forgotten');
    addExercises(id, [benchId]);
    const set = getWorkoutTree(id)!.exercises[0].sets[0];
    toggleDone(set.id);
    const old = Date.now() - 13 * 3600 * 1000;
    sqlite.execSync(`UPDATE workout SET started_at = ${old}, last_activity_at = ${old + 3600 * 1000} WHERE id = '${id}'`);
    runAutoFinish(12);
    const w = getWorkoutTree(id)!;
    expect(w.status).toBe('finished');
    expect(w.autoFinished).toBe(true);
    expect(w.finishedAt).toBe(old + 3600 * 1000);
    expect(listNotices()[0].kind).toBe('auto_finished');
  });

  it('deleting a program keeps its finished workouts', () => {
    deleteProgram(programId);
    expect(getNextWorkout()).toBeNull();
    expect(history().filter((i) => i.kind === 'workout')).toHaveLength(3);
  });
});
