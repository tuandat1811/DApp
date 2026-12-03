import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { TodoItem } from '@/features/todos/todo-item';
import { addTodo, useTodosForDay } from '@/features/todos/todo-repository';
import { useTheme } from '@/hooks/use-theme';
import { addDays, longDate, relativeDayName, todayKey } from '@/lib/date';

export default function TodosScreen() {
  const theme = useTheme();
  const [today, setToday] = useState(todayKey);
  const [day, setDay] = useState(today);
  const [draft, setDraft] = useState('');

  // The app can stay open past midnight; refresh "today" whenever the tab is shown.
  useFocusEffect(
    useCallback(() => {
      const now = todayKey();
      if (now === today) return;
      if (day === today) setDay(now);
      setToday(now);
    }, [today, day]),
  );

  const { data: items } = useTodosForDay(day, today);
  const doneCount = items.filter((t) => t.done).length;

  const submit = () => {
    if (!draft.trim()) return;
    addTodo(draft, day);
    setDraft('');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <ThemedText type="subtitle">{relativeDayName(day, today)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {longDate(day)}
                {items.length > 0 && ` · Xong ${doneCount}/${items.length}`}
              </ThemedText>
            </View>
            <View style={styles.dayNav}>
              <NavButton label="‹" accessibilityLabel="Ngày trước" onPress={() => setDay(addDays(day, -1))} />
              {day !== today && (
                <NavButton label="Hôm nay" onPress={() => setDay(today)} />
              )}
              <NavButton label="›" accessibilityLabel="Ngày sau" onPress={() => setDay(addDays(day, 1))} />
            </View>
          </View>

          <FlatList
            data={items}
            keyExtractor={(t) => String(t.id)}
            renderItem={({ item }) => <TodoItem todo={item} day={day} today={today} />}
            keyboardShouldPersistTaps="handled"
            style={styles.flex}
            ListEmptyComponent={
              <ThemedText themeColor="textSecondary" style={styles.empty}>
                Chưa có việc nào. Thêm việc đầu tiên ở bên dưới.
              </ThemedText>
            }
          />

          <View style={[styles.composer, { borderColor: theme.border }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={submit}
              submitBehavior="submit"
              placeholder="Thêm việc cần làm…"
              placeholderTextColor={theme.textSecondary}
              returnKeyType="done"
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
            />
            <Pressable
              onPress={submit}
              disabled={!draft.trim()}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.addButton,
                { backgroundColor: theme.accent },
                (!draft.trim() || pressed) && styles.dimmed,
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                Thêm
              </ThemedText>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

function NavButton({
  label,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => pressed && styles.dimmed}>
      <ThemedView type="backgroundElement" style={styles.navButton}>
        <ThemedText type="smallBold">{label}</ThemedText>
      </ThemedView>
    </Pressable>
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
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  dayNav: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  navButton: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: Spacing.two,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
  },
  composer: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.three,
  },
  addButton: {
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
});
