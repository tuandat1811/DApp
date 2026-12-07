import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CornerButton, HeaderButton, SceneHeader } from '@/components/scene-header';
import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { TodoItem } from '@/features/todos/todo-item';
import { addTodo, useTodosForDay } from '@/features/todos/todo-repository';
import { SettingsSheet } from '@/features/settings/settings-sheet';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { useT } from '@/i18n';
import { addDays, longDate, relativeDayName } from '@/lib/date';

export default function TodosScreen() {
  const theme = useTheme();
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
          <SceneHeader
            title={relativeDayName(day, today)}
            subtitle={subtitle}
            corner={
              <CornerButton
                label={t.settings.button}
                accessibilityLabel={t.settings.title}
                onPress={() => setSettingsOpen(true)}
              />
            }
            actions={
              <>
                <HeaderButton label="‹" accessibilityLabel={t.todos.previousDay} onPress={() => setDay(addDays(day, -1))} />
                {day !== today && <HeaderButton label={t.date.today} filled onPress={() => setDay(today)} />}
                <HeaderButton label="›" accessibilityLabel={t.todos.nextDay} onPress={() => setDay(addDays(day, 1))} />
              </>
            }
          />

          <FlatList
            data={items}
            keyExtractor={(t) => String(t.id)}
            ItemSeparatorComponent={Divider}
            renderItem={({ item }) => <TodoItem todo={item} day={day} today={today} />}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={
              items.length > 0 && [styles.card, { backgroundColor: theme.backgroundElement }]
            }
            ListEmptyComponent={
              <ThemedText themeColor="textSecondary" style={styles.empty}>
                {t.todos.empty}
              </ThemedText>
            }
          />

          <View style={styles.composer}>
            <TextInput
              ref={input}
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={submit}
              submitBehavior="submit"
              placeholder={t.todos.placeholder}
              placeholderTextColor={theme.textSecondary}
              returnKeyType="done"
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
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
              <ThemedText type="smallBold" themeColor="onAccent">
                {t.common.add}
              </ThemedText>
            </Pressable>
          </View>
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
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset,
  },
  flex: {
    flex: 1,
  },
  list: {
    flex: 1,
    marginTop: Spacing.three,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
  composer: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  input: {
    flex: 1,
    // Web: a text field will not shrink below its default width otherwise.
    minWidth: 0,
    fontFamily: Fonts.body,
    fontSize: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.input,
    borderWidth: 1,
  },
  addButton: {
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.input,
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
});
