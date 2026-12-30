import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { ThemeColor } from '@/constants/theme';
import { Spacing } from '@/constants/theme';

type Props = {
  title: string;
  /** A short status on the right. */
  aside?: string;
  asideColor?: ThemeColor;
};

/** Small spaced capitals above a group, e.g. "NGUYÊN LIỆU". */
export function SectionHeading({ title, aside, asideColor = 'textSecondary' }: Props) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.title} accessibilityRole="header">
        {title}
      </ThemedText>
      {aside ? (
        <ThemedText type="smallBold" themeColor={asideColor}>
          {aside}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  title: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
});
