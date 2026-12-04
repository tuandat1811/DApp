import { StyleSheet, View } from 'react-native';

import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { parseTime } from './todo-reminders';

type Props = {
  /** "HH:MM". */
  time: string;
  onChange: (time: string) => void;
};

/** The phone pickers are not on the web; the browser's own time field is opened from here. */
export function askTime(_time: string, _onChange: (time: string) => void, _onDismiss?: () => void) {}

/** The browser's time field (native picker on mobile browsers, typing on desktop). */
export function TimePicker({ time, onChange }: Props) {
  const theme = useTheme();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <View style={styles.center}>
      <input
        type="time"
        value={time}
        onChange={(e) => {
          const value = e.currentTarget.value;
          if (parseTime(value)) onChange(value);
        }}
        style={{
          colorScheme: scheme,
          backgroundColor: theme.backgroundElement,
          color: theme.text,
          border: 'none',
          borderRadius: Radius.card,
          padding: `${Spacing.two}px ${Spacing.four}px`,
          fontFamily: Fonts.bodyMedium,
          fontSize: 28,
          fontVariantNumeric: 'tabular-nums',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
  },
});
