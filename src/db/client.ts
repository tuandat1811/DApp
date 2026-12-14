import type { SQL } from 'drizzle-orm';
import { SQLiteAsyncDialect } from 'drizzle-orm/sqlite-core';
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy';
import { openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import * as schema from './schema';

/**
 * Drizzle on top of expo-sqlite's async API, on every platform.
 *
 * Not drizzle-orm/expo-sqlite: that driver is synchronous, and synchronous SQLite calls on the
 * web need SharedArrayBuffer, which Safari (so every iPhone browser) only offers to pages
 * served with special headers, and not reliably to apps added to the home screen.
 */
export type Database = SqliteRemoteDatabase<typeof schema>;

let instance: Database | null = null;
let raw: SQLiteDatabase | null = null;
let opening: Promise<Database> | null = null;

/** Opens the database once. */
export function openDb(): Promise<Database> {
  opening ??= (async () => {
    // enableChangeListener lets useDbQuery re-run when rows change.
    const expoDb = await openDatabaseAsync('dapp.db', { enableChangeListener: true });
    await expoDb.execAsync('PRAGMA foreign_keys = ON;');
    raw = expoDb;
    instance = drizzle(
      async (query, params, method) => {
        const values = params as SQLiteBindValue[];
        if (method === 'run') {
          await expoDb.runAsync(query, values);
          return { rows: [] };
        }
        // Drizzle maps columns by position, so rows come back as arrays.
        const statement = await expoDb.prepareAsync(query);
        try {
          const result = await statement.executeForRawResultAsync(values);
          const rows = await result.getAllAsync();
          // 'get' wants the one row itself (undefined when there is none).
          return { rows: method === 'get' ? (rows[0] as unknown as unknown[]) : rows };
        } finally {
          await statement.finalizeAsync();
        }
      },
      { schema },
    );
    return instance;
  })();
  return opening;
}

/** The open database. Only valid after `openDb()` resolved, which the root layout waits for. */
export function getDb(): Database {
  if (!instance) throw new Error('Database is not open yet; call openDb() first.');
  return instance;
}

/** The same database without Drizzle, for plain SQL across tables chosen at run time (sync). */
export function getRawDb(): SQLiteDatabase {
  if (!raw) throw new Error('Database is not open yet; call openDb() first.');
  return raw;
}

const dialect = new SQLiteAsyncDialect();

/**
 * A hand-written query's rows as objects keyed by column name. (Drizzle's own `db.all(sql)`
 * hands back this driver's raw rows, which are arrays.)
 */
export function allRows<T>(query: SQL): Promise<T[]> {
  const { sql, params } = dialect.sqlToQuery(query);
  return getRawDb().getAllAsync<T>(sql, params as SQLiteBindValue[]);
}
