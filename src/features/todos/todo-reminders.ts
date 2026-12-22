import { and, eq, isNotNull } from 'drizzle-orm';
import Storage from 'expo-sqlite/kv-store';

import { getDb } from '@/db/client';
import { todos, type Todo } from '@/db/schema';
import {
  alarmsSupported,
  cancelAlarm,
  clearAlarm,
  scheduleAlarm,
  scheduledAlarmIds,
} from '@/features/timers/alarm';
import { getT } from '@/i18n';
import { fromDateKey, type DateKey } from '@/lib/date';

/** "08:05" from hours and minutes. */
export function toTime(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** [8, 5] from "08:05", or null if it is not a time. */
export function parseTime(time: string): [number, number] | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? [h, min] : null;
}

/** When a to-do's reminder goes off (epoch ms), or null when it has none. */
export function reminderAt(todo: { dueDate: DateKey; remindTime: string | null }): number | null {
  const time = todo.remindTime ? parseTime(todo.remindTime) : null;
  if (!time) return null;
  const date = fromDateKey(todo.dueDate);
  date.setHours(time[0], time[1], 0, 0);
  return date.getTime();
}

const RUNG_KEY = 'rungReminders';

/**
 * Reminders that need no more ringing in the app ("id@time"): ones that already rang, and ones
 * set for a time that had already passed. Saved, so a reload does not ring them again.
 */
let rung = new Set<string>();
export const rungLoaded = Storage.getItemAsync(RUNG_KEY)
  .then((saved) => {
    const now = Date.now();
    const keys = JSON.parse(saved ?? '[]') as string[];
    // Forget ones from more than a day ago.
    rung = new Set(keys.filter((key) => now - Number(key.split('@')[1]) < 86_400_000));
  })
  .catch(() => {});

export function hasRung(id: number, at: number) {
  return rung.has(`${id}@${at}`);
}

export function markRung(id: number, at: number) {
  rung.add(`${id}@${at}`);
  Storage.setItemAsync(RUNG_KEY, JSON.stringify([...rung])).catch(() => {});
}

/**
 * Call before saving a to-do whose reminder may already be past (set for an earlier time, or
 * ticked undone afterwards): the sheet said it will not ring, so the app must not ring for it.
 */
export async function skipIfPast(id: number, todo: { dueDate: DateKey; remindTime: string | null }) {
  const at = reminderAt(todo);
  if (at == null || at > Date.now()) return;
  await rungLoaded;
  markRung(id, at);
}

export type ReminderResult = 'scheduled' | 'notAllowed' | 'none';

/** Per to-do, so two quick changes cannot both schedule an alarm and leave one behind. */
const pending = new Map<number, Promise<ReminderResult>>();

/**
 * Brings a to-do's phone alarm in line with the database: cancels the old one and schedules a
 * new one when the to-do is not done and its reminder is still ahead. Call after every change.
 * Returns 'notAllowed' when a reminder is due but notifications are off.
 */
export function syncReminder(id: number, ask = true): Promise<ReminderResult> {
  const previous = pending.get(id) ?? Promise.resolve('none' as ReminderResult);
  const next = previous.catch(() => 'none' as ReminderResult).then(() => sync(id, ask));
  pending.set(id, next);
  next.finally(() => {
    if (pending.get(id) === next) pending.delete(id);
  });
  return next;
}

async function sync(id: number, ask: boolean): Promise<ReminderResult> {
  const db = getDb();
  const [todo] = await db.select().from(todos).where(eq(todos.id, id)).limit(1);
  if (!todo) return 'none';
  // The old alarm goes either way: not rung yet (cancel), or already showing (clear it, as the
  // task is now done or set for another time).
  if (todo.alarmId) await dropReminder(todo);

  const at = reminderAt(todo);
  const due = !todo.done && at != null && at > Date.now();
  let alarmId: string | null = null;
  // The web has none to set: the server sends those (see features/push/push.web.ts).
  if (due && alarmsSupported) {
    const t = getT().todos;
    alarmId = await scheduleAlarm(at, t.reminderTitle, t.reminderBody(todo.title, todo.remindTime!), ask);
  }
  if (alarmId !== todo.alarmId) {
    await db.update(todos).set({ alarmId }).where(eq(todos.id, id));
  }
  if (!due) return 'none';
  return alarmId ? 'scheduled' : 'notAllowed';
}

/** Cancels a to-do's phone alarm, or takes it off the notification list if it already rang. */
export async function dropReminder(todo: Pick<Todo, 'alarmId'>) {
  if (!todo.alarmId) return;
  await cancelAlarm(todo.alarmId);
  await clearAlarm(todo.alarmId);
}

/** The language the phone alarms' text was last written in. */
const LANGUAGE_KEY = 'remindersLanguage';
let resyncing: Promise<void> | null = null;

/**
 * Brings every upcoming reminder's phone alarm up to date, without asking for permission.
 * Catches the ones that have none (saved while notifications were off, since turned on) or
 * whose alarm the phone lost, and rewrites all of them when the app's language changed.
 */
export function resyncReminders(language: string): Promise<void> {
  if (!alarmsSupported) return Promise.resolve();
  resyncing ??= resync(language)
    .catch(() => {})
    .finally(() => {
      resyncing = null;
    });
  return resyncing;
}

async function resync(language: string) {
  const rows = await getDb()
    .select()
    .from(todos)
    .where(and(eq(todos.done, false), isNotNull(todos.remindTime)));
  const now = Date.now();
  const upcoming = rows.filter((todo) => (reminderAt(todo) ?? 0) > now);
  const languageChanged = (await Storage.getItemAsync(LANGUAGE_KEY)) !== language;
  const waiting = await scheduledAlarmIds();
  for (const todo of upcoming) {
    if (languageChanged || !todo.alarmId || !waiting.has(todo.alarmId)) {
      await syncReminder(todo.id, false);
    }
  }
  await Storage.setItemAsync(LANGUAGE_KEY, language);
}
