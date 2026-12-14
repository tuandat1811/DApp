import { useEffect, useState } from 'react';

import type { Database } from './client';

type Bundle = {
  journal: { entries: { idx: number; when: number; tag: string; breakpoints: boolean }[] };
  migrations: Record<string, string>;
};

type MigrationMeta = { sql: string[]; bps: boolean; folderMillis: number; hash: string };

type Migrator = {
  dialect: { migrate(migrations: MigrationMeta[], session: unknown): Promise<void> };
  session: unknown;
};

/**
 * Applies the bundled Drizzle migrations, the way drizzle-orm/expo-sqlite/migrator does but
 * for the async driver. Same `__drizzle_migrations` table, so phones that ran the old migrator
 * carry on from where they were.
 */
export async function migrate(db: Database, { journal, migrations }: Bundle) {
  const metas: MigrationMeta[] = journal.entries.map((entry) => {
    const query = migrations[`m${entry.idx.toString().padStart(4, '0')}`];
    if (!query) throw new Error(`Missing migration: ${entry.tag}`);
    return {
      sql: query.split('--> statement-breakpoint'),
      bps: entry.breakpoints,
      folderMillis: entry.when,
      hash: '',
    };
  });
  // dialect and session are Drizzle internals, the same ones its own migrators use.
  const internals = db as unknown as Migrator;
  await internals.dialect.migrate(metas, internals.session);
}

export function useMigrations(db: Database, bundle: Bundle) {
  const [state, setState] = useState<{ success: boolean; error?: Error }>({ success: false });
  useEffect(() => {
    migrate(db, bundle).then(
      () => setState({ success: true }),
      (error: Error) => setState({ success: false, error }),
    );
    // Runs once per open database.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);
  return state;
}
