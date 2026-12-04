import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * The phone's own alarm for a timer or a to-do reminder: a local notification scheduled for that
 * time, so it rings even when the app is in the background or closed. Works in Expo Go.
 */

const CHANNEL_ID = 'timers';

/** Called once at startup. */
export function setUpAlarms() {
  // While the app is open, still show the banner and play the sound.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    // A channel of its own, loud enough to hear over a stove fan.
    Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Hẹn giờ & nhắc việc / Timers & reminders',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 500, 300, 500, 300, 500],
      enableVibrate: true,
    }).catch(() => {});
  }
}

/** Asks once; true when notifications may be shown. */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Schedules the alarm. Returns its id, or null when notifications are not allowed
 * (the timer then only rings while the app is open).
 */
export async function scheduleAlarm(endsAt: number, title: string, body: string): Promise<string | null> {
  try {
    if (!(await ensurePermission())) return null;
    // Checked after the permission prompt, which may have been open for a while.
    // Too late to schedule: it rings in the app instead.
    if (endsAt - Date.now() < 1000) return null;
    // A clock time rather than "in N seconds", so the alarm keeps to the clock even days ahead.
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endsAt,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}

/** Cancels an alarm that has not rung yet. */
export async function cancelAlarm(id: string) {
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Removes an alarm that already rang from the phone's notification list. */
export async function clearAlarm(id: string) {
  await Notifications.dismissNotificationAsync(id).catch(() => {});
}

export const alarmsSupported = true;
