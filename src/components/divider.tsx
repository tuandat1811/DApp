import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Hairline between rows inside a card. Use as FlatList's ItemSeparatorComponent. */
export function Divider() {
  const theme = useTheme();
  return <View style={[styles.line, { backgroundColor: theme.border }]} />;
}

const styles = StyleSheet.create({
  line: {
    height: StyleSheet.hairlineWidth * 2,
  },
});
