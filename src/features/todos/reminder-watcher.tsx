import { and, eq, isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/db/client';
import { todos, type Todo } from '@/db/schema';
import { ring } from '@/features/timers/timer-store';
import { useLanguage } from '@/i18n';

import { hasRung, markRung, reminderAt, resyncReminders, rungLoaded } from './todo-reminders';

/** A reminder that went off longer ago than this went off while the app was not looking. */
const JUST_DUE_MS = 5000;
/** A reminder with no phone notification still rings when the app comes back, up to this late. */
const MISSED_MS = 60 * 60 * 1000;
/** setTimeout's longest delay. */
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Rings for to-dos whose reminder is due while the app is open, the same way a cooking timer
 * does. When the app is closed, the phone's notification rings instead (see syncReminder); on
 * the web, or with notifications off, a reminder missed while away rings when the app is back.
 */
export function ReminderWatcher() {
  const { data } = useLiveQuery(
    getDb()
      .select()
      .from(todos)
      .where(and(eq(todos.done, false), isNotNull(todos.remindTime))),
  );
  // Bumped to look again: at the next reminder, and when the app comes back to the front.
  const [wake, setWake] = useState(0);
  const { locale } = useLanguage();

  // Phone alarms: fixed up at startup, after a language change, and on coming back to the app
  // (notifications may have been turned on in the phone's settings meanwhile).
  useEffect(() => {
    resyncReminders(locale);
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setWake((w) => w + 1);
      resyncReminders(locale);
    });
    return () => sub.remove();
  }, [locale]);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    rungLoaded.then(() => {
      if (cancelled) return;
      const next = ringDue(data);
      if (next != null) {
        timeout = setTimeout(() => setWake((w) => w + 1), Math.min(next - Date.now(), MAX_DELAY));
      }
    });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [data, wake]);

  return null;
}

/** Rings for the reminders that are due; returns when the next one is (epoch ms), if any. */
function ringDue(items: Todo[]): number | null {
  const now = Date.now();
  const active = AppState.currentState === 'active';
  let next: number | null = null;
  for (const todo of items) {
    const at = reminderAt(todo);
    if (at == null) continue;
    if (at > now) {
      next = next == null ? at : Math.min(next, at);
      continue;
    }
    const late = now - at;
    const missed = late <= JUST_DUE_MS || (todo.alarmId == null && late <= MISSED_MS);
    // In the background, wait: the phone's notification rings, or it rings here on return.
    if (hasRung(todo.id, at) || !missed || !active) continue;
    markRung(todo.id, at);
    ring({ id: `todo-${todo.id}@${at}`, label: todo.title, alarmId: todo.alarmId, kind: 'reminder' });
  }
  return next;
}
