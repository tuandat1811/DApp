import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A labelled group of form controls. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

type TextFieldProps = TextInputProps & {
  /** Draws the border in the error color. */
  invalid?: boolean;
};

/** Text input in the app's style: milk background, rounded. */
export function TextField({ style, invalid = false, ...props }: TextFieldProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[
        styles.input,
        {
          color: theme.text,
          backgroundColor: theme.backgroundElement,
          borderColor: invalid ? theme.danger : theme.border,
        },
        props.multiline && styles.multiline,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  input: {
    // Web: a text field will not shrink below its default width otherwise (rows of fields
    // on a narrow phone).
    minWidth: 0,
    fontFamily: Fonts.body,
    fontSize: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radius.input,
    borderWidth: 1,
  },
  multiline: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
});
