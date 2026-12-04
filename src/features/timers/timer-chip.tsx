import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { alarmsSupported } from './alarm';
import { findDurations } from './durations';
import { formatCountdown, formatDuration } from './format';
import { cancelTimer, startTimer, useRunningTimers } from './timer-store';

/** The permission hint is shown once per app session, not on every timer. */
let warnedAboutPermission = false;

/** True the first time it is called in this app session. */
function firstPermissionWarning() {
  if (warnedAboutPermission) return false;
  warnedAboutPermission = true;
  return true;
}

type Props = {
  /** Identifies the step, e.g. "recipe-12-step-3"; each duration in it gets its own key. */
  stepKey: string;
  /** What the timer is for, shown while it runs and in the alarm. */
  label: string;
  /** The step's text; a button is shown for each time written in it. */
  text: string;
  /** Larger buttons, for cooking mode. */
  large?: boolean;
};

/** "⏱ 15 phút" buttons for the times written in a recipe step; nothing if it has none. */
export function StepTimers({ stepKey, label, text, large = false }: Props) {
  const durations = findDurations(text);
  if (durations.length === 0) return null;
  return (
    <View style={styles.row}>
      {durations.map((d) => (
        <TimerButton
          key={d.seconds}
          timerKey={`${stepKey}-${d.seconds}`}
          label={label}
          seconds={d.seconds}
          large={large}
        />
      ))}
    </View>
  );
}

function TimerButton({
  timerKey,
  label,
  seconds,
  large,
}: {
  timerKey: string;
  label: string;
  seconds: number;
  large: boolean;
}) {
  const theme = useTheme();
  const t = useT();
  const running = useRunningTimers().find((r) => r.key === timerKey);
  const now = useNow(running != null);
  const duration = formatDuration(seconds);

  const start = async () => {
    const alarmScheduled = await startTimer({
      key: timerKey,
      label,
      seconds,
      notificationTitle: t.timers.notificationTitle,
      notificationBody: t.timers.notificationBody(label, duration),
    });
    if (!alarmScheduled && alarmsSupported && firstPermissionWarning()) {
      Alert.alert(t.timers.noPermission);
    }
  };

  return (
    <Pressable
      onPress={running ? () => cancelTimer(running.id) : start}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={running ? t.timers.cancel(label) : t.timers.start(duration)}
      style={({ pressed }) => [
        styles.button,
        large && styles.large,
        running
          ? { backgroundColor: theme.accent, borderColor: theme.accent }
          : { borderColor: theme.accent },
        pressed && styles.pressed,
      ]}>
      <ThemedText
        type={large ? 'default' : 'smallBold'}
        style={[styles.label, { color: running ? theme.onAccent : theme.accent }]}>
        {running ? `⏱ ${formatCountdown(running.endsAt - now)}  ✕` : `⏱ ${duration}`}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  button: {
    borderWidth: 1.5,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    alignSelf: 'flex-start',
  },
  large: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  label: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.6,
  },
});
