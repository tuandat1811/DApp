import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';

import * as schema from './schema';

export type Database = ExpoSQLiteDatabase<typeof schema>;

let instance: Database | null = null;
let opening: Promise<Database> | null = null;

/**
 * Opens the database once. It has to be async: on web, SQLite runs in a worker
 * that is not ready at import time, so a synchronous open would throw.
 */
export function openDb(): Promise<Database> {
  opening ??= (async () => {
    // enableChangeListener lets Drizzle's useLiveQuery re-render when rows change.
    const expoDb = await openDatabaseAsync('dapp.db', { enableChangeListener: true });
    await expoDb.execAsync('PRAGMA foreign_keys = ON;');
    instance = drizzle(expoDb, { schema });
    return instance;
  })();
  return opening;
}

/** The open database. Only valid after `openDb()` resolved, which the root layout waits for. */
export function getDb(): Database {
  if (!instance) throw new Error('Database is not open yet; call openDb() first.');
  return instance;
}
