/**
 * The web version has no scheduled notifications: timers only ring while the page is open
 * (see TimerAlarm). Same functions as alarm.ts, doing nothing.
 */

export function setUpAlarms() {}

export async function scheduleAlarm(
  _endsAt: number,
  _title: string,
  _body: string,
  _ask = true,
): Promise<string | null> {
  return null;
}

export async function scheduledAlarmIds(): Promise<Set<string>> {
  return new Set();
}

export async function cancelAlarm(_id: string) {}

export async function clearAlarm(_id: string) {}

export const alarmsSupported = false;
