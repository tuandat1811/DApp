import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { addDays, daysBetween, fromDateKey, longDate, type DateKey } from '@/lib/date';

import { useTodoDays } from './todo-repository';

const CELL = 48;
/** Days shown before and after today. */
const RANGE = 180;

type Props = {
  day: DateKey;
  today: DateKey;
  onChange: (day: DateKey) => void;
};

/** A row of days to pick from; a dot marks the days that have to-dos. */
export function DayStrip({ day, today, onChange }: Props) {
  const theme = useTheme();
  const t = useT();
  const list = useRef<FlatList<DateKey>>(null);
  const [width, setWidth] = useState(0);
  const { data: marks } = useTodoDays();
  const first = addDays(today, -RANGE);
  const days = Array.from({ length: 2 * RANGE + 1 }, (_, i) => addDays(first, i));

  // Keep the chosen day in the middle; the first time without the ride there.
  const placed = useRef(false);
  const index = daysBetween(first, day);
  useEffect(() => {
    if (!width) return;
    list.current?.scrollToOffset({
      offset: Math.max(0, index * CELL - (width - CELL) / 2),
      animated: placed.current,
    });
    placed.current = true;
  }, [index, width]);

  return (
    <FlatList
      ref={list}
      horizontal
      data={days}
      extraData={[day, marks, theme]}
      keyExtractor={(d) => d}
      getItemLayout={(_, i) => ({ length: CELL, offset: CELL * i, index: i })}
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.strip}
      renderItem={({ item }) => {
        const date = fromDateKey(item);
        const selected = item === day;
        const mark = marks[item];
        return (
          <Pressable
            onPress={() => onChange(item)}
            accessibilityRole="button"
            accessibilityLabel={longDate(item)}
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.weekday}>
              {t.date.weekdaysShort[date.getDay()]}
            </ThemedText>
            <View
              style={[
                styles.number,
                item === today && { borderColor: theme.border },
                selected && { backgroundColor: theme.accent, borderColor: theme.accent },
              ]}>
              <ThemedText type="smallBold" themeColor={selected ? 'onAccent' : 'text'} style={styles.digits}>
                {date.getDate()}
              </ThemedText>
            </View>
            <View
              style={[
                styles.dot,
                mark && { backgroundColor: mark === 'open' ? theme.text : theme.textSecondary },
                mark === 'done' && styles.dotDone,
              ]}
            />
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  strip: {
    flexGrow: 0,
    marginTop: Spacing.two,
    height: 72,
  },
  cell: {
    width: CELL,
    height: 72,
    alignItems: 'center',
    gap: Spacing.half,
  },
  weekday: {
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.5,
  },
  number: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digits: {
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 2,
  },
  dotDone: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.6,
  },
});
