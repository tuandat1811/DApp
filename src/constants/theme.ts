/**
 * A black page, white text, and food photos as the only strong color. Buttons and selected chips
 * are white; green, amber and red are kept for status alone.
 *
 * The app always uses `dark` (see hooks/use-color-scheme.ts); `light` is the same design on white.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#FFFFFF',
    /** Empty tiles, inputs, cards inside sheets. */
    backgroundElement: '#F7F6F2',
    /** Pressed / selected surfaces. */
    backgroundSelected: '#ECEAE4',
    text: '#17171A',
    textSecondary: '#6B6A70',
    border: '#E4E2DC',
    /** Ink: main buttons and selected chips. */
    accent: '#17171A',
    onAccent: '#FFFFFF',
    success: '#3A7551',
    danger: '#B23A3A',
    /** Expiring soon. */
    warning: '#9A5B12',
    /** Behind the full-screen alarm. */
    scene: '#17171A',
  },
  dark: {
    background: '#000000',
    backgroundElement: '#17171A',
    backgroundSelected: '#2C2C30',
    text: '#FFFFFF',
    textSecondary: '#A6A5AB',
    border: '#303035',
    accent: '#FFFFFF',
    onAccent: '#000000',
    success: '#8FCBA4',
    danger: '#F28B8B',
    warning: '#F2C46D',
    scene: '#000000',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Font family names as registered by useFonts() in the root layout. */
export const Fonts = {
  /** Page titles and big numbers. */
  display: 'Nunito_700Bold',
  body: 'Nunito_400Regular',
  bodyMedium: 'Nunito_500Medium',
  bodySemiBold: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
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
  card: 16,
  photo: 10,
  input: 14,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80, web: 80 }) ?? 0;
export const MaxContentWidth = 800;
