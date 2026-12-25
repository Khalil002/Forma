import { useMemo, useSyncExternalStore } from 'react';

type Listener = () => void;
const listeners = new Set<Listener>();
let revision = 0;

/** Called by repositories after every committed write, so screens re-read their data. */
export function notifyChange() {
  revision += 1;
  listeners.forEach((l) => l());
}

const subscribe = (l: Listener) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const subscribeNone = () => () => undefined;
const getRevision = () => revision;

/**
 * Runs a synchronous query and re-runs it after every write.
 * When `active` is false (a screen in the background) writes do not re-render it; it catches up when it renders again.
 * `deps` must be primitive values (ids, filters).
 */
export function useDbQuery<T>(query: () => T, deps: (string | number | boolean | null | undefined)[] = [], active = true): T {
  const rev = useSyncExternalStore(active ? subscribe : subscribeNone, getRevision);
  const key = JSON.stringify(deps);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => query(), [rev, key]);
}
