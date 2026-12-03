import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Todo } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { addDays, shortDate, type DateKey } from '@/lib/date';

import { deleteTodo, moveTodo, renameTodo, toggleTodo } from './todo-repository';

type Props = {
  todo: Todo;
  /** The day being viewed. */
  day: DateKey;
  today: DateKey;
};

export function TodoItem({ todo, day, today }: Props) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(todo.title);
  const carriedOver = todo.dueDate < day;

  const saveTitle = () => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== todo.title) {
      renameTodo(todo.id, draft);
    } else {
      setDraft(todo.title);
    }
  };

  return (
    <View style={[styles.row, { borderColor: theme.border }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: todo.done }}
        accessibilityLabel={todo.title}
        hitSlop={8}
        onPress={() => toggleTodo(todo, today)}
        style={[
          styles.checkbox,
          { borderColor: todo.done ? theme.accent : theme.textSecondary },
          todo.done && { backgroundColor: theme.accent },
        ]}>
        {todo.done && (
          <ThemedText style={[styles.checkmark, { color: theme.onAccent }]}>✓</ThemedText>
        )}
      </Pressable>

      <View style={styles.body}>
        {editing ? (
          <TextInput
            autoFocus
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={saveTitle}
            onBlur={saveTitle}
            returnKeyType="done"
            style={[styles.input, { color: theme.text }]}
          />
        ) : (
          <Pressable onPress={() => setEditing(true)} accessibilityHint="Chạm để sửa">
            <ThemedText
              themeColor={todo.done ? 'textSecondary' : 'text'}
              style={todo.done && styles.doneText}>
              {todo.title}
            </ThemedText>
          </Pressable>
        )}
        {carriedOver && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            Từ {shortDate(todo.dueDate)}
          </ThemedText>
        )}
      </View>

      {!todo.done && (
        <Pressable
          hitSlop={8}
          onPress={() => moveTodo(todo.id, addDays(day, 1))}
          accessibilityLabel="Dời sang ngày hôm sau"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <ThemedText type="small" themeColor="textSecondary">
            Mai →
          </ThemedText>
        </Pressable>
      )}
      <Pressable
        hitSlop={8}
        onPress={() => deleteTodo(todo.id)}
        accessibilityLabel="Xoá"
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <ThemedText type="small" themeColor="textSecondary">
          ✕
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    fontSize: 14,
    lineHeight: 16,
    fontWeight: 700,
  },
  body: {
    flex: 1,
    gap: Spacing.half,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
  input: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
    padding: 0,
  },
  action: {
    paddingHorizontal: Spacing.one,
  },
  pressed: {
    opacity: 0.5,
  },
});
