import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { cancelAlarm, scheduleAlarm } from './alarm';

export type Timer = {
  id: string;
  /** What it is for, e.g. "Phở bò · Bước 3". */
  label: string;
  /** Identifies the button that started it: recipe, step and length. */
  key: string;
  seconds: number;
  /** Epoch ms. */
  endsAt: number;
  /** The scheduled phone notification, if notifications are allowed. */
  alarmId: string | null;
};

type TimerState = {
  running: Timer[];
  /** Timers that ended while the app was open, waiting to be turned off. */
  ringing: Timer[];
};

const STORAGE_KEY = 'timers';

const useTimerStore = create<TimerState>(() => ({ running: [], ringing: [] }));

function save() {
  Storage.setItemAsync(STORAGE_KEY, JSON.stringify(useTimerStore.getState().running)).catch(() => {});
}

/**
 * Restores timers that were running when the app was closed. Ones that ended in the meantime
 * are dropped: the phone's notification already rang for them.
 */
export async function loadTimers() {
  try {
    const saved = JSON.parse((await Storage.getItemAsync(STORAGE_KEY)) ?? '[]') as Timer[];
    const now = Date.now();
    useTimerStore.setState({ running: saved.filter((t) => t.endsAt > now) });
    save();
  } catch {
    // Start with none.
  }
}

/** Starts a timer and schedules its phone alarm. Returns false if notifications are not allowed. */
export async function startTimer(input: {
  key: string;
  label: string;
  seconds: number;
  notificationTitle: string;
  notificationBody: string;
}): Promise<boolean> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const endsAt = Date.now() + input.seconds * 1000;
  const timer: Timer = { id, key: input.key, label: input.label, seconds: input.seconds, endsAt, alarmId: null };
  // Shown at once; the alarm id is filled in when the phone has scheduled it.
  useTimerStore.setState((s) => ({ running: [...s.running, timer] }));
  save();

  const alarmId = await scheduleAlarm(input.seconds, input.notificationTitle, input.notificationBody);
  const stillRunning = useTimerStore.getState().running.some((t) => t.id === id);
  if (!stillRunning) {
    // Cancelled while the alarm was being scheduled.
    if (alarmId) cancelAlarm(alarmId);
  } else {
    useTimerStore.setState((s) => ({
      running: s.running.map((t) => (t.id === id ? { ...t, alarmId } : t)),
    }));
    save();
  }
  return alarmId != null;
}

export function cancelTimer(id: string) {
  const timer = useTimerStore.getState().running.find((t) => t.id === id);
  if (timer?.alarmId) cancelAlarm(timer.alarmId);
  useTimerStore.setState((s) => ({ running: s.running.filter((t) => t.id !== id) }));
  save();
}

/** A timer that ended longer ago than this ended while the app was not looking. */
const JUST_ENDED_MS = 5000;

/**
 * Moves timers that have ended out of `running`. Ones that ended just now ring in the app
 * (when `appActive`); ones that ended while the app was in the background are dropped,
 * since the phone's notification already rang for them.
 */
export function collectEnded(now: number, appActive: boolean) {
  const { running, ringing } = useTimerStore.getState();
  const ended = running.filter((t) => t.endsAt <= now);
  if (ended.length === 0) return;
  const ringNow = appActive ? ended.filter((t) => now - t.endsAt <= JUST_ENDED_MS) : [];
  useTimerStore.setState({
    running: running.filter((t) => t.endsAt > now),
    ringing: [...ringing, ...ringNow],
  });
  save();
}

export function dismissRinging() {
  useTimerStore.setState({ ringing: [] });
}

export function useRunningTimers() {
  return useTimerStore((s) => s.running);
}

export function useRingingTimers() {
  return useTimerStore((s) => s.ringing);
}
