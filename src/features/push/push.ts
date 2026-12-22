/**
 * Push notifications are for the web version only (see push.web.ts). The phone app sets the
 * phone's own alarms instead (features/timers/alarm.ts). Same functions, doing nothing.
 */

export async function refreshPush() {}

export async function enablePush() {}

export async function disablePush() {}

export async function forgetPushAccount() {}

export async function sendTestPush(_title: string, _body: string): Promise<boolean> {
  return false;
}

export async function addPushTimer(_at: number, _title: string, _body: string): Promise<string | null> {
  return null;
}

export async function removePushTimer(_id: string) {}
