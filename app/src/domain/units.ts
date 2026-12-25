import type { WeightUnit } from './types';

/** Grams in one pound (exact by definition). */
export const GRAMS_PER_LB = 453.59237;

/** Converts a weight typed in the user's unit to whole grams (BR-OWN-04). */
export function toGrams(value: number, unit: WeightUnit): number {
  return Math.round(unit === 'kg' ? value * 1000 : value * GRAMS_PER_LB);
}

/** Converts whole grams to the user's unit, rounded for display (kg: 0.01, lb: 0.1). */
export function fromGrams(grams: number, unit: WeightUnit): number {
  if (unit === 'kg') return Math.round(grams / 10) / 100;
  return Math.round((grams / GRAMS_PER_LB) * 10) / 10;
}

/** Formats a weight for display without trailing zeros, e.g. 100 kg, 102.5 kg, 225 lb. */
export function formatWeight(grams: number | null | undefined, unit: WeightUnit, locale = 'en'): string {
  if (grams == null) return '';
  const n = fromGrams(grams, unit);
  return n.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping: false });
}

/** Parses a user-typed number, accepting both "," and "." as decimal separator. */
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '' || t === '-' || t === '.') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Step used by +/- buttons: 2.5 kg or 5 lb, in grams. */
export function weightStepGrams(unit: WeightUnit): number {
  return unit === 'kg' ? 2500 : toGrams(5, 'lb');
}
