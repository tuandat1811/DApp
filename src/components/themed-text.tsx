import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'display' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'code';
  themeColor?: ThemeColor;
};

// Custom fonts pick a weight by family name, not fontWeight, so each type names its file.
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: {
    fontFamily: Fonts.body,
    fontSize: 16,
    lineHeight: 24,
  },
  /** Chalk handwriting, for chalkboard titles only. */
  display: {
    fontFamily: Fonts.display,
    fontSize: 44,
    lineHeight: 52,
  },
  title: {
    fontFamily: Fonts.bodyBold,
    fontSize: 28,
    lineHeight: 36,
  },
  subtitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 20,
    lineHeight: 28,
  },
  small: {
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  smallBold: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  code: {
    fontFamily: Fonts.mono,
    fontSize: 12,
  },
});
