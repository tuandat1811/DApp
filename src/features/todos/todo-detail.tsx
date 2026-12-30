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
import { REPEATS, type Repeat, type Todo } from '@/db/schema';
import { usePush } from '@/features/push/push-state';
import { alarmsSupported } from '@/features/timers/alarm';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { addDays, fromDateKey, longDate, relativeDayName, type DateKey } from '@/lib/date';

import { askTime, TimePicker } from './time-picker';
import { reminderAt, toTime } from './todo-reminders';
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

/** Opens when a task is tapped: rename it, move it to another day, set a reminder, or delete it. */
export function TodoDetail({ todo, today, onClose }: Props) {
  const theme = useTheme();
  const t = useT();
  const [title, setTitle] = useState(todo.title);
  const [day, setDay] = useState<DateKey>(todo.dueDate);
  const [remindTime, setRemindTime] = useState<string | null>(todo.remindTime);
  const [repeat, setRepeat] = useState<Repeat | null>(todo.repeat);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const now = useNow(remindTime != null);
  const pushOn = usePush((s) => s.status === 'on');

  const changed =
    title.trim() !== todo.title ||
    day !== todo.dueDate ||
    remindTime !== todo.remindTime ||
    repeat !== todo.repeat;
  const reminderPassed =
    !todo.done && remindTime != null && (reminderAt({ dueDate: day, remindTime }) ?? 0) <= now;

  /** Turns the reminder on at an hour from now (on the next 5 minutes), then lets it be changed. */
  const turnOnReminder = () => {
    if (remindTime != null) return;
    const at = new Date(Date.now() + 60 * 60 * 1000);
    at.setMinutes(Math.ceil(at.getMinutes() / 5) * 5, 0, 0);
    const time = toTime(at.getHours(), at.getMinutes());
    setRemindTime(time);
    // On Android the clock opens straight away (closing it turns the reminder back off);
    // on iOS and the web the picker shows below.
    askTime(time, setRemindTime, () => setRemindTime(null));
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
      const reminder = await updateTodo(todo.id, { title, dueDate: day, remindTime, repeat });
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
        <ThemedView outlined style={styles.sheet}>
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
                <Chip label={t.todos.remindAtTime} selected={remindTime != null} onPress={turnOnReminder} />
              </View>
              {remindTime != null && <TimePicker time={remindTime} onChange={setRemindTime} />}
              {reminderPassed && (
                <ThemedText type="small" style={{ color: theme.danger }}>
                  {t.todos.reminderPast}
                </ThemedText>
              )}
              {remindTime != null && !reminderPassed && !alarmsSupported && !pushOn && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t.push.reminderHint}
                </ThemedText>
              )}
            </Field>

            <Field label={t.todos.fieldRepeat}>
              <View style={styles.row}>
                <Chip label={t.todos.noRepeat} selected={repeat == null} onPress={() => setRepeat(null)} />
                {REPEATS.map((r) => (
                  <Chip
                    key={r}
                    label={t.todos.repeats[r]}
                    selected={repeat === r}
                    onPress={() => setRepeat(r)}
                  />
                ))}
              </View>
              {repeat != null && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t.todos.repeatHint}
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
