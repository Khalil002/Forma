export interface SidePair {
  left: number | null;
  right: number | null;
}

/** BR-LOG-06: when both sides are empty, the first value typed fills the other side too. */
export function applySideInput(prev: SidePair, side: 'left' | 'right', value: number | null): SidePair {
  if (prev.left == null && prev.right == null && value != null) return { left: value, right: value };
  return side === 'left' ? { ...prev, left: value } : { ...prev, right: value };
}
