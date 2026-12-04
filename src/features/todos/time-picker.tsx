import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useLanguage, useT } from '@/i18n';

import { parseTime, toTime } from './todo-reminders';

type Props = {
  /** "HH:MM". */
  time: string;
  onChange: (time: string) => void;
};

/** Any date on that time; only the hours and minutes are read back. */
function asDate(time: string) {
  const [h, m] = parseTime(time) ?? [8, 0];
  return new Date(2000, 0, 1, h, m);
}

/**
 * Android's clock dialog; does nothing on iOS, where the wheel is always shown.
 * `onDismiss` runs when it is closed without picking a time.
 */
export function askTime(time: string, onChange: (time: string) => void, onDismiss?: () => void) {
  if (Platform.OS !== 'android') return;
  DateTimePickerAndroid.open({
    value: asDate(time),
    mode: 'time',
    is24Hour: true,
    onValueChange: (_event, date) => onChange(toTime(date.getHours(), date.getMinutes())),
    onDismiss,
  });
}

/**
 * Picks a time of day with the phone's own picker: a wheel in the sheet on iOS, the clock
 * dialog on Android (opened by tapping the time).
 */
export function TimePicker({ time, onChange }: Props) {
  const theme = useTheme();
  const t = useT();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { locale } = useLanguage();

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={asDate(time)}
        mode="time"
        display="spinner"
        // Both read hours 0–23, like the rest of the app.
        locale={locale === 'vi' ? 'vi-VN' : 'en-GB'}
        themeVariant={scheme}
        textColor={theme.text}
        onValueChange={(_event, date) => onChange(toTime(date.getHours(), date.getMinutes()))}
        style={styles.wheel}
      />
    );
  }

  return (
    <Pressable
      onPress={() => askTime(time, onChange)}
      accessibilityRole="button"
      accessibilityHint={t.todos.changeTime}
      style={({ pressed }) => [styles.center, pressed && styles.pressed]}>
      <ThemedView type="backgroundElement" style={styles.pill}>
        <ThemedText type="title" style={styles.digits}>
          {time}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.todos.changeTime}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wheel: {
    alignSelf: 'stretch',
  },
  center: {
    alignSelf: 'center',
  },
  pill: {
    alignItems: 'center',
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.two,
  },
  digits: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.6,
  },
});
