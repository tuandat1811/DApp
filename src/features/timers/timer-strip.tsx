import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { formatCountdown } from './format';
import { cancelTimer, useRunningTimers } from './timer-store';

/**
 * Running timers, inside the header panel of every main screen, so they can be seen and
 * cancelled from any tab. Renders nothing when no timer runs.
 */
export function TimerStrip() {
  const theme = useTheme();
  const t = useT();
  const timers = useRunningTimers();
  const now = useNow(timers.length > 0);
  if (timers.length === 0) return null;

  const sorted = [...timers].sort((a, b) => a.endsAt - b.endsAt);
  return (
    <View style={styles.list}>
      {sorted.map((timer) => (
        <View key={timer.id} style={[styles.row, { backgroundColor: theme.sceneMuted + '26' }]}>
          <ThemedText type="smallBold" style={[styles.clock, { color: theme.bulb }]}>
            ⏱ {formatCountdown(timer.endsAt - now)}
          </ThemedText>
          <ThemedText type="small" style={[styles.label, { color: theme.sceneText }]} numberOfLines={1}>
            {timer.label}
          </ThemedText>
          <Pressable
            onPress={() => cancelTimer(timer.id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t.timers.cancel(timer.label)}>
            <ThemedText type="small" style={{ color: theme.sceneMuted }}>
              ✕
            </ThemedText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  clock: {
    fontVariant: ['tabular-nums'],
  },
  label: {
    flex: 1,
  },
});
