import { formatWeight, type WeightUnit } from '../domain';

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatVolume(grams: number, unit: WeightUnit, locale: string): string {
  const v = unit === 'kg' ? grams / 1000 : grams / 453.59237;
  return `${Math.round(v).toLocaleString(locale)} ${unit}`;
}

export function weightLabel(grams: number | null | undefined, unit: WeightUnit, locale: string): string {
  if (grams == null) return '';
  return `${formatWeight(grams, unit, locale)} ${unit}`;
}

export function formatDate(ms: number, locale: string): string {
  return new Date(ms).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(ms: number, locale: string): string {
  return new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}
