import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { TimerStrip } from '@/features/timers/timer-strip';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  /** One line under the title. */
  subtitle?: string;
  /** Round buttons on the right. */
  actions?: ReactNode;
};

/** The top of every main screen: title on the left, round buttons on the right, running timers below. */
export function ScreenHeader({ title, subtitle, actions }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.titles}>
          <ThemedText type="display" numberOfLines={1} accessibilityRole="header">
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
        {actions}
      </View>
      <TimerStrip />
    </View>
  );
}

type RoundButtonProps = {
  icon: IconName;
  /** Read out by screen readers; the button itself shows only the icon. */
  label: string;
  onPress: () => void;
  /** Filled with ink: on, e.g. a favorite. */
  active?: boolean;
  size?: number;
};

export function RoundButton({ icon, label, onPress, active = false, size = 44 }: RoundButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.round,
        {
          width: size,
          height: size,
          backgroundColor: active ? theme.accent : theme.background,
          borderColor: active ? theme.accent : theme.border,
        },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={Math.round(size / 2)} color={active ? theme.onAccent : theme.text} />
    </Pressable>
  );
}

/** A pill with a word in it, beside the round buttons. */
export function PillButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.round,
        styles.pill,
        { backgroundColor: theme.background, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 54,
  },
  titles: {
    flex: 1,
  },
  round: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: 44,
    paddingHorizontal: Spacing.three,
  },
  pressed: {
    opacity: 0.6,
  },
});
