import { and, asc, eq, lt, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getDb } from '@/db/client';
import { todos, type Todo } from '@/db/schema';
import type { DateKey } from '@/lib/date';

import { dropReminder, skipIfPast, syncReminder, type ReminderResult } from './todo-reminders';

/**
 * To-dos for one day, re-rendering whenever the table changes.
 * When looking at today, unfinished to-dos from earlier days are carried over too.
 */
export function useTodosForDay(day: DateKey, today: DateKey) {
  const includeOverdue = day === today;
  const where = includeOverdue
    ? or(eq(todos.dueDate, day), and(lt(todos.dueDate, day), eq(todos.done, false)))
    : eq(todos.dueDate, day);

  return useLiveQuery(
    getDb().select().from(todos).where(where).orderBy(asc(todos.done), asc(todos.dueDate), asc(todos.id)),
    [day, includeOverdue],
  );
}

export async function addTodo(title: string, day: DateKey) {
  const trimmed = title.trim();
  if (!trimmed) return;
  await getDb().insert(todos).values({ title: trimmed, dueDate: day });
}

/**
 * Ticking a carried-over to-do also moves it to `today`, so it stays on the
 * day it was actually finished instead of vanishing from today's list.
 */
export async function toggleTodo(todo: Todo, today: DateKey) {
  const done = !todo.done;
  const carriedOver = done && todo.dueDate < today;
  if (!done) await skipIfPast(todo.id, todo);
  await getDb()
    .update(todos)
    .set({
      done,
      doneAt: done ? new Date() : null,
      ...(carriedOver ? { dueDate: today } : {}),
    })
    .where(eq(todos.id, todo.id));
  // Done: no reminder. Not done again: the reminder comes back if its time is still ahead.
  if (todo.remindTime) await syncReminder(todo.id);
}

/**
 * Saves the detail sheet: title, day and reminder time in one write, then sets the phone alarm.
 * Returns 'notAllowed' when a reminder was set but notifications are off.
 */
export async function updateTodo(
  id: number,
  changes: { title: string; dueDate: DateKey; remindTime: string | null },
): Promise<ReminderResult> {
  const title = changes.title.trim();
  if (!title) return 'none';
  await skipIfPast(id, changes);
  await getDb()
    .update(todos)
    .set({ title, dueDate: changes.dueDate, remindTime: changes.remindTime })
    .where(eq(todos.id, id));
  return syncReminder(id);
}

export async function deleteTodo(id: number) {
  const db = getDb();
  const [todo] = await db.select({ alarmId: todos.alarmId }).from(todos).where(eq(todos.id, id)).limit(1);
  if (todo) await dropReminder(todo);
  await db.delete(todos).where(eq(todos.id, id));
}
