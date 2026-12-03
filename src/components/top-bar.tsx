import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** Left action, e.g. "‹ Công thức" or "Huỷ". */
  leftLabel: string;
  onLeft: () => void;
  title?: string;
  right?: ReactNode;
};

/** Simple bar above a pushed screen: back/cancel on the left, actions on the right. */
export function TopBar({ leftLabel, onLeft, title, right }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.bar}>
      <Pressable onPress={onLeft} hitSlop={8} accessibilityRole="button" style={styles.side}>
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          {leftLabel}
        </ThemedText>
      </Pressable>
      {title ? (
        <ThemedText type="smallBold" numberOfLines={1} style={styles.title}>
          {title}
        </ThemedText>
      ) : null}
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

/** Text button for the right side of the TopBar. */
export function TopBarButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} accessibilityRole="button">
      <ThemedText type="smallBold" style={{ color: disabled ? theme.textSecondary : theme.accent }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    gap: Spacing.three,
  },
  side: {
    minWidth: 72,
  },
  right: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.three,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
});
