import type { SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { getRawDb } from '@/db/client';

import { SYNC_TABLES, type SyncColumn, type SyncTable, type SyncTableName } from './tables';

/**
 * Two-way sync between this device's SQLite and Supabase.
 *
 * Every local change is recorded in `sync_changes` by triggers (migration 0005). A sync sends
 * those rows up, then fetches what changed on the server since the last time (by `rev`).
 * Rows are matched by `uid`; when the same row changed on two devices, the one sent last wins.
 */

type Row = Record<string, unknown>;
type Change = { seq: number; uid: string; deleted: number };

/** Rows per request. Lists of ids go in the URL, so keep them short. */
const BATCH = 100;

const local = (): SQLiteDatabase => getRawDb();

const marks = (n: number) => Array.from({ length: n }, () => '?').join(', ');
const quote = (name: string) => `"${name}"`;

// ---------- sync_meta ----------

export async function getMeta(key: string): Promise<string | null> {
  const row = await local().getFirstAsync<{ value: string | null }>(
    'SELECT value FROM sync_meta WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string | null) {
  if (value === null) await local().runAsync('DELETE FROM sync_meta WHERE key = ?', [key]);
  else await local().runAsync('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)', [key, value]);
}

const cursorKey = (table: SyncTableName) => `rev:${table}`;

// ---------- whole-database helpers ----------

/** Whether this device has anything the person made. */
export async function hasLocalData(): Promise<boolean> {
  for (const t of SYNC_TABLES) {
    if (await local().getFirstAsync(`SELECT 1 FROM ${quote(t.name)} LIMIT 1`)) return true;
  }
  return false;
}

/** Whether this account already has data on the server. */
export async function hasRemoteData(client: SupabaseClient): Promise<boolean> {
  for (const t of SYNC_TABLES) {
    const { count, error } = await client
      .from(t.name)
      .select('id', { count: 'exact', head: true })
      .eq('deleted', false);
    if (error) throw new Error(error.message);
    if (count) return true;
  }
  return false;
}

/** Queues every row to be sent, e.g. when this device joins an account for the first time. */
export async function markAllForSync() {
  for (const t of SYNC_TABLES) {
    await local().runAsync(
      `INSERT OR REPLACE INTO sync_changes (tbl, uid, deleted) SELECT ?, uid, 0 FROM ${quote(t.name)} WHERE uid IS NOT NULL`,
      [t.name],
    );
  }
}

/** Forgets what was fetched, so the next sync fetches everything again. */
export async function resetCursors() {
  await local().runAsync(`DELETE FROM sync_meta WHERE key LIKE 'rev:%'`);
}

/** Empties every synced table without sending the deletions anywhere. */
export async function clearLocalData() {
  for (const t of [...SYNC_TABLES].reverse()) {
    await local().runAsync(`DELETE FROM ${quote(t.name)}`);
  }
  await local().runAsync('DELETE FROM sync_changes');
  await resetCursors();
}

// ---------- local id <-> uid ----------

type IdMaps = { toUid: Map<number, string>; toId: Map<string, number> };

async function idMaps(table: SyncTableName): Promise<IdMaps> {
  const rows = await local().getAllAsync<{ id: number; uid: string | null }>(
    `SELECT id, uid FROM ${quote(table)}`,
  );
  const toUid = new Map<number, string>();
  const toId = new Map<string, number>();
  for (const r of rows) {
    if (r.uid === null) continue;
    toUid.set(r.id, r.uid);
    toId.set(r.uid, r.id);
  }
  return { toUid, toId };
}

/** The maps for every table this one points at. */
async function refMaps(table: SyncTable) {
  const maps = new Map<SyncTableName, IdMaps>();
  for (const c of table.columns) {
    if (c.kind === 'ref' && c.to && !maps.has(c.to)) maps.set(c.to, await idMaps(c.to));
  }
  return maps;
}

// ---------- sending ----------

/** The row as the server stores it, or null when a required link points at nothing. */
function toRemote(table: SyncTable, row: Row, maps: Map<SyncTableName, IdMaps>): Row | null {
  const out: Row = { id: row.uid, deleted: false };
  for (const c of table.columns) {
    const v = row[c.name];
    if (v === null || v === undefined) {
      out[c.name] = null;
    } else if (c.kind === 'boolean') {
      out[c.name] = Boolean(v);
    } else if (c.kind === 'ref') {
      const uid = maps.get(c.to!)?.toUid.get(v as number) ?? null;
      if (uid === null && c.required) return null;
      out[c.name] = uid;
    } else {
      out[c.name] = v;
    }
  }
  return out;
}

/**
 * For tables with a per-person unique column (an ingredient's name): when the server already
 * has a row with the same name, this device's row takes over its uid instead of making a second.
 * Returns whether any row changed uid.
 */
async function adoptServerRows(client: SupabaseClient, table: SyncTable, uids: string[]) {
  const key = table.naturalKey!;
  if (uids.length === 0) return false;
  const rows = await local().getAllAsync<{ uid: string; key: string | null }>(
    `SELECT uid, ${quote(key)} AS key FROM ${quote(table.name)} WHERE uid IN (${marks(uids.length)})`,
    uids,
  );
  const byKey = new Map(rows.filter((r) => r.key !== null).map((r) => [r.key!, r.uid]));
  if (byKey.size === 0) return false;

  const { data, error } = await client
    .from(table.name)
    .select(`id, ${key}`)
    .in(key, [...byKey.keys()])
    .eq('deleted', false);
  if (error) throw new Error(error.message);

  let adopted = false;
  for (const remote of (data ?? []) as unknown as Row[]) {
    const mine = byKey.get(remote[key] as string);
    if (!mine || mine === remote.id) continue;
    await local().runAsync(`UPDATE ${quote(table.name)} SET uid = ? WHERE uid = ?`, [
      remote.id as string,
      mine,
    ]);
    await local().runAsync('DELETE FROM sync_changes WHERE tbl = ? AND uid = ?', [table.name, mine]);
    adopted = true;
  }
  return adopted;
}

async function pushTable(client: SupabaseClient, table: SyncTable): Promise<number> {
  let sent = 0;
  for (;;) {
    let changes = await local().getAllAsync<Change>(
      'SELECT seq, uid, deleted FROM sync_changes WHERE tbl = ? ORDER BY seq LIMIT ?',
      [table.name, BATCH],
    );
    if (changes.length === 0) return sent;

    if (table.naturalKey) {
      const alive = changes.filter((c) => !c.deleted).map((c) => c.uid);
      if (await adoptServerRows(client, table, alive)) {
        changes = await local().getAllAsync<Change>(
          'SELECT seq, uid, deleted FROM sync_changes WHERE tbl = ? ORDER BY seq LIMIT ?',
          [table.name, BATCH],
        );
      }
    }

    const alive = changes.filter((c) => !c.deleted).map((c) => c.uid);
    const gone = changes.filter((c) => c.deleted).map((c) => c.uid);

    if (alive.length > 0) {
      const rows = await local().getAllAsync<Row>(
        `SELECT * FROM ${quote(table.name)} WHERE uid IN (${marks(alive.length)})`,
        alive,
      );
      const maps = await refMaps(table);
      const payload = rows.map((r) => toRemote(table, r, maps)).filter((r): r is Row => r !== null);
      if (payload.length > 0) {
        const { error } = await client.from(table.name).upsert(payload);
        if (error) throw new Error(`${table.name}: ${error.message}`);
      }
    }
    if (gone.length > 0) {
      const { error } = await client.from(table.name).update({ deleted: true }).in('id', gone);
      if (error) throw new Error(`${table.name}: ${error.message}`);
    }

    // Only the changes just sent: an edit made meanwhile has a newer seq and goes next time.
    const seqs = changes.map((c) => c.seq);
    await local().runAsync(`DELETE FROM sync_changes WHERE seq IN (${marks(seqs.length)})`, seqs);
    sent += changes.length;
    if (changes.length < BATCH) return sent;
  }
}

// ---------- fetching ----------

type Applied = 'applied' | 'unchanged' | 'skipped' | 'deferred';

/** What a sync changed in to-dos, so their phone alarms can follow. */
type TodoEffects = { touched: Set<number>; droppedAlarms: string[] };

/** The value as SQLite stores it, or `undefined` when a link's row is not on this device yet. */
async function toLocalValue(c: SyncColumn, v: unknown): Promise<SQLiteBindValue | undefined> {
  if (v === null || v === undefined) return null;
  if (c.kind === 'boolean') return v ? 1 : 0;
  if (c.kind === 'ref') {
    const row = await local().getFirstAsync<{ id: number }>(
      `SELECT id FROM ${quote(c.to!)} WHERE uid = ?`,
      [v as string],
    );
    return row ? row.id : undefined;
  }
  return v as SQLiteBindValue;
}

/**
 * Writes one row from the server into SQLite. `last` is the final try for rows whose links
 * were missing the first time: an optional link is then left empty and a required one skips it.
 */
async function applyRemote(
  table: SyncTable,
  remote: Row,
  last: boolean,
  todos: TodoEffects,
): Promise<Applied> {
  const name = quote(table.name);
  const uid = remote.id as string;

  // Changed here and not sent yet: this device's version goes up next and wins.
  const pending = await local().getFirstAsync('SELECT 1 FROM sync_changes WHERE tbl = ? AND uid = ?', [
    table.name,
    uid,
  ]);
  if (pending) return 'skipped';

  const before =
    (await local().getFirstAsync<{ m: number | null }>('SELECT max(seq) AS m FROM sync_changes'))?.m ?? 0;
  // Writing the row fires the change triggers; those records are this sync's own, not edits.
  const forget = (uids: string[]) =>
    local().runAsync(
      `DELETE FROM sync_changes WHERE seq > ? AND tbl = ? AND uid IN (${marks(uids.length)})`,
      [before, table.name, ...uids],
    );

  if (remote.deleted) {
    if (table.name === 'todos') {
      const gone = await local().getFirstAsync<{ alarm_id: string | null }>(
        'SELECT alarm_id FROM todos WHERE uid = ?',
        [uid],
      );
      if (gone?.alarm_id) todos.droppedAlarms.push(gone.alarm_id);
    }
    const result = await local().runAsync(`DELETE FROM ${name} WHERE uid = ?`, [uid]);
    await forget([uid]);
    return result.changes > 0 ? 'applied' : 'unchanged';
  }

  const values: SQLiteBindValue[] = [];
  for (const c of table.columns) {
    let v = await toLocalValue(c, remote[c.name]);
    if (v === undefined) {
      if (!last) return 'deferred';
      if (c.required) return 'skipped';
      v = null;
    }
    values.push(v);
  }

  let existing = await local().getFirstAsync<Row>(`SELECT * FROM ${name} WHERE uid = ?`, [uid]);
  const adoptedFrom: string[] = [];
  if (!existing && table.naturalKey && remote[table.naturalKey] != null) {
    // Same name made on this device before it ever synced: one row, with the server's uid.
    const same = await local().getFirstAsync<Row>(
      `SELECT * FROM ${name} WHERE ${quote(table.naturalKey)} = ?`,
      [remote[table.naturalKey] as string],
    );
    if (same) {
      await local().runAsync(`UPDATE ${name} SET uid = ? WHERE id = ?`, [uid, same.id as number]);
      await local().runAsync('DELETE FROM sync_changes WHERE tbl = ? AND uid = ?', [
        table.name,
        same.uid as string,
      ]);
      adoptedFrom.push(same.uid as string);
      existing = { ...same, uid };
    }
  }

  const columns = table.columns.map((c) => c.name);
  try {
    if (existing) {
      const row = existing;
      if (columns.every((col, i) => (row[col] ?? null) === values[i])) {
        await forget([uid, ...adoptedFrom]);
        return 'unchanged';
      }
      await local().runAsync(
        `UPDATE ${name} SET ${columns.map((col) => `${quote(col)} = ?`).join(', ')} WHERE uid = ?`,
        [...values, uid],
      );
    } else {
      await local().runAsync(
        `INSERT INTO ${name} (uid, ${columns.map(quote).join(', ')}) VALUES (?, ${marks(columns.length)})`,
        [uid, ...values],
      );
    }
  } catch (error) {
    // e.g. renamed on another device to a name this device uses for a different row.
    console.warn(`sync: could not apply ${table.name} ${uid}`, error);
    await forget([uid, ...adoptedFrom]);
    return 'skipped';
  }
  await forget([uid, ...adoptedFrom]);
  if (table.name === 'todos') {
    const row = await local().getFirstAsync<{ id: number }>('SELECT id FROM todos WHERE uid = ?', [uid]);
    if (row) todos.touched.add(row.id);
  }
  return 'applied';
}

async function pullTable(
  client: SupabaseClient,
  table: SyncTable,
  deferred: { table: SyncTable; row: Row }[],
  todos: TodoEffects,
): Promise<number> {
  let applied = 0;
  let cursor = Number((await getMeta(cursorKey(table.name))) ?? 0);
  for (;;) {
    const { data, error } = await client
      .from(table.name)
      .select('*')
      .gt('rev', cursor)
      .order('rev')
      .limit(BATCH);
    if (error) throw new Error(`${table.name}: ${error.message}`);
    const rows = (data ?? []) as Row[];
    if (rows.length === 0) return applied;

    for (const row of rows) {
      const result = await applyRemote(table, row, false, todos);
      if (result === 'applied') applied++;
      else if (result === 'deferred') deferred.push({ table, row });
    }
    cursor = Number(rows[rows.length - 1].rev);
    await setMeta(cursorKey(table.name), String(cursor));
    if (rows.length < BATCH) return applied;
  }
}

// ---------- one sync ----------

export type SyncResult = {
  sent: number;
  /** Tables that got rows from the server. */
  received: Set<SyncTableName>;
  todos: TodoEffects;
};

/** Sends this device's changes, then fetches everyone else's. */
export async function syncWith(client: SupabaseClient): Promise<SyncResult> {
  let sent = 0;
  for (const table of SYNC_TABLES) sent += await pushTable(client, table);

  const received = new Set<SyncTableName>();
  const deferred: { table: SyncTable; row: Row }[] = [];
  const todos: TodoEffects = { touched: new Set(), droppedAlarms: [] };
  for (const table of SYNC_TABLES) {
    if ((await pullTable(client, table, deferred, todos)) > 0) received.add(table.name);
  }
  // Rows whose links arrived later in the same sync (a to-do pointing at the next one).
  for (const { table, row } of deferred) {
    if ((await applyRemote(table, row, true, todos)) === 'applied') received.add(table.name);
  }
  return { sent, received, todos };
}
