/** One program workout in program order (weeks in order, then program workouts in order). */
export interface SequenceItem {
  id: string;
}

export interface ProgramPosition {
  /** The next program workout, or null when a fixed-length program is complete. */
  nextProgramWorkoutId: string | null;
  /** Index of the next program workout in the sequence; fallback when that program workout was deleted. */
  nextIndex: number;
  completed: boolean;
}

export const startPosition = (seq: SequenceItem[], startId?: string): ProgramPosition => {
  const idx = startId ? Math.max(0, seq.findIndex((s) => s.id === startId)) : 0;
  return seq.length === 0
    ? { nextProgramWorkoutId: null, nextIndex: 0, completed: false }
    : { nextProgramWorkoutId: seq[idx].id, nextIndex: idx, completed: false };
};

/** BR-PROG-03/09: the next program workout, re-resolved if it was deleted. */
export function resolveNext(seq: SequenceItem[], pos: ProgramPosition): string | null {
  if (pos.completed || seq.length === 0) return null;
  if (pos.nextProgramWorkoutId && seq.some((s) => s.id === pos.nextProgramWorkoutId)) return pos.nextProgramWorkoutId;
  if (pos.nextIndex < seq.length) return seq[pos.nextIndex].id;
  return null;
}

/** BR-PROG-04/05/06: position after finishing or skipping the given program workout. */
export function advanceAfter(seq: SequenceItem[], doneId: string, repeating: boolean): ProgramPosition {
  const idx = seq.findIndex((s) => s.id === doneId);
  if (idx < 0) return { nextProgramWorkoutId: seq[0]?.id ?? null, nextIndex: 0, completed: false };
  const next = idx + 1;
  if (next < seq.length) return { nextProgramWorkoutId: seq[next].id, nextIndex: next, completed: false };
  if (repeating) return { nextProgramWorkoutId: seq[0].id, nextIndex: 0, completed: false };
  return { nextProgramWorkoutId: null, nextIndex: seq.length, completed: true };
}
