import { supabase } from '@/features/sync/supabase';
import { getLocale } from '@/i18n';

import { usePush, type PushStatus } from './push-state';
import { fromBase64Url, toBase64Url } from './web-push';

/**
 * Notifications for the web version while it is closed. A browser cannot set an alarm for later,
 * so the server sends them: this device's address goes to Supabase, which every 15 seconds
 * sends what is due (supabase/migrations/…_push.sql → /api/push → the browser maker → sw.js).
 * To-do reminders are read from the synced to-dos; cooking timers are told to the server here.
 *
 * The browser's own subscription is the on/off switch: no copy of it is kept.
 */

const PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;

/** How long to wait for the service worker on the very first visit. */
const READY_MS = 10_000;

const set = (status: PushStatus, error: string | null = null) => usePush.setState({ status, error });
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function supported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** The service worker, or null when there is none (it is left out during development). */
async function worker(): Promise<ServiceWorkerRegistration | null> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), READY_MS)),
  ]);
}

async function currentSubscription() {
  if (!supported()) return null;
  return (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;
}

/** Tells the server about this device, or updates its time zone, language and account. */
async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  const { error } = await supabase!.rpc('push_subscribe', {
    p_endpoint: endpoint,
    p_p256dh: keys?.p256dh,
    p_auth: keys?.auth,
    p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    p_locale: getLocale(),
  });
  if (error) throw new Error(error.message);
}

const signedIn = async () => (await supabase?.auth.getSession())?.data.session != null;

/**
 * Finds out where things stand, and keeps the server's copy up to date. Call at start, on
 * coming back to the app, and when the account or language changes.
 */
export async function refreshPush() {
  if (!PUBLIC_KEY || !supabase) return set('none');
  if (!supported()) return set('unsupported');
  if (Notification.permission === 'denied') return set('blocked');
  try {
    const subscription = await currentSubscription();
    if (!subscription || Notification.permission !== 'granted' || !(await signedIn())) {
      return set('off');
    }
    await save(subscription);
    set('on');
  } catch (e) {
    // Offline, most likely: it still works if it was saved before, so leave an "on" as it is.
    if (usePush.getState().status !== 'on') set('off', message(e));
  }
}

/** Call straight from a tap: an iPhone only asks for permission then. */
export async function enablePush() {
  if (!PUBLIC_KEY || !supabase || !supported()) return;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return set(permission === 'denied' ? 'blocked' : 'off');
    const registration = await worker();
    if (!registration) return set('unsupported');

    let subscription = await registration.pushManager.getSubscription();
    // Made with an older key: the server could not send to it.
    const key = subscription?.options.applicationServerKey;
    if (subscription && key && toBase64Url(new Uint8Array(key)) !== PUBLIC_KEY) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: fromBase64Url(PUBLIC_KEY),
    });
    await save(subscription);
    set('on');
  } catch (e) {
    set('off', message(e));
  }
}

/** Stops them on this device. */
export async function disablePush() {
  try {
    await forgetPushAccount();
    await (await currentSubscription())?.unsubscribe();
    set('off');
  } catch (e) {
    usePush.setState({ error: message(e) });
  }
}

/**
 * Call before signing out: this device must not keep getting that account's reminders. The
 * browser's subscription stays, so signing in again turns notifications back on.
 */
export async function forgetPushAccount() {
  const subscription = await currentSubscription();
  if (!subscription || !supabase) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint);
}

/** Sends one through the whole chain, so it proves that reminders will arrive. */
export async function sendTestPush(title: string, body: string): Promise<boolean> {
  return (await addPushTimer(Date.now(), title, body)) != null;
}

/** Has the server notify this device at `at`. Null when notifications are off or it failed. */
export async function addPushTimer(at: number, title: string, body: string): Promise<string | null> {
  if (usePush.getState().status !== 'on' || !supabase) return null;
  try {
    const subscription = await currentSubscription();
    if (!subscription) return null;
    const id = crypto.randomUUID();
    const { error } = await supabase.from('push_timers').insert({
      id,
      endpoint: subscription.endpoint,
      title: title.slice(0, 200),
      body: body.slice(0, 500),
      fire_at: new Date(at).toISOString(),
    });
    return error ? null : id;
  } catch {
    return null;
  }
}

/** Calls off a timer's notification, or clears it if it is already showing. */
export async function removePushTimer(id: string) {
  try {
    await supabase?.from('push_timers').delete().eq('id', id);
    const registration = await navigator.serviceWorker?.getRegistration();
    const shown = await registration?.getNotifications({ tag: `timer:${id}` });
    shown?.forEach((notification) => notification.close());
  } catch {
    // It rings once more at worst.
  }
}
