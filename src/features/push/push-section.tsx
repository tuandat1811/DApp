import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useSync } from '@/features/sync/sync-controller';
import { Button } from '@/features/sync/sync-section';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { disablePush, enablePush, sendTestPush } from './push';
import { usePush } from './push-state';

/** Turns notifications on or off for the web version, in the settings sheet. */
export function PushSection() {
  const theme = useTheme();
  const t = useT().push;
  const { status, error } = usePush();
  const signedIn = useSync((s) => s.email) !== null;
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<'sent' | 'failed' | null>(null);

  if (status === 'none') return null;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setTest(null);
    await action();
    setBusy(false);
  };
  const sendTest = () =>
    run(async () => setTest((await sendTestPush(t.testTitle, t.testBody)) ? 'sent' : 'failed'));

  const hint =
    status === 'unsupported'
      ? t.unsupported
      : status === 'blocked'
        ? t.blocked
        : !signedIn
          ? t.signInFirst
          : status === 'on'
            ? t.on
            : t.off;

  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.title}
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
        {signedIn && status === 'off' && (
          <View style={styles.row}>
            <Button label={busy ? t.working : t.enable} onPress={() => run(enablePush)} disabled={busy} />
          </View>
        )}
        {signedIn && status === 'on' && (
          <View style={styles.row}>
            <Button label={t.disable} onPress={() => run(disablePush)} disabled={busy} outline />
            <Button label={t.test} onPress={sendTest} disabled={busy} />
          </View>
        )}
        {test && (
          <ThemedText type="small" style={{ color: test === 'sent' ? theme.success : theme.danger }}>
            {test === 'sent' ? t.testSent : t.testFailed}
          </ThemedText>
        )}
        {error && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {t.error(error)}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
