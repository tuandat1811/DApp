import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Chip } from '@/components/chip';
import { Field, TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { Todo } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { addDays, fromDateKey, longDate, relativeDayName, type DateKey } from '@/lib/date';

import { deleteTodo, updateTodo } from './todo-repository';

type Props = {
  todo: Todo;
  today: DateKey;
  onClose: () => void;
};

/** Next Saturday after today (or the one after, if today is Saturday). */
function nextWeekend(today: DateKey): DateKey {
  const weekday = fromDateKey(today).getDay(); // 0 = Sunday … 6 = Saturday
  return addDays(today, ((6 - weekday + 7) % 7) || 7);
}

/** Opens when a task is tapped: rename it, move it to another day, or delete it. */
export function TodoDetail({ todo, today, onClose }: Props) {
  const theme = useTheme();
  const t = useT();
  const [title, setTitle] = useState(todo.title);
  const [day, setDay] = useState<DateKey>(todo.dueDate);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const changed = title.trim() !== todo.title || day !== todo.dueDate;
  const canSave = title.trim().length > 0 && changed && !saving;

  // "Weekend" can land on the same day as another preset (tomorrow on a Friday, next week on a
  // Saturday); keep only the first chip for each day so two chips never light up together.
  const presets = [
    { label: t.date.today, value: today },
    { label: t.date.tomorrow, value: addDays(today, 1) },
    { label: t.todos.weekend, value: nextWeekend(today) },
    { label: t.todos.nextWeek, value: addDays(today, 7) },
  ].filter((p, i, all) => all.findIndex((q) => q.value === p.value) === i);

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await updateTodo(todo.id, { title, dueDate: day });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await deleteTodo(todo.id);
    onClose();
  };

  const overdue = day < today && !todo.done;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.common.close} />
        <ThemedView style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <ThemedText themeColor="textSecondary">{t.common.cancel}</ThemedText>
            </Pressable>
            <ThemedText type="smallBold">{todo.done ? t.todos.detailDone : t.todos.detailOpen}</ThemedText>
            <Pressable onPress={save} disabled={!canSave} hitSlop={8} accessibilityRole="button">
              <ThemedText
                type="smallBold"
                style={{ color: canSave ? theme.accent : theme.textSecondary }}>
                {t.common.save}
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Field label={t.todos.fieldTitle}>
              <TextField
                value={title}
                onChangeText={setTitle}
                placeholder={t.todos.titlePlaceholder}
                multiline
                invalid={title.trim().length === 0}
              />
            </Field>

            <Field label={t.todos.fieldDay}>
              <View style={styles.row}>
                {presets.map((p) => (
                  <Chip
                    key={p.label}
                    label={p.label}
                    selected={day === p.value}
                    onPress={() => setDay(p.value)}
                  />
                ))}
              </View>
              <View style={styles.dateRow}>
                <StepButton label="‹" accessibilityLabel={t.todos.dayBack} onPress={() => setDay(addDays(day, -1))} />
                <View style={styles.dateText}>
                  <ThemedText type="smallBold">{relativeDayName(day, today)}</ThemedText>
                  <ThemedText type="small" style={{ color: overdue ? theme.danger : theme.textSecondary }}>
                    {longDate(day)}
                    {overdue ? t.todos.past : ''}
                  </ThemedText>
                </View>
                <StepButton label="›" accessibilityLabel={t.todos.dayForward} onPress={() => setDay(addDays(day, 1))} />
              </View>
            </Field>

            <Pressable
              onPress={remove}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.deleteButton,
                { borderColor: theme.danger },
                confirmDelete && { backgroundColor: theme.danger },
                pressed && styles.pressed,
              ]}>
              <ThemedText
                type="smallBold"
                style={{ color: confirmDelete ? theme.background : theme.danger }}>
                {confirmDelete ? t.common.tapAgainToDelete : t.todos.deleteTodo}
              </ThemedText>
            </Pressable>
          </ScrollView>
        </ThemedView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StepButton({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.stepButton}>
        <ThemedText type="smallBold">{label}</ThemedText>
      </ThemedView>
    </Pressable>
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
    paddingBottom: Spacing.four,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.three,
  },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  dateText: {
    flex: 1,
    alignItems: 'center',
  },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
