import { eq } from 'drizzle-orm';
import Storage from 'expo-sqlite/kv-store';

import { getDb } from '@/db/client';
import { todos, type Todo } from '@/db/schema';
import { cancelAlarm, scheduleAlarm } from '@/features/timers/alarm';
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
export function syncReminder(id: number): Promise<ReminderResult> {
  const previous = pending.get(id) ?? Promise.resolve('none' as ReminderResult);
  const next = previous.catch(() => 'none' as ReminderResult).then(() => sync(id));
  pending.set(id, next);
  next.finally(() => {
    if (pending.get(id) === next) pending.delete(id);
  });
  return next;
}

async function sync(id: number): Promise<ReminderResult> {
  const db = getDb();
  const [todo] = await db.select().from(todos).where(eq(todos.id, id)).limit(1);
  if (!todo) return 'none';
  if (todo.alarmId) await cancelAlarm(todo.alarmId);

  const at = reminderAt(todo);
  const due = !todo.done && at != null && at > Date.now();
  let alarmId: string | null = null;
  if (due) {
    const t = getT().todos;
    alarmId = await scheduleAlarm(at, t.reminderTitle, t.reminderBody(todo.title, todo.remindTime!));
  }
  if (alarmId !== todo.alarmId) {
    await db.update(todos).set({ alarmId }).where(eq(todos.id, id));
  }
  if (!due) return 'none';
  return alarmId ? 'scheduled' : 'notAllowed';
}

/** Cancels the phone alarm of a to-do that is about to be deleted. */
export async function dropReminder(todo: Pick<Todo, 'alarmId'>) {
  if (todo.alarmId) await cancelAlarm(todo.alarmId);
}
