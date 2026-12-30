import { useEffect } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Vibration, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { startChime } from './chime';
import { collectEnded, dismissRinging, useRingingTimers, useRunningTimers } from './timer-store';

/** Buzz, pause, buzz… repeated until the alarm is turned off. */
const VIBRATION = [0, 700, 500];

/**
 * Mounted once at the root. Notices timers that end while the app is open and rings for
 * them (and for to-do reminders, see ReminderWatcher): a full-screen alarm that vibrates until
 * turned off (the phone's notification also plays its sound; the web plays a chime). When the app is closed, the
 * notification alone does the ringing.
 */
export function TimerAlarm() {
  const theme = useTheme();
  const t = useT();
  const running = useRunningTimers();
  const ringing = useRingingTimers();

  // Check every second while any timer runs.
  const anyRunning = running.length > 0;
  useEffect(() => {
    if (!anyRunning) return;
    const check = () => collectEnded(Date.now(), AppState.currentState === 'active');
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [anyRunning]);

  const isRinging = ringing.length > 0;
  useEffect(() => {
    if (!isRinging) return;
    Vibration.vibrate(VIBRATION, true);
    const stopChime = startChime();
    return () => {
      Vibration.cancel();
      stopChime();
    };
  }, [isRinging]);

  return (
    <Modal visible={isRinging} transparent animationType="fade" onRequestClose={dismissRinging}>
      <View style={[styles.backdrop, { backgroundColor: theme.scene + 'EE' }]}>
        <ThemedView outlined style={styles.card}>
          <ThemedText style={styles.bell}>⏰</ThemedText>
          <ThemedText type="title" style={styles.center}>
            {ringing.every((r) => r.kind === 'reminder') ? t.timers.reminderRingingTitle : t.timers.ringingTitle}
          </ThemedText>
          {ringing.map((entry) => (
            <ThemedText key={entry.id} themeColor="textSecondary" style={styles.center}>
              {entry.label}
            </ThemedText>
          ))}
          <Pressable
            onPress={dismissRinging}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, { backgroundColor: theme.accent }, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="onAccent">
              {t.timers.dismiss}
            </ThemedText>
          </Pressable>
        </ThemedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: MaxContentWidth / 2,
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.two,
    alignItems: 'stretch',
  },
  bell: {
    fontSize: 56,
    lineHeight: 72,
    textAlign: 'center',
  },
  center: {
    textAlign: 'center',
  },
  button: {
    marginTop: Spacing.three,
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
