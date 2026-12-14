import { isNotNull, sql } from 'drizzle-orm';

import { allRows, getDb } from '@/db/client';
import { todos } from '@/db/schema';
import { clearAllIngredientChecks } from '@/features/recipes/ingredient-checks';
import { cancelAlarm, clearAlarm } from '@/features/timers/alarm';
import { resyncReminders, skipIfPast } from '@/features/todos/todo-reminders';
import { getLocale } from '@/i18n';

/**
 * Tables in the order they are filled: every table comes after the ones it points to.
 * Emptied in the opposite order.
 */
const TABLES = [
  'ingredients',
  'todos',
  'recipes',
  'recipe_ingredients',
  'recipe_steps',
  'pantry_items',
  'shopping_items',
  'product_codes',
] as const;
type Table = (typeof TABLES)[number];

/** Tables added after the first backups were made: an older backup simply has none. */
const LATER_TABLES: ReadonlySet<Table> = new Set(['product_codes']);

type Row = Record<string, unknown>;

export type Backup = {
  app: 'dapp';
  version: 1;
  /** ISO time. */
  exportedAt: string;
  tables: Record<Table, Row[]>;
};

export type BackupSummary = {
  exportedAt: string;
  todos: number;
  recipes: number;
  pantryItems: number;
  shoppingItems: number;
};

const table = (name: Table) => sql.identifier(name);

/** Columns pointing at another table's id; `required` ones cannot be empty. */
const LINKS: Partial<Record<Table, { column: string; to: Table; required: boolean }[]>> = {
  todos: [{ column: 'next_id', to: 'todos', required: false }],
  recipe_ingredients: [
    { column: 'recipe_id', to: 'recipes', required: true },
    { column: 'ingredient_id', to: 'ingredients', required: true },
  ],
  recipe_steps: [{ column: 'recipe_id', to: 'recipes', required: true }],
  pantry_items: [{ column: 'ingredient_id', to: 'ingredients', required: true }],
  shopping_items: [
    { column: 'ingredient_id', to: 'ingredients', required: false },
    { column: 'recipe_id', to: 'recipes', required: false },
  ],
  product_codes: [{ column: 'ingredient_id', to: 'ingredients', required: true }],
};

/**
 * The row as it can be stored, or null to leave it out: a row left behind by something deleted
 * (its link points nowhere) would otherwise make the whole restore fail.
 */
function linkedRow(name: Table, row: Row, ids: Record<Table, Set<unknown>>): Row | null {
  let out = row;
  for (const link of LINKS[name] ?? []) {
    const value = row[link.column];
    if (value == null || ids[link.to].has(value)) continue;
    if (link.required) return null;
    out = { ...out, [link.column]: null };
  }
  return out;
}

/** Everything the app stores, as the rows are in the database (dates as numbers, lists as JSON text). */
export async function createBackup(): Promise<string> {
  const tables = {} as Record<Table, Row[]>;
  for (const name of TABLES) {
    tables[name] = await allRows<Row>(sql`select * from ${table(name)}`);
  }
  const backup: Backup = {
    app: 'dapp',
    version: 1,
    exportedAt: new Date().toISOString(),
    tables,
  };
  return JSON.stringify(backup);
}

export function backupFileName(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `dapp-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

/** Reads a backup file's text; null when it is not a backup made by this app. */
export function parseBackup(text: string): Backup | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const b = data as Partial<Backup>;
  if (b.app !== 'dapp' || b.version !== 1 || typeof b.tables !== 'object' || b.tables === null) {
    return null;
  }
  for (const name of TABLES) {
    if (b.tables[name] === undefined && LATER_TABLES.has(name)) b.tables[name] = [];
    const rows = b.tables[name];
    if (!Array.isArray(rows) || rows.some((r) => typeof r !== 'object' || r === null)) return null;
  }
  return b as Backup;
}

export function summarize(backup: Backup): BackupSummary {
  return {
    exportedAt: backup.exportedAt,
    todos: backup.tables.todos.length,
    recipes: backup.tables.recipes.length,
    pantryItems: backup.tables.pantry_items.length,
    shoppingItems: backup.tables.shopping_items.length,
  };
}

/**
 * Replaces everything with the backup, all or nothing. Columns the backup does not have get
 * their defaults (a backup from an older version); columns this version does not know are skipped.
 */
export async function restoreBackup(backup: Backup) {
  const db = getDb();

  const columns = {} as Record<Table, Set<string>>;
  for (const name of TABLES) {
    const info = await allRows<{ name: string }>(sql`pragma table_info(${table(name)})`);
    columns[name] = new Set(info.map((c) => c.name));
  }

  // The phone's alarms belong to the to-dos being replaced.
  const old = await db
    .select({ alarmId: todos.alarmId })
    .from(todos)
    .where(isNotNull(todos.alarmId));
  for (const { alarmId } of old) {
    await cancelAlarm(alarmId!);
    await clearAlarm(alarmId!);
  }

  const ids = {} as Record<Table, Set<unknown>>;
  for (const name of TABLES) ids[name] = new Set(backup.tables[name].map((r) => r.id));

  try {
    await db.transaction(async (tx) => {
      for (const name of [...TABLES].reverse()) await tx.run(sql`delete from ${table(name)}`);
      for (const name of TABLES) {
        for (const saved of backup.tables[name]) {
          const row = linkedRow(name, saved, ids);
          if (!row) continue;
          const keys = Object.keys(row).filter((k) => columns[name].has(k));
          if (keys.length === 0) continue;
          const values = keys.map((k) => {
            const v = row[k];
            // Alarms from the backup are not on this phone; they are scheduled again below.
            if (name === 'todos' && k === 'alarm_id') return null;
            return v === undefined || (typeof v === 'object' && v !== null) ? JSON.stringify(v) : v;
          });
          await tx.run(
            sql`insert into ${table(name)} (${sql.join(
              keys.map((k) => sql.identifier(k)),
              sql`, `,
            )}) values (${sql.join(
              values.map((v) => sql`${v}`),
              sql`, `,
            )})`,
          );
        }
      }
    });
  } catch (error) {
    // Nothing was replaced: the old to-dos get their alarms back.
    await resyncReminders(getLocale());
    throw error;
  }

  await clearAllIngredientChecks();

  // Reminders already past do not ring for the restored to-dos; upcoming ones get alarms.
  const reminders = await db
    .select({
      id: todos.id,
      dueDate: todos.dueDate,
      remindTime: todos.remindTime,
    })
    .from(todos)
    .where(isNotNull(todos.remindTime));
  for (const todo of reminders) await skipIfPast(todo.id, todo);
  await resyncReminders(getLocale());
}
