/**
 * "Chill Coffee Shop" theme.
 *
 * Light = the café by day: kraft-paper cups, milk-white cards, espresso.
 * Dark  = after closing: dark roast, caramel light.
 * Every screen opens with a chalkboard sign (see components/chalkboard.tsx), the one bold element.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    /** Kraft paper. */
    background: '#E9DCC6',
    /** Milk: cards, inputs, unselected chips. */
    backgroundElement: '#FBF6EE',
    /** Steamed milk: pressed / selected surfaces. */
    backgroundSelected: '#EFE3D1',
    /** Espresso. */
    text: '#3A2418',
    textSecondary: '#7A6150',
    border: '#DCCDB8',
    /** Main buttons and selected chips. */
    accent: '#4A2C1D',
    onAccent: '#F7EFE3',
    /** Matcha: done. */
    success: '#6E8B5E',
    /** Coffee cherry: expired, delete. */
    danger: '#B33A3A',
    /** Caramel: expiring soon. */
    warning: '#B8741F',
    chalkboard: '#2F3B34',
    chalk: '#F2EDE4',
    chalkMuted: '#B9C2BA',
    /** Wooden frame around the chalkboard. */
    wood: '#8A5A3B',
  },
  dark: {
    background: '#1C1512',
    backgroundElement: '#2A201B',
    backgroundSelected: '#3A2D26',
    text: '#F1E6D8',
    textSecondary: '#B8A391',
    border: '#3F322A',
    accent: '#D9A066',
    onAccent: '#1C1512',
    success: '#9DBB86',
    danger: '#E0776B',
    warning: '#E8B064',
    chalkboard: '#25302A',
    chalk: '#EFE9DF',
    chalkMuted: '#A3AEA6',
    wood: '#5C3B27',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Font family names as registered by useFonts() in the root layout. */
export const Fonts = {
  /** Chalk handwriting. Only for chalkboard titles. */
  display: 'PatrickHand_400Regular',
  body: 'BeVietnamPro_400Regular',
  bodyMedium: 'BeVietnamPro_500Medium',
  bodySemiBold: 'BeVietnamPro_600SemiBold',
  bodyBold: 'BeVietnamPro_700Bold',
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  card: 18,
  input: 14,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80, web: 80 }) ?? 0;
export const MaxContentWidth = 800;
