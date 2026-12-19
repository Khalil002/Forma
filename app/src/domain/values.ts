import { GRAMS_PER_LB } from './units';
import type { ExerciseShape, SetValues } from './types';

export const LIMITS = {
  repsMin: 1,
  repsMax: 999,
  weightMinG: -500_000,
  weightMaxG: 1_000_000,
  durationMinS: 1,
  durationMaxS: 24 * 3600,
  distanceMinCm: 100,
  distanceMaxCm: 100_000_000,
  rpeMin: 1,
  rpeMax: 10,
} as const;

/** BR-LOG-07: a weight must lie on the 0.25 kg grid or on the 0.5 lb grid (rounded to the gram). */
export function isOnWeightGrid(grams: number): boolean {
  if (grams % 250 === 0) return true;
  const halfPounds = Math.round((grams / GRAMS_PER_LB) * 2);
  return Math.round((halfPounds * GRAMS_PER_LB) / 2) === grams;
}

export type ValueError =
  | 'reps_required'
  | 'reps_range'
  | 'weight_required'
  | 'weight_range'
  | 'weight_grid'
  | 'weight_negative'
  | 'duration_required'
  | 'duration_range'
  | 'distance_required'
  | 'distance_range'
  | 'rpe_range';

const inRange = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

/** Returns the problems that stop a set from being marked done (BR-LOG-07, empty = valid). */
export function validateDoneSet(ex: ExerciseShape, s: SetValues): ValueError[] {
  const errors: ValueError[] = [];
  const checkReps = (r: number | null | undefined) => {
    if (r == null) errors.push('reps_required');
    else if (!inRange(r, LIMITS.repsMin, LIMITS.repsMax)) errors.push('reps_range');
  };
  const checkDuration = (d: number | null | undefined) => {
    if (d == null) errors.push('duration_required');
    else if (!inRange(d, LIMITS.durationMinS, LIMITS.durationMaxS)) errors.push('duration_range');
  };
  switch (ex.trackingType) {
    case 'weight_reps':
    case 'bodyweight_reps': {
      if (ex.unilateral) {
        checkReps(s.repsLeft);
        checkReps(s.repsRight);
      } else checkReps(s.reps);
      const w = s.weightG;
      if (ex.trackingType === 'weight_reps' && w == null) errors.push('weight_required');
      if (w != null) {
        if (!inRange(w, LIMITS.weightMinG, LIMITS.weightMaxG)) errors.push('weight_range');
        else if (!isOnWeightGrid(Math.abs(w))) errors.push('weight_grid');
        if (w < 0 && ex.trackingType === 'weight_reps') errors.push('weight_negative');
      }
      break;
    }
    case 'duration':
      if (ex.unilateral) {
        checkDuration(s.durationLeftS);
        checkDuration(s.durationRightS);
      } else checkDuration(s.durationS);
      break;
    case 'distance_duration':
      checkDuration(s.durationS);
      if (s.distanceCm == null) errors.push('distance_required');
      else if (!inRange(s.distanceCm, LIMITS.distanceMinCm, LIMITS.distanceMaxCm)) errors.push('distance_range');
      break;
  }
  if (s.rpe != null && (s.rpe < LIMITS.rpeMin || s.rpe > LIMITS.rpeMax || Math.round(s.rpe * 2) !== s.rpe * 2)) {
    errors.push('rpe_range');
  }
  return [...new Set(errors)];
}
