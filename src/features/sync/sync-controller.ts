import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { clearAllIngredientChecks } from '@/features/recipes/ingredient-checks';
import { forgetPushAccount } from '@/features/push/push';
import { cancelAlarm, clearAlarm } from '@/features/timers/alarm';
import { resyncReminders, syncReminder } from '@/features/todos/todo-reminders';
import { getRawDb } from '@/db/client';
import { getLocale } from '@/i18n';

import {
  clearLocalData,
  getMeta,
  hasLocalData,
  hasRemoteData,
  markAllForSync,
  resetCursors,
  setMeta,
  syncWith,
  type SyncResult,
} from './sync-engine';
import { supabase } from './supabase';

export type SyncStatus =
  /** Built without Supabase settings. */
  | 'disabled'
  | 'signedOut'
  /** First sign-in on a device that has its own data while the account has some too. */
  | 'choose'
  | 'idle'
  | 'syncing'
  | 'error';

type SyncState = {
  status: SyncStatus;
  email: string | null;
  lastSyncedAt: number | null;
  error: string | null;
};

export const useSync = create<SyncState>(() => ({
  status: supabase ? 'signedOut' : 'disabled',
  email: null,
  lastSyncedAt: null,
  error: null,
}));

/** The account this device's data was last synced with. */
const ACCOUNT_KEY = 'account';

let session: Session | null = null;
let running: Promise<void> | null = null;
let again = false;

const set = (s: Partial<SyncState>) => useSync.setState(s);
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Called whenever the sign-in changes (see SyncManager). */
export function onSession(next: Session | null) {
  const changedUser = next?.user.id !== session?.user.id;
  session = next;
  if (!supabase) return;
  if (!next) {
    set({ status: 'signedOut', email: null, error: null });
    return;
  }
  set({ email: next.user.email ?? null });
  if (changedUser) {
    set({ status: 'idle', error: null });
    syncNow();
  }
}

/**
 * Makes sure this device's data belongs to the signed-in account. False when the person must
 * first choose what happens to it (status 'choose').
 */
async function linkAccount(userId: string): Promise<boolean> {
  const linked = await getMeta(ACCOUNT_KEY);
  if (linked === userId) return true;
  if (linked !== null) {
    // Another account was used here before: start over with this one.
    await resetCursors();
  }
  if ((await hasLocalData()) && (await hasRemoteData(supabase!))) {
    set({ status: 'choose', error: null });
    return false;
  }
  await markAllForSync();
  await setMeta(ACCOUNT_KEY, userId);
  return true;
}

/**
 * The answer to 'choose': `merge` sends this device's data up and keeps both; `useAccount`
 * replaces this device's data with the account's.
 */
export async function chooseFirstSync(choice: 'merge' | 'useAccount') {
  if (!session) return;
  try {
    if (choice === 'useAccount') {
      await dropAllAlarms();
      await clearLocalData();
      await clearAllIngredientChecks();
    } else {
      await markAllForSync();
    }
    await setMeta(ACCOUNT_KEY, session.user.id);
    set({ status: 'idle', error: null });
    await syncNow();
  } catch (e) {
    set({ status: 'error', error: message(e) });
  }
}

async function dropAllAlarms() {
  const rows = await getRawDb().getAllAsync<{ alarm_id: string }>(
    'SELECT alarm_id FROM todos WHERE alarm_id IS NOT NULL',
  );
  for (const { alarm_id } of rows) {
    await cancelAlarm(alarm_id);
    await clearAlarm(alarm_id);
  }
}

/**
 * Syncs now, or right after the sync that is running. Does nothing while signed out or while
 * waiting for the first-sync choice.
 */
export function syncNow(): Promise<void> {
  const { status } = useSync.getState();
  if (!supabase || !session || status === 'choose' || status === 'signedOut') {
    return Promise.resolve();
  }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      set({ status: 'syncing' });
      try {
        if (!(await linkAccount(session!.user.id))) return;
        const result = await syncWith(supabase);
        await afterSync(result);
        set({ status: 'idle', lastSyncedAt: Date.now(), error: null });
      } catch (e) {
        set({ status: 'error', error: message(e) });
        again = false;
      }
    } while (again && session);
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Phone alarms follow to-dos changed on another device. */
async function afterSync({ todos }: SyncResult) {
  for (const id of todos.droppedAlarms) {
    await cancelAlarm(id);
    await clearAlarm(id);
  }
  for (const id of todos.touched) await syncReminder(id, false);
  if (todos.touched.size > 0) await resyncReminders(getLocale());
}

// ---------- account ----------

function client() {
  if (!supabase) throw new Error('Supabase is not set up');
  return supabase;
}

export async function signIn(email: string, password: string) {
  const { error } = await client().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** Returns whether the account still needs its email confirmed before signing in. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await client().auth.signUp({ email, password });
  if (error) throw error;
  return data.session === null;
}

/** Stops syncing. This device keeps its data. */
export async function signOut() {
  // Best effort: signing out must work without a connection too.
  await forgetPushAccount().catch(() => {});
  await client().auth.signOut();
}
