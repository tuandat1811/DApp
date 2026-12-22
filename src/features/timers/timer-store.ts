import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { alarmsSupported, cancelAlarm, clearAlarm, scheduleAlarm } from './alarm';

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

/** Something ringing in the app: a timer that ended or a to-do reminder that is due. */
export type Ringing = {
  id: string;
  label: string;
  /** Its phone notification, cleared when the alarm is turned off. */
  alarmId: string | null;
  kind: 'timer' | 'reminder';
};

type TimerState = {
  running: Timer[];
  /** Alarms waiting to be turned off. */
  ringing: Ringing[];
};

const STORAGE_KEY = 'timers';

const useTimerStore = create<TimerState>(() => ({ running: [], ringing: [] }));

/** A timer that ended longer ago than this ended while the app was not looking. */
const JUST_ENDED_MS = 5000;
/**
 * A timer with no phone alarm (notifications not allowed, or web) that ended while the app was
 * away still rings when the app comes back, unless it ended longer ago than this. On the web that
 * goes for every timer: its notification comes over the network and may not have arrived.
 */
const MISSED_MS = 60 * 60 * 1000;

/** Whether a timer that has ended should still ring in the app. */
function shouldRing(timer: Timer, now: number) {
  const late = now - timer.endsAt;
  return late <= JUST_ENDED_MS || ((timer.alarmId == null || !alarmsSupported) && late <= MISSED_MS);
}

/** Set while the saved timers are being read, so a save cannot overwrite them first. */
let loading: Promise<void> | null = null;

function save() {
  (loading ?? Promise.resolve())
    .then(() => Storage.setItemAsync(STORAGE_KEY, JSON.stringify(useTimerStore.getState().running)))
    .catch(() => {});
}

/**
 * Restores timers that were running when the app was closed. Ones that ended in the meantime
 * are dropped when the phone's notification rang for them; ones without a notification are kept
 * so they ring now (see `collectEnded`).
 */
export function loadTimers() {
  loading = (async () => {
    try {
      const saved = JSON.parse((await Storage.getItemAsync(STORAGE_KEY)) ?? '[]') as Timer[];
      const now = Date.now();
      const kept = saved.filter((t) => t.endsAt > now || shouldRing(t, now));
      // Keep any timer started while this was loading.
      useTimerStore.setState((s) => ({
        running: [...kept.filter((t) => !s.running.some((r) => r.id === t.id)), ...s.running],
      }));
    } catch {
      // Start with none.
    }
  })();
  loading.finally(() => {
    loading = null;
    save();
  });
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

  const alarmId = await scheduleAlarm(endsAt, input.notificationTitle, input.notificationBody);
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

/**
 * Moves timers that have ended out of `running` and rings for them in the app. Waits while the
 * app is in the background, so nothing is missed. Back in the app, a timer that ended a while ago
 * is dropped without ringing when the phone's notification already rang for it.
 */
export function collectEnded(now: number, appActive: boolean) {
  if (!appActive) return;
  const { running, ringing } = useTimerStore.getState();
  const ended = running.filter((t) => t.endsAt <= now);
  if (ended.length === 0) return;
  const ringNow = ended.filter((t) => shouldRing(t, now));
  useTimerStore.setState({
    running: running.filter((t) => t.endsAt > now),
    ringing: [
      ...ringing,
      ...ringNow.map((t): Ringing => ({ id: t.id, label: t.label, alarmId: t.alarmId, kind: 'timer' })),
    ],
  });
  save();
}

/** Rings in the app (once per id) for something other than a timer, e.g. a to-do reminder. */
export function ring(entry: Ringing) {
  useTimerStore.setState((s) =>
    s.ringing.some((r) => r.id === entry.id) ? s : { ringing: [...s.ringing, entry] },
  );
}

export function dismissRinging() {
  // The phone's notification for these may be showing too; turning off the alarm clears it.
  for (const entry of useTimerStore.getState().ringing) {
    if (entry.alarmId) clearAlarm(entry.alarmId);
  }
  useTimerStore.setState({ ringing: [] });
}

export function useRunningTimers() {
  return useTimerStore((s) => s.running);
}

export function useRingingTimers() {
  return useTimerStore((s) => s.ringing);
}
