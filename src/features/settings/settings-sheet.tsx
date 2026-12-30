import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import {
  backupFileName,
  createBackup,
  parseBackup,
  restoreBackup,
  summarize,
  type Backup,
} from '@/features/backup/backup';
import { pickBackupFile, saveBackupFile } from '@/features/backup/backup-file';
import { PushSection } from '@/features/push/push-section';
import { SyncSection } from '@/features/sync/sync-section';
import { useTheme } from '@/hooks/use-theme';
import {
  setLanguagePreference,
  systemLocale,
  useLanguage,
  useT,
  type LanguagePreference,
} from '@/i18n';

/** Language, and saving or restoring all of the app's data. */
export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const t = useT();

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.common.close} />
        <ThemedView outlined style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <ThemedText type="smallBold">{t.settings.title}</ThemedText>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <ThemedText themeColor="textSecondary">{t.common.close}</ThemedText>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            <SyncSection />
            <PushSection />
            <LanguageSection />
            <BackupSection />
          </ScrollView>
        </ThemedView>
      </View>
    </Modal>
  );
}

function LanguageSection() {
  const theme = useTheme();
  const t = useT();
  const { preference } = useLanguage();

  const options: { value: LanguagePreference; label: string; hint?: string }[] = [
    { value: 'system', label: t.language.system, hint: t.language.systemHint(t.language[systemLocale()]) },
    { value: 'vi', label: t.language.vi },
    { value: 'en', label: t.language.en },
  ];

  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.language.title}
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {options.map((o, i) => {
          const selected = preference === o.value;
          return (
            <View key={o.value}>
              {i > 0 && <Divider />}
              <Pressable
                onPress={() => setLanguagePreference(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                <View style={styles.flex}>
                  <ThemedText type={selected ? 'smallBold' : 'small'}>{o.label}</ThemedText>
                  {o.hint && (
                    <ThemedText type="small" themeColor="textSecondary">
                      {o.hint}
                    </ThemedText>
                  )}
                </View>
                {selected && <ThemedText style={{ color: theme.accent }}>✓</ThemedText>}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

type Status = { tone: 'ok' | 'error'; text: string } | null;

function BackupSection() {
  const theme = useTheme();
  const t = useT();
  const s = t.settings;
  const { locale } = useLanguage();
  const [busy, setBusy] = useState<'export' | 'pick' | 'restore' | null>(null);
  const [status, setStatus] = useState<Status>(null);
  /** A picked backup waiting for "Khôi phục". */
  const [pending, setPending] = useState<Backup | null>(null);

  const exportData = async () => {
    if (busy) return;
    setBusy('export');
    setStatus(null);
    try {
      await saveBackupFile(backupFileName(), await createBackup(), s.export);
      setStatus({ tone: 'ok', text: s.exported });
    } catch {
      setStatus({ tone: 'error', text: s.exportError });
    } finally {
      setBusy(null);
    }
  };

  const pick = async () => {
    if (busy) return;
    setBusy('pick');
    setStatus(null);
    setPending(null);
    try {
      const text = await pickBackupFile();
      if (text == null) return;
      const backup = parseBackup(text);
      if (backup) setPending(backup);
      else setStatus({ tone: 'error', text: s.invalidFile });
    } catch {
      setStatus({ tone: 'error', text: s.readError });
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    if (!pending || busy) return;
    setBusy('restore');
    try {
      await restoreBackup(pending);
      setPending(null);
      setStatus({ tone: 'ok', text: s.restored });
    } catch (error) {
      console.warn('Restore failed', error, (error as { cause?: unknown })?.cause);
      setPending(null);
      setStatus({ tone: 'error', text: s.restoreError });
    } finally {
      setBusy(null);
    }
  };

  const summary = pending && summarize(pending);
  const when = summary
    ? new Date(summary.exportedAt).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '';

  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary">
        {s.backup}
      </ThemedText>
      <View style={[styles.card, styles.cardPadded, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          {s.backupHint}
        </ThemedText>

        <Pressable
          onPress={exportData}
          disabled={busy != null}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { backgroundColor: theme.accent }, pressed && styles.pressed]}>
          <ThemedText type="smallBold" themeColor="onAccent">
            {busy === 'export' ? s.exporting : s.export}
          </ThemedText>
        </Pressable>

        <Pressable
          onPress={pick}
          disabled={busy != null}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { borderWidth: 1, borderColor: theme.accent }, pressed && styles.pressed]}>
          <ThemedText type="smallBold" style={{ color: theme.accent }}>
            {s.import}
          </ThemedText>
        </Pressable>

        {summary && (
          <View style={[styles.confirm, { borderColor: theme.danger }]}>
            <ThemedText type="smallBold">{s.confirmTitle(when)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {s.confirmCounts(summary.todos, summary.recipes, summary.pantryItems, summary.shoppingItems)}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.danger }}>
              {s.confirmWarning}
            </ThemedText>
            <View style={styles.row}>
              <Pressable
                onPress={() => setPending(null)}
                disabled={busy != null}
                accessibilityRole="button"
                style={({ pressed }) => [styles.button, styles.flex, { backgroundColor: theme.backgroundSelected }, pressed && styles.pressed]}>
                <ThemedText type="smallBold">{t.common.cancel}</ThemedText>
              </Pressable>
              <Pressable
                onPress={restore}
                disabled={busy != null}
                accessibilityRole="button"
                style={({ pressed }) => [styles.button, styles.flex, { backgroundColor: theme.danger }, pressed && styles.pressed]}>
                <ThemedText type="smallBold" themeColor="onAccent">
                  {busy === 'restore' ? s.restoring : s.restore}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        )}

        {status && (
          <ThemedText type="small" style={{ color: status.tone === 'ok' ? theme.success : theme.danger }}>
            {status.text}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '90%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.three,
  },
  content: {
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  cardPadded: {
    paddingVertical: Spacing.three,
    gap: Spacing.three,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  button: {
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  confirm: {
    borderWidth: 1,
    borderRadius: Radius.input,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.5,
  },
});
