/** BR-PROG-07: rest time that applies to an exercise, in seconds, or null for no automatic timer. */
export function restSecondsFor(override: number | null | undefined, programDefaultOn: boolean, programDefault: number | null | undefined): number | null {
  if (override != null && override > 0) return override;
  if (programDefaultOn && programDefault != null && programDefault > 0) return programDefault;
  return null;
}

/** BR-LOG-12: whether an in-progress workout has passed the auto-finish period. */
export function shouldAutoFinish(startedAtMs: number, nowMs: number, periodHours: number | null): boolean {
  if (periodHours == null || periodHours <= 0) return false;
  return nowMs - startedAtMs > periodHours * 3600_000;
}
