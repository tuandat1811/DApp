import { useState, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { Icon } from '@/components/icon';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  placeholder: string;
  inputRef?: Ref<TextInputInstance>;
};

/** "+ Add an item": the first line of a list, typed into directly. */
export function AddRow({ value, onChangeText, onSubmit, placeholder, inputRef }: Props) {
  const theme = useTheme();
  const t = useT();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.row, { borderBottomColor: focused ? theme.text : theme.border }]}>
      <View style={styles.plus}>
        <Icon name="plus" color={theme.textSecondary} />
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        submitBehavior="submit"
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={placeholder}
        returnKeyType="done"
        style={[styles.input, { color: theme.text }]}
      />
      {value.trim() ? (
        <Pressable
          onPress={onSubmit}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t.common.add}
          style={({ pressed }) => [styles.submit, { backgroundColor: theme.accent }, pressed && styles.pressed]}>
          <Icon name="up" size={18} color={theme.onAccent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 52,
    borderBottomWidth: 1,
  },
  plus: {
    width: 24,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    // Web: a text field will not shrink below its default width otherwise.
    minWidth: 0,
    alignSelf: 'stretch',
    fontFamily: Fonts.body,
    fontSize: 16,
    // The row's own line shows the focus.
    outlineWidth: 0,
  },
  submit: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
