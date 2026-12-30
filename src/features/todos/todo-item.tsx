import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import type { Todo } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { shortDate, type DateKey } from '@/lib/date';

import { TodoDetail } from './todo-detail';
import { deleteTodo, toggleTodo } from './todo-repository';

type Props = {
  todo: Todo;
  /** The day being viewed. */
  day: DateKey;
  today: DateKey;
};

/** The checkbox ticks the task; anywhere else on the row opens its detail sheet. */
export function TodoItem({ todo, day, today }: Props) {
  const theme = useTheme();
  const t = useT();
  const [open, setOpen] = useState(false);
  const carriedOver = todo.dueDate < day;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: todo.done }}
        accessibilityLabel={todo.title}
        hitSlop={8}
        onPress={() => toggleTodo(todo, today)}
        style={[
          styles.checkbox,
          { borderColor: todo.done ? theme.success : theme.textSecondary },
          todo.done && { backgroundColor: theme.success },
        ]}>
        {todo.done && (
          <ThemedText style={[styles.checkmark, { color: theme.background }]}>✓</ThemedText>
        )}
      </Pressable>

      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint={t.todos.openHint}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}>
        <ThemedText
          themeColor={todo.done ? 'textSecondary' : 'text'}
          style={todo.done && styles.doneText}>
          {todo.title}
        </ThemedText>
        {todo.repeat && !todo.done && (
          <ThemedText type="small" themeColor="textSecondary">
            {`↻ ${t.todos.repeats[todo.repeat]}`}
          </ThemedText>
        )}
        {todo.remindTime && !todo.done && !carriedOver && (
          <ThemedText type="small" style={{ color: theme.accent }}>
            {t.todos.remindAt(todo.remindTime)}
          </ThemedText>
        )}
        {carriedOver && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {t.todos.carriedFrom(shortDate(todo.dueDate))}
          </ThemedText>
        )}
      </Pressable>

      <Pressable
        hitSlop={8}
        onPress={() => deleteTodo(todo.id)}
        accessibilityRole="button"
        accessibilityLabel={t.common.delete}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <Icon name="close" size={16} color={theme.textSecondary} />
      </Pressable>

      {open && <TodoDetail todo={todo} today={today} onClose={() => setOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    lineHeight: 16,
  },
  body: {
    flex: 1,
    gap: Spacing.half,
    // The padding lives here so the whole row height is tappable.
    paddingVertical: Spacing.three,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
  action: {
    paddingHorizontal: Spacing.one,
  },
  pressed: {
    opacity: 0.5,
  },
});
