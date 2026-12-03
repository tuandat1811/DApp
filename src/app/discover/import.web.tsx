import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar } from '@/components/top-bar';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { DISCOVER_HOME } from '@/features/discover/routes';

/** The in-app browser needs the phone app; a web page cannot read another site's page. */
export default function ImportFromPageScreen() {
  const close = () => (router.canGoBack() ? router.back() : router.replace(DISCOVER_HOME));
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <TopBar leftLabel="‹ Khám phá" onLeft={close} />
        <ThemedText themeColor="textSecondary">
          Mở trang trong app chỉ có trên app điện thoại. Hãy dán link này trên điện thoại.
        </ThemedText>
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
  },
});
