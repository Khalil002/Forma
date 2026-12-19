import { eq } from 'drizzle-orm';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { db } from '../db/client';
import { notifyChange, useDbQuery } from '../db/events';
import { restTimer } from '../db/schema';

/** TIMER-01..04: one rest timer, stored so it survives the app being closed; a local notification fires when it ends. */

const CHANNEL = 'rest-timer';
let texts = { title: 'Rest over', body: 'Time for your next set.', channel: 'Rest timer' };

export async function setupNotifications(t: typeof texts) {
  texts = t;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t.channel,
      importance: Notifications.AndroidImportance.HIGH, // eslint-disable-line import/namespace
      vibrationPattern: [0, 300, 150, 300],
    });
  }
}

async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

async function schedule(seconds: number): Promise<string | null> {
  try {
    if (!(await ensurePermission())) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title: texts.title, body: texts.body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)), channelId: CHANNEL },
    });
  } catch {
    return null;
  }
}

async function cancel(id: string | null | undefined) {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // already delivered or gone
  }
}

export function getTimer() {
  return db.select().from(restTimer).where(eq(restTimer.id, 1)).get();
}

export async function startRest(workoutId: string, seconds: number) {
  const prev = getTimer();
  await cancel(prev?.notificationId);
  const endsAt = Date.now() + seconds * 1000;
  db.insert(restTimer).values({ id: 1, workoutId, durationS: seconds, status: 'running', endsAt, remainingMs: null, notificationId: null })
    .onConflictDoUpdate({ target: restTimer.id, set: { workoutId, durationS: seconds, status: 'running', endsAt, remainingMs: null, notificationId: null } }).run();
  notifyChange();
  const id = await schedule(seconds);
  if (id) db.update(restTimer).set({ notificationId: id }).where(eq(restTimer.id, 1)).run();
}

export async function adjustRest(deltaS: number) {
  const t = getTimer();
  if (!t || t.endsAt == null) return;
  const endsAt = Math.max(Date.now() + 1000, t.endsAt + deltaS * 1000);
  await cancel(t.notificationId);
  db.update(restTimer).set({ endsAt, durationS: Math.max(1, t.durationS + deltaS), notificationId: null }).where(eq(restTimer.id, 1)).run();
  notifyChange();
  const id = await schedule((endsAt - Date.now()) / 1000);
  if (id) db.update(restTimer).set({ notificationId: id }).where(eq(restTimer.id, 1)).run();
}

export async function stopRest() {
  const t = getTimer();
  if (!t) return;
  db.delete(restTimer).where(eq(restTimer.id, 1)).run();
  notifyChange();
  await cancel(t.notificationId);
}

/** Remaining seconds of the running timer, ticking; clears itself (with a buzz) when it reaches zero. */
export function useRestTimer() {
  const t = useDbQuery(() => getTimer() ?? null);
  const [now, setNow] = useState(() => Date.now());
  const buzzed = useRef<number | null>(null);
  useEffect(() => {
    if (!t) return;
    const h = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(h);
  }, [t]);
  const remainingS = t?.endsAt != null ? Math.max(0, (t.endsAt - now) / 1000) : 0;
  useEffect(() => {
    if (t && t.endsAt != null && remainingS <= 0 && buzzed.current !== t.endsAt) {
      buzzed.current = t.endsAt;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      db.delete(restTimer).where(eq(restTimer.id, 1)).run();
      notifyChange();
    }
  }, [t, remainingS]);
  return t ? { remainingS, durationS: t.durationS, workoutId: t.workoutId } : null;
}
