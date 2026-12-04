import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** No camera scanning on the web: the code is typed instead. */
export function BarcodeCamera(_: { paused: boolean; onCode: (code: string) => void }) {
  const theme = useTheme();
  const t = useT();
  return (
    <View style={[styles.box, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.scan.webHint}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.card,
    padding: Spacing.three,
  },
});
