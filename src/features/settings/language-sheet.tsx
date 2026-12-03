import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  setLanguagePreference,
  systemLocale,
  useLanguage,
  useT,
  type LanguagePreference,
} from '@/i18n';

/** Picks the app's language: follow the phone, Vietnamese, or English. */
export function LanguageSheet({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  const t = useT();
  const { preference } = useLanguage();

  const options: { value: LanguagePreference; label: string; hint?: string }[] = [
    { value: 'system', label: t.language.system, hint: t.language.systemHint(t.language[systemLocale()]) },
    { value: 'vi', label: t.language.vi },
    { value: 'en', label: t.language.en },
  ];

  const choose = (value: LanguagePreference) => {
    setLanguagePreference(value);
    onClose();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.common.close} />
        <ThemedView style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <ThemedText type="smallBold">{t.language.title}</ThemedText>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <ThemedText themeColor="textSecondary">{t.common.close}</ThemedText>
            </Pressable>
          </View>
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            {options.map((o, i) => {
              const selected = preference === o.value;
              return (
                <View key={o.value}>
                  {i > 0 && <Divider />}
                  <Pressable
                    onPress={() => choose(o.value)}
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
        </ThemedView>
      </View>
    </Modal>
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
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.three,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.5,
  },
});
