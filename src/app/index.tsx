import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  type TextInputInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddRow } from '@/components/add-row';
import { Divider } from '@/components/divider';
import { PillButton, RoundButton, ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { DayStrip } from '@/features/todos/day-strip';
import { TodoItem } from '@/features/todos/todo-item';
import { addTodo, useTodosForDay } from '@/features/todos/todo-repository';
import { SettingsSheet } from '@/features/settings/settings-sheet';
import { useBottomSpace } from '@/hooks/use-bottom-space';
import { useToday } from '@/hooks/use-today';
import { useT } from '@/i18n';
import { longDate, relativeDayName } from '@/lib/date';

export default function TodosScreen() {
  const bottomSpace = useBottomSpace();
  const t = useT();
  // Stays current past midnight and when the app is reopened the next day.
  const today = useToday();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [day, setDay] = useState(today);
  const [draft, setDraft] = useState('');
  const input = useRef<TextInputInstance>(null);

  // "dapp:///?new=1" (the "Add to-do" shortcut on the app icon): today, typing straight away.
  const params = useLocalSearchParams<{ new?: string }>();
  const compose = params.new != null;
  if (compose && day !== today) setDay(today);
  useEffect(() => {
    if (!compose) return;
    // After the screen has settled, or the keyboard opens and closes again on Android. The param
    // goes only then: clearing it re-runs this effect, which would cancel the focus.
    const timer = setTimeout(() => {
      input.current?.focus();
      router.setParams({ new: undefined });
    }, 350);
    return () => clearTimeout(timer);
  }, [compose]);

  // When the date changes while looking at "today", follow it to the new today.
  const [shownToday, setShownToday] = useState(today);
  if (shownToday !== today) {
    setShownToday(today);
    if (day === shownToday) setDay(today);
  }

  const { data: items } = useTodosForDay(day, today);
  const doneCount = items.filter((t) => t.done).length;

  const submit = () => {
    if (!draft.trim()) return;
    addTodo(draft, day);
    setDraft('');
  };

  const subtitle =
    longDate(day) + (items.length > 0 ? ` · ${t.todos.doneCount(doneCount, items.length)}` : '');

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScreenHeader
            title={relativeDayName(day, today)}
            subtitle={subtitle}
            actions={
              <>
                {day !== today && <PillButton label={t.date.today} onPress={() => setDay(today)} />}
                <RoundButton icon="settings" label={t.settings.title} onPress={() => setSettingsOpen(true)} />
              </>
            }
          />

          <DayStrip day={day} today={today} onChange={setDay} />

          <AddRow
            inputRef={input}
            value={draft}
            onChangeText={setDraft}
            onSubmit={submit}
            placeholder={t.todos.placeholder}
          />

          <FlatList
            data={items}
            keyExtractor={(t) => String(t.id)}
            ItemSeparatorComponent={Divider}
            renderItem={({ item }) => <TodoItem todo={item} day={day} today={today} />}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.list}
            contentContainerStyle={{ paddingBottom: bottomSpace }}
            ListEmptyComponent={
              <ThemedText themeColor="textSecondary" style={styles.empty}>
                {t.todos.empty}
              </ThemedText>
            }
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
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
    paddingTop: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
});
