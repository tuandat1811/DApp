import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  /** One line under the title, in chalk. */
  subtitle?: string;
  /** Buttons on the right side of the board. */
  actions?: ReactNode;
  children?: ReactNode;
};

/** Short titles get big chalk letters; long ones (recipe names) step down so they fit. */
function titleSize(title: string) {
  if (title.length <= 10) return null;
  if (title.length <= 20) return { fontSize: 34, lineHeight: 40 };
  return { fontSize: 28, lineHeight: 34 };
}

/** The café chalkboard sign every screen opens with. */
export function Chalkboard({ title, subtitle, actions, children }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.frame, { backgroundColor: theme.wood }]}>
      <View style={[styles.board, { backgroundColor: theme.chalkboard }]}>
        <View style={styles.top}>
          <View style={styles.titles}>
            <ThemedText
              type="display"
              style={[{ color: theme.chalk }, titleSize(title)]}
              numberOfLines={3}>
              {title}
            </ThemedText>
            {subtitle ? (
              <ThemedText type="small" style={{ color: theme.chalkMuted }}>
                {subtitle}
              </ThemedText>
            ) : null}
          </View>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

type ChalkButtonProps = {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Filled like a chalk-painted label instead of outlined. */
  filled?: boolean;
};

/** A button drawn in chalk, for use on the chalkboard. */
export function ChalkButton({ label, onPress, accessibilityLabel, filled = false }: ChalkButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.button,
        { borderColor: theme.chalk },
        filled && { backgroundColor: theme.chalk },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold" style={{ color: filled ? theme.chalkboard : theme.chalk }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: Radius.card + 4,
    padding: 5,
  },
  board: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  titles: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
