import { and, asc, eq, lt, or, sql } from 'drizzle-orm';
import { useDbQuery } from '@/db/use-db-query';
import { useLiveQuery } from '@/db/use-live-query';

import { getDb } from '@/db/client';
import { todos, type Repeat, type Todo } from '@/db/schema';
import type { DateKey } from '@/lib/date';

import { nextDueDate } from './repeat';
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

/** Which days have to-dos: 'open' while something is left to do, 'done' when all are ticked. */
export function useTodoDays() {
  return useDbQuery(
    async () => {
      const rows = await getDb()
        .select({ day: todos.dueDate, open: sql<number>`sum(${todos.done} = 0)` })
        .from(todos)
        .groupBy(todos.dueDate);
      return Object.fromEntries(rows.map((r) => [r.day, r.open > 0 ? 'open' : 'done'] as const));
    },
    [],
    ['todos'],
    {} as { [day: DateKey]: 'open' | 'done' },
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
  const db = getDb();
  const done = !todo.done;
  const carriedOver = done && todo.dueDate < today;
  if (!done) await skipIfPast(todo.id, todo);
  // A repeating to-do brings the next one in when ticked off, and takes it back when un-ticked.
  const nextId = done ? await addNext(todo, today) : todo.nextId;
  if (!done && nextId != null) await takeBack(nextId);
  await db
    .update(todos)
    .set({
      done,
      doneAt: done ? new Date() : null,
      nextId: done ? nextId : null,
      ...(carriedOver ? { dueDate: today } : {}),
    })
    .where(eq(todos.id, todo.id));
  // Done: no reminder. Not done again: the reminder comes back if its time is still ahead.
  if (todo.remindTime) await syncReminder(todo.id);
}

/** Adds the next one of a repeating to-do; returns its id, or null when it does not repeat. */
async function addNext(todo: Todo, today: DateKey): Promise<number | null> {
  if (!todo.repeat) return null;
  const [next] = await getDb()
    .insert(todos)
    .values({
      title: todo.title,
      note: todo.note,
      dueDate: nextDueDate(todo.dueDate, todo.repeat, today),
      remindTime: todo.remindTime,
      repeat: todo.repeat,
    })
    .returning({ id: todos.id });
  if (todo.remindTime) await syncReminder(next.id);
  return next.id;
}

/** Removes the next one again, unless it was already done (then it is real work, kept). */
async function takeBack(id: number) {
  const db = getDb();
  const [next] = await db.select().from(todos).where(eq(todos.id, id)).limit(1);
  if (!next || next.done || next.nextId != null) return;
  await dropReminder(next);
  await db.delete(todos).where(eq(todos.id, id));
}

/**
 * Saves the detail sheet: title, day and reminder time in one write, then sets the phone alarm.
 * Returns 'notAllowed' when a reminder was set but notifications are off.
 */
export async function updateTodo(
  id: number,
  changes: { title: string; dueDate: DateKey; remindTime: string | null; repeat: Repeat | null },
): Promise<ReminderResult> {
  const title = changes.title.trim();
  if (!title) return 'none';
  await skipIfPast(id, changes);
  await getDb()
    .update(todos)
    .set({
      title,
      dueDate: changes.dueDate,
      remindTime: changes.remindTime,
      repeat: changes.repeat,
    })
    .where(eq(todos.id, id));
  return syncReminder(id);
}

export async function deleteTodo(id: number) {
  const db = getDb();
  const [todo] = await db.select({ alarmId: todos.alarmId }).from(todos).where(eq(todos.id, id)).limit(1);
  if (todo) await dropReminder(todo);
  await db.delete(todos).where(eq(todos.id, id));
}
