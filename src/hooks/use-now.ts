import { useSyncExternalStore } from 'react';

/**
 * One shared clock for every countdown, so the same timer shows the same second everywhere
 * (in the header and on its button). It ticks only while something is watching it.
 */
let now = Date.now();
const listeners = new Set<() => void>();
let interval: ReturnType<typeof setInterval> | null = null;

function tick() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (interval == null) {
    // The stored time may be old: catch up before the first tick.
    now = Date.now();
    interval = setInterval(tick, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && interval != null) {
      clearInterval(interval);
      interval = null;
    }
  };
}

const ignore = () => () => {};
const getNow = () => now;

/** The current time, updated every second while `active`; for countdowns. */
export function useNow(active: boolean): number {
  return useSyncExternalStore(active ? subscribe : ignore, getNow, getNow);
}
