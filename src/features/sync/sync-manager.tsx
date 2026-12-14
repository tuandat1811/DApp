import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { onSession, syncNow, useSync } from './sync-controller';
import { supabase } from './supabase';
import { SYNC_TABLE_NAMES } from './tables';

/** Waits for a quiet moment: typing a shopping list should not send one request per item. */
const LOCAL_DELAY_MS = 2000;
const REMOTE_DELAY_MS = 500;

/**
 * Keeps this device in sync while the app runs: at start, when it comes back to the front,
 * shortly after a local change, and when another device changes something (Supabase Realtime).
 * Renders nothing.
 */
export function SyncManager() {
  const account = useSync((s) => s.email);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Not awaited inside the callback: supabase-js warns against calling it from here directly.
      setTimeout(() => onSession(session), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || account === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(syncNow, ms);
    };

    const tables = new Set<string>(SYNC_TABLE_NAMES);
    const db = addDatabaseChangeListener(({ tableName }) => {
      if (tables.has(tableName)) later(LOCAL_DELAY_MS);
    });

    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') later(0);
    });

    const online = () => later(0);
    if (Platform.OS === 'web') window.addEventListener('online', online);

    // Row-level security means only this account's changes arrive here.
    const channel = supabase.channel('dapp-sync');
    for (const table of SYNC_TABLE_NAMES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () =>
        later(REMOTE_DELAY_MS),
      );
    }
    channel.subscribe();

    return () => {
      clearTimeout(timer);
      db.remove();
      app.remove();
      if (Platform.OS === 'web') window.removeEventListener('online', online);
      supabase?.removeChannel(channel);
    };
  }, [account]);

  return null;
}
