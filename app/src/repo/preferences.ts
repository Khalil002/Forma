import { eq } from 'drizzle-orm';
import { getLocales } from 'expo-localization';
import { db } from '../db/client';
import { notifyChange } from '../db/events';
import { preferences } from '../db/schema';
import type { Language, LengthUnit, WeightUnit } from '../domain';

export type Prefs = typeof preferences.$inferSelect;

const LB_REGIONS = new Set(['US', 'LR', 'MM']);

/** BR-ACC-02: defaults from the device region and language. */
export function deviceDefaults(): { weightUnit: WeightUnit; lengthUnit: LengthUnit; language: Language } {
  const locale = getLocales()[0];
  const imperial = locale?.regionCode ? LB_REGIONS.has(locale.regionCode) : false;
  return {
    weightUnit: imperial ? 'lb' : 'kg',
    lengthUnit: imperial ? 'in' : 'cm',
    language: locale?.languageCode === 'es' ? 'es' : 'en',
  };
}

export function getPrefs(): Prefs {
  const row = db.select().from(preferences).where(eq(preferences.id, 1)).get();
  if (row) return row;
  const d = deviceDefaults();
  const fresh: Prefs = { id: 1, ...d, autoFinishHours: 12, programGuideSeen: false, onboarded: false };
  db.insert(preferences).values(fresh).run();
  return fresh;
}

export function updatePrefs(patch: Partial<Omit<Prefs, 'id'>>) {
  getPrefs();
  db.update(preferences).set(patch).where(eq(preferences.id, 1)).run();
  notifyChange();
}
