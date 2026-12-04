import { useState } from 'react';
import {
  Alert,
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
import { alarmsSupported } from '@/features/timers/alarm';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { addDays, fromDateKey, longDate, relativeDayName, toDateKey, type DateKey } from '@/lib/date';

import { parseTime, reminderAt, toTime } from './todo-reminders';
import { deleteTodo, updateTodo } from './todo-repository';

/** Quick picks for the reminder; any other time is set with the arrows. */
const REMINDER_PRESETS = ['08:00', '12:00', '18:00', '21:00'];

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

/** Opens when a task is tapped: rename it, move it to another day, set a reminder, or delete it. */
export function TodoDetail({ todo, today, onClose }: Props) {
  const theme = useTheme();
  const t = useT();
  const [title, setTitle] = useState(todo.title);
  const [day, setDay] = useState<DateKey>(todo.dueDate);
  const [remindTime, setRemindTime] = useState<string | null>(todo.remindTime);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const now = useNow(remindTime != null);

  const changed =
    title.trim() !== todo.title || day !== todo.dueDate || remindTime !== todo.remindTime;
  const reminderPassed =
    !todo.done && remindTime != null && (reminderAt({ dueDate: day, remindTime }) ?? 0) <= now;

  /** An hour from now, on the next 5 minutes; moves the task to tomorrow after 23:00. */
  const remindInAnHour = () => {
    const at = new Date(Date.now() + 60 * 60 * 1000);
    at.setMinutes(Math.ceil(at.getMinutes() / 5) * 5, 0, 0);
    setDay(toDateKey(at));
    setRemindTime(toTime(at.getHours(), at.getMinutes()));
  };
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
      const reminder = await updateTodo(todo.id, { title, dueDate: day, remindTime });
      if (reminder === 'notAllowed' && alarmsSupported) Alert.alert(t.timers.noPermission);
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

            <Field label={t.todos.fieldReminder}>
              <View style={styles.row}>
                <Chip
                  label={t.todos.noReminder}
                  selected={remindTime == null}
                  onPress={() => setRemindTime(null)}
                />
                {REMINDER_PRESETS.map((time) => (
                  <Chip
                    key={time}
                    label={time}
                    selected={remindTime === time}
                    onPress={() => setRemindTime(time)}
                  />
                ))}
                {day === today && <Chip label={t.todos.inOneHour} onPress={remindInAnHour} />}
              </View>
              {remindTime != null && (
                <TimeStepper time={remindTime} onChange={setRemindTime} />
              )}
              {reminderPassed && (
                <ThemedText type="small" style={{ color: theme.danger }}>
                  {t.todos.reminderPast}
                </ThemedText>
              )}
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

/** "‹ 08 › : ‹ 30 ›": hours one at a time, minutes five at a time, both wrapping around. */
function TimeStepper({ time, onChange }: { time: string; onChange: (time: string) => void }) {
  const t = useT();
  const [h, m] = parseTime(time) ?? [8, 0];
  const setHours = (delta: number) => onChange(toTime((h + delta + 24) % 24, m));
  const setMinutes = (delta: number) => {
    // Snap to the 5-minute grid first, then step.
    const snapped = delta > 0 ? Math.floor(m / 5) * 5 : Math.ceil(m / 5) * 5;
    onChange(toTime(h, (snapped + delta + 60) % 60));
  };
  return (
    <View style={styles.timeRow}>
      <StepButton label="‹" accessibilityLabel={t.todos.hourBack} onPress={() => setHours(-1)} />
      <ThemedText type="subtitle" style={styles.timeDigits}>
        {String(h).padStart(2, '0')}
      </ThemedText>
      <StepButton label="›" accessibilityLabel={t.todos.hourForward} onPress={() => setHours(1)} />
      <ThemedText type="subtitle">:</ThemedText>
      <StepButton label="‹" accessibilityLabel={t.todos.minuteBack} onPress={() => setMinutes(-5)} />
      <ThemedText type="subtitle" style={styles.timeDigits}>
        {String(m).padStart(2, '0')}
      </ThemedText>
      <StepButton label="›" accessibilityLabel={t.todos.minuteForward} onPress={() => setMinutes(5)} />
    </View>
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
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  timeDigits: {
    minWidth: 36,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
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
