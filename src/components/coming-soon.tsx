import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SceneHeader } from '@/components/scene-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

type Props = {
  title: string;
  description: string;
  /** What this screen will do, shown as a short list. */
  planned: string[];
};

/** Placeholder for tabs that are not built yet. */
export function ComingSoon({ title, description, planned }: Props) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <SceneHeader title={title} subtitle={description} />
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Sắp có</ThemedText>
          {planned.map((item) => (
            <ThemedText key={item} type="small" themeColor="textSecondary">
              • {item}
            </ThemedText>
          ))}
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.card,
    gap: Spacing.one,
  },
});
