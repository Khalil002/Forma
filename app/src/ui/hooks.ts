import { useIsFocused } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useDbQuery } from '../db/events';
import { getPrefs } from '../repo/preferences';

/** Preferences plus the active locale and translator. */
export function usePrefs() {
  const prefs = useDbQuery(getPrefs);
  const { t, i18n } = useTranslation();
  return { prefs, t, locale: i18n.language, unit: prefs.weightUnit };
}

/** Like useDbQuery, but only refreshes while the screen is focused (for heavy queries on tab screens). */
export function useScreenQuery<T>(query: () => T, deps: (string | number | boolean | null | undefined)[] = []): T {
  const focused = useIsFocused();
  return useDbQuery(query, deps, focused);
}
