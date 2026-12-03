import { and, asc, eq, lt, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getDb } from '@/db/client';
import { todos, type Todo } from '@/db/schema';
import type { DateKey } from '@/lib/date';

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
  await getDb()
    .update(todos)
    .set({
      done,
      doneAt: done ? new Date() : null,
      ...(carriedOver ? { dueDate: today } : {}),
    })
    .where(eq(todos.id, todo.id));
}

export async function renameTodo(id: number, title: string) {
  const trimmed = title.trim();
  if (!trimmed) return;
  await getDb().update(todos).set({ title: trimmed }).where(eq(todos.id, id));
}

export async function moveTodo(id: number, day: DateKey) {
  await getDb().update(todos).set({ dueDate: day }).where(eq(todos.id, id));
}

export async function deleteTodo(id: number) {
  await getDb().delete(todos).where(eq(todos.id, id));
}
