export type TrackingType = 'weight_reps' | 'bodyweight_reps' | 'duration' | 'distance_duration';
export type SetType = 'warm_up' | 'working' | 'drop';
export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';
export type Language = 'en' | 'es';

/** Values of one performed set, in canonical units (grams, seconds, centimetres). */
export interface SetValues {
  setType: SetType;
  done: boolean;
  toFailure?: boolean;
  rpe?: number | null;
  weightG?: number | null;
  reps?: number | null;
  repsLeft?: number | null;
  repsRight?: number | null;
  durationS?: number | null;
  durationLeftS?: number | null;
  durationRightS?: number | null;
  distanceCm?: number | null;
}

export interface ExerciseShape {
  trackingType: TrackingType;
  unilateral: boolean;
}
