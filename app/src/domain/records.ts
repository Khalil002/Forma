import type { ExerciseShape, SetValues } from './types';

export const REP_PR_MAX = 12;
export const E1RM_MAX_REPS = 10;

/** A set reduced to what records need. */
export interface CountedSet {
  weightG: number;
  /** Reps used for rep PRs and e1RM (the weaker side for unilateral sets). */
  reps: number;
  /** Reps used for volume (both sides for unilateral sets). */
  volumeReps: number;
}

/** BR-PR-01/02/07: returns the set in record terms, or null if it does not count. */
export function countedSet(ex: ExerciseShape, s: SetValues): CountedSet | null {
  if (!s.done || s.setType === 'warm_up') return null;
  if (ex.trackingType !== 'weight_reps' && ex.trackingType !== 'bodyweight_reps') return null;
  const w = s.weightG;
  if (w == null || w <= 0) return null;
  let reps: number | null | undefined;
  let volumeReps: number | null | undefined;
  if (ex.unilateral) {
    if (s.repsLeft == null || s.repsRight == null) return null;
    reps = Math.min(s.repsLeft, s.repsRight);
    volumeReps = s.repsLeft + s.repsRight;
  } else {
    reps = s.reps;
    volumeReps = s.reps;
  }
  if (reps == null || volumeReps == null || reps < 1) return null;
  return { weightG: w, reps, volumeReps };
}

/** BR-PR-05: Epley e1RM in grams (half-up to the gram); 1 rep = the weight; null outside 1..10 reps. */
export function e1rmGrams(weightG: number, reps: number): number | null {
  if (reps < 1 || reps > E1RM_MAX_REPS) return null;
  if (reps === 1) return weightG;
  return Math.floor((weightG * (30 + reps) + 15) / 30);
}

export interface ExerciseRecords {
  maxWeightG: number | null;
  e1rmG: number | null;
  /** Heaviest weight for each rep count 1..12 (index = reps). */
  repPrs: Record<number, number>;
  bestSessionVolumeG: number | null;
}

export const emptyRecords = (): ExerciseRecords => ({ maxWeightG: null, e1rmG: null, repPrs: {}, bestSessionVolumeG: null });

/** BR-PR-03..06: records from counted sets grouped by workout. */
export function computeRecords(sessions: CountedSet[][]): ExerciseRecords {
  const r = emptyRecords();
  for (const sets of sessions) {
    let volume = 0;
    for (const s of sets) {
      volume += (s.weightG * s.volumeReps);
      addSet(r, s);
    }
    if (sets.length > 0 && (r.bestSessionVolumeG == null || volume > r.bestSessionVolumeG)) r.bestSessionVolumeG = volume;
  }
  return r;
}

function addSet(r: ExerciseRecords, s: CountedSet) {
  if (r.maxWeightG == null || s.weightG > r.maxWeightG) r.maxWeightG = s.weightG;
  const e = e1rmGrams(s.weightG, s.reps);
  if (e != null && (r.e1rmG == null || e > r.e1rmG)) r.e1rmG = e;
  if (s.reps <= REP_PR_MAX && (r.repPrs[s.reps] == null || s.weightG > r.repPrs[s.reps])) r.repPrs[s.reps] = s.weightG;
}

export type PrKind = 'max_weight' | 'e1rm' | 'rep';

/**
 * BR-PR-09: which records a set beats, compared with a baseline built from every other finished workout and the
 * earlier done sets of the current one. A metric with no earlier value never earns a badge; ties never do.
 */
export function prsBeaten(baseline: ExerciseRecords, s: CountedSet): PrKind[] {
  const kinds: PrKind[] = [];
  if (baseline.maxWeightG != null && s.weightG > baseline.maxWeightG) kinds.push('max_weight');
  const e = e1rmGrams(s.weightG, s.reps);
  if (e != null && baseline.e1rmG != null && e > baseline.e1rmG) kinds.push('e1rm');
  const prev = baseline.repPrs[s.reps];
  if (s.reps <= REP_PR_MAX && prev != null && s.weightG > prev) kinds.push('rep');
  return kinds;
}

/** Adds one set to a baseline (used to walk through the current workout in order). */
export function withSet(baseline: ExerciseRecords, s: CountedSet): ExerciseRecords {
  const r: ExerciseRecords = { ...baseline, repPrs: { ...baseline.repPrs } };
  addSet(r, s);
  return r;
}

/** Volume of the given counted sets in grams·reps (shown as kg). */
export function volumeG(sets: CountedSet[]): number {
  return sets.reduce((acc, s) => acc + s.weightG * s.volumeReps, 0);
}
