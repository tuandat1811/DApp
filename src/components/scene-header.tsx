import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { TimerStrip } from '@/features/timers/timer-strip';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  /** One line under the title. */
  subtitle?: string;
  /** Buttons on the right side of the panel. */
  actions?: ReactNode;
  /** A small control in the top-right corner, at the end of the string of lights. */
  corner?: ReactNode;
  children?: ReactNode;
};

/** Bulbs on the string, and how far the middle of the string sags. */
const BULBS = 11;
const SAG = 10;

/** Short titles stay big; long ones (recipe names) step down so they fit. */
function titleSize(title: string) {
  if (title.length <= 12) return null;
  if (title.length <= 22) return { fontSize: 30, lineHeight: 38 };
  return { fontSize: 24, lineHeight: 32 };
}

/**
 * The panel every screen opens with: a night window with a string of fairy lights across the
 * top and a strip of washi tape holding it to the page.
 */
export function SceneHeader({ title, subtitle, actions, corner, children }: Props) {
  const theme = useTheme();
  // A long title (a recipe name) on a phone, or any title on a small phone (320 pt), would
  // wrap a word per line beside the buttons: the buttons go below it instead.
  const width = useWindowDimensions().width;
  const stacked = actions != null && ((width < 420 && titleSize(title) != null) || width < 360);
  return (
    <View style={styles.wrap}>
      <View style={[styles.panel, { backgroundColor: theme.scene }]}>
        <View style={[styles.lights, corner ? styles.lightsBesideCorner : null]} pointerEvents="none">
          {Array.from({ length: BULBS }, (_, i) => {
            // A parabola: ends high, middle low, like a string hung at both ends.
            const x = i / (BULBS - 1);
            const drop = SAG * (1 - (2 * x - 1) ** 2);
            return (
              <View
                key={i}
                style={[
                  styles.bulb,
                  {
                    marginTop: drop,
                    backgroundColor: i % 2 ? theme.bulbAlt : theme.bulb,
                    shadowColor: i % 2 ? theme.bulbAlt : theme.bulb,
                  },
                ]}
              />
            );
          })}
        </View>

        {corner ? <View style={styles.corner}>{corner}</View> : null}

        <View style={[styles.top, stacked && styles.topStacked]}>
          <View style={[styles.titles, stacked && styles.titlesStacked]}>
            <ThemedText
              type="display"
              style={[{ color: theme.sceneText }, titleSize(title)]}
              numberOfLines={3}>
              {title}
            </ThemedText>
            {subtitle ? (
              <ThemedText type="small" style={{ color: theme.sceneMuted }}>
                {subtitle}
              </ThemedText>
            ) : null}
          </View>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        <TimerStrip />
        {children}
      </View>
      <View style={[styles.tape, { backgroundColor: theme.tape }]} pointerEvents="none" />
    </View>
  );
}

type HeaderButtonProps = {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Filled with lamp-light instead of outlined. */
  filled?: boolean;
};

/** A small outlined label button for the header's corner, e.g. the language. */
export function CornerButton({ label, onPress, accessibilityLabel }: Omit<HeaderButtonProps, 'filled'>) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.cornerButton, { borderColor: theme.sceneMuted }, pressed && styles.pressed]}>
      <ThemedText type="small" style={[styles.cornerLabel, { color: theme.sceneMuted }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** A round-ended button for the header panel. */
export function HeaderButton({ label, onPress, accessibilityLabel, filled = false }: HeaderButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.button,
        { borderColor: theme.sceneMuted },
        filled && { backgroundColor: theme.bulbAlt, borderColor: theme.bulbAlt },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold" style={{ color: filled ? theme.scene : theme.sceneText }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    // Room for the tape, which sits over the top edge.
    paddingTop: Spacing.two,
  },
  panel: {
    borderRadius: Radius.card + 8,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
    overflow: 'hidden',
  },
  lights: {
    position: 'absolute',
    top: 8,
    left: Spacing.four,
    right: Spacing.four,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  lightsBesideCorner: {
    right: 64,
  },
  corner: {
    position: 'absolute',
    top: 6,
    right: Spacing.three,
  },
  cornerButton: {
    height: 22,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  cornerLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
  },
  bulb: {
    width: 7,
    height: 7,
    borderRadius: 4,
    shadowOpacity: 0.9,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
  },
  tape: {
    position: 'absolute',
    top: 0,
    left: 28,
    width: 84,
    height: 20,
    borderRadius: 2,
    opacity: 0.55,
    transform: [{ rotate: '-4deg' }],
  },
  topStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  titlesStacked: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignSelf: 'stretch',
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
