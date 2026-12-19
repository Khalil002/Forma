import {
  advanceAfter, applySideInput, computeRecords, countedSet, e1rmGrams, formatWeight, isOnWeightGrid, parseDecimal,
  prsBeaten, resolveNext, restSecondsFor, shouldAutoFinish, startPosition, toGrams, validateDoneSet, volumeG, withSet,
} from '..';
import type { ExerciseShape, SetValues } from '..';

const bench: ExerciseShape = { trackingType: 'weight_reps', unilateral: false };
const curl1: ExerciseShape = { trackingType: 'weight_reps', unilateral: true };
const plank: ExerciseShape = { trackingType: 'duration', unilateral: false };
const pullup: ExerciseShape = { trackingType: 'bodyweight_reps', unilateral: false };
const set = (weightKg: number, reps: number, extra: Partial<SetValues> = {}): SetValues => ({
  setType: 'working', done: true, weightG: weightKg * 1000, reps, ...extra,
});

describe('units (BR-OWN-04) [TC-ACC-05-1]', () => {
  it('round-trips 100 kg through lb without drift', () => {
    expect(formatWeight(100_000, 'lb')).toBe('220.5');
    expect(formatWeight(100_000, 'kg')).toBe('100');
  });
  it('keeps a value typed in lb exactly', () => {
    const g = toGrams(137.5, 'lb');
    expect(formatWeight(g, 'lb')).toBe('137.5');
    expect(isOnWeightGrid(g)).toBe(true);
  });
  it('parses comma decimals', () => {
    expect(parseDecimal('102,5')).toBe(102.5);
    expect(parseDecimal('')).toBeNull();
  });
});

describe('set values (BR-LOG-07) [TC-LOG-04-2, TC-LOG-04-3]', () => {
  it('requires reps for weight + reps', () => {
    expect(validateDoneSet(bench, { setType: 'working', done: true, weightG: 80_000 })).toContain('reps_required');
  });
  it('accepts assisted (negative) weight only for bodyweight exercises', () => {
    expect(validateDoneSet(pullup, set(-20, 8))).toEqual([]);
    expect(validateDoneSet(bench, set(-20, 8))).toContain('weight_negative');
  });
  it('rejects off-grid weights and bad RPE', () => {
    expect(validateDoneSet(bench, { ...set(80, 8), weightG: 80_100 })).toContain('weight_grid');
    expect(validateDoneSet(bench, set(80, 8, { rpe: 9.3 }))).toContain('rpe_range');
    expect(validateDoneSet(bench, set(80, 8, { rpe: 9.5 }))).toEqual([]);
  });
  it('requires both sides for unilateral sets and duration for duration exercises', () => {
    expect(validateDoneSet(curl1, { setType: 'working', done: true, weightG: 20_000, repsLeft: 10 })).toContain('reps_required');
    expect(validateDoneSet(plank, { setType: 'working', done: true, durationS: 60 })).toEqual([]);
  });
});

describe('unilateral auto-fill (BR-LOG-06) [TC-LOG-05-1, TC-LOG-05-2]', () => {
  it('fills the other side when both are empty, then allows overwriting', () => {
    const a = applySideInput({ left: null, right: null }, 'left', 10);
    expect(a).toEqual({ left: 10, right: 10 });
    expect(applySideInput(a, 'right', 8)).toEqual({ left: 10, right: 8 });
  });
});

describe('records (BR-PR) [TC-STAT-01, TC-STAT-02]', () => {
  it('ignores warm-ups and computes max, rep PRs and e1RM', () => {
    const sets = [set(100, 5), set(90, 8), set(110, 1, { setType: 'warm_up' })]
      .map((s) => countedSet(bench, s)).filter((s) => s != null);
    const r = computeRecords([sets]);
    expect(r.maxWeightG).toBe(100_000);
    expect(r.repPrs[5]).toBe(100_000);
    expect(r.repPrs[8]).toBe(90_000);
    expect(r.e1rmG).toBe(116_667);
    expect(r.bestSessionVolumeG).toBe(1_220_000); // 500 kg + 720 kg
  });
  it('e1RM only for 1..10 reps', () => {
    expect(e1rmGrams(60_000, 15)).toBeNull();
    expect(e1rmGrams(100_000, 1)).toBe(100_000);
  });
  it('unilateral: volume uses both sides, PRs the weaker side', () => {
    const c = countedSet(curl1, { setType: 'working', done: true, weightG: 20_000, repsLeft: 10, repsRight: 8 })!;
    expect(c.reps).toBe(8);
    expect(volumeG([c])).toBe(360_000);
  });
  it('badges only strict improvements over an existing value', () => {
    const base = computeRecords([[countedSet(bench, set(95, 6))!]]);
    expect(prsBeaten(base, countedSet(bench, set(100, 6))!)).toEqual(['max_weight', 'e1rm', 'rep']);
    const tie = withSet(base, countedSet(bench, set(100, 6))!);
    expect(prsBeaten(tie, countedSet(bench, set(100, 6))!)).toEqual([]);
    expect(prsBeaten(computeRecords([]), countedSet(bench, set(100, 6))!)).toEqual([]);
  });
  it('bodyweight sets count only with added weight', () => {
    expect(countedSet(pullup, set(0, 10, { weightG: null }))).toBeNull();
    expect(countedSet(pullup, set(10, 10))).not.toBeNull();
  });
});

describe('program position (BR-PROG-03..06, 09) [TC-PROG-09, TC-PROG-10]', () => {
  const seq = [{ id: 'push' }, { id: 'pull' }, { id: 'legs' }];
  it('advances in order and wraps for repeating programs', () => {
    expect(advanceAfter(seq, 'push', true).nextProgramWorkoutId).toBe('pull');
    expect(advanceAfter(seq, 'legs', true).nextProgramWorkoutId).toBe('push');
  });
  it('completes a fixed program', () => {
    const p = advanceAfter(seq, 'legs', false);
    expect(p.completed).toBe(true);
    expect(resolveNext(seq, p)).toBeNull();
  });
  it('doing a different program workout moves the position after it', () => {
    expect(advanceAfter(seq, 'legs', true).nextProgramWorkoutId).toBe('push');
    expect(advanceAfter(seq, 'pull', true).nextProgramWorkoutId).toBe('legs');
  });
  it('falls back to the same index when the next program workout is deleted', () => {
    const p = startPosition(seq, 'pull');
    expect(resolveNext([{ id: 'push' }, { id: 'legs' }], p)).toBe('legs');
  });
});

describe('rest time and auto-finish (BR-PROG-07, BR-LOG-12) [TC-PROG-07-1, TC-LOG-15]', () => {
  it('uses override, then default, then nothing', () => {
    expect(restSecondsFor(60, true, 120)).toBe(60);
    expect(restSecondsFor(null, true, 120)).toBe(120);
    expect(restSecondsFor(null, false, 120)).toBeNull();
  });
  it('auto-finishes after the period, never when off', () => {
    expect(shouldAutoFinish(0, 13 * 3600_000, 12)).toBe(true);
    expect(shouldAutoFinish(0, 11 * 3600_000, 12)).toBe(false);
    expect(shouldAutoFinish(0, 99 * 3600_000, null)).toBe(false);
  });
});
