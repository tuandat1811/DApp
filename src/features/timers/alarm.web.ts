import { addPushTimer, removePushTimer } from '@/features/push/push';

import { setUpChime } from './chime';

/**
 * A web page cannot set an alarm for later, so with notifications turned on (Settings) the
 * server sends one when a timer ends. Without them, timers only ring while the page is open
 * (see TimerAlarm). To-do reminders do not go through here: the server reads those from the
 * synced to-dos (see features/push/push.web.ts).
 */

export function setUpAlarms() {
  setUpChime();
}

export async function scheduleAlarm(
  endsAt: number,
  title: string,
  body: string,
  _ask = true,
): Promise<string | null> {
  return addPushTimer(endsAt, title, body);
}

export async function scheduledAlarmIds(): Promise<Set<string>> {
  return new Set();
}

export async function cancelAlarm(id: string) {
  await removePushTimer(id);
}

export async function clearAlarm(id: string) {
  await removePushTimer(id);
}

/** False: the device itself cannot be relied on to ring while the app is closed. */
export const alarmsSupported = false;
