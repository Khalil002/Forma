/** Hands the exercise picker's selection back to the screen that opened it. */
type Callback = (exerciseIds: string[]) => void;
let pending: { cb: Callback; single: boolean } | null = null;

export function openPicker(cb: Callback, single = false) {
  pending = { cb, single };
}

export function pickerMode(): { single: boolean } {
  return { single: pending?.single ?? false };
}

export function completePicker(ids: string[]) {
  const p = pending;
  pending = null;
  if (p && ids.length > 0) p.cb(ids);
}

export function cancelPicker() {
  pending = null;
}
