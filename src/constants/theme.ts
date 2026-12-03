/**
 * "Night desk" theme: a cozy study corner under fairy lights.
 *
 * Light = the room at dusk: cream paper, plum ink, terracotta accent.
 * Dark  = late night: deep violet, lavender text, peach lamp-light accent.
 * Every screen opens with a night-window panel with a string of lights and a strip of washi
 * tape (see components/scene-header.tsx), the one bold element.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    /** Cream paper. */
    background: '#FBF2E8',
    /** Cards, inputs, unselected chips. */
    backgroundElement: '#FFFAF4',
    /** Pressed / selected surfaces. */
    backgroundSelected: '#F4E5D7',
    /** Plum ink. */
    text: '#2E2541',
    textSecondary: '#76697F',
    border: '#EAD8C6',
    /** Terracotta: main buttons and selected chips. */
    accent: '#B5502F',
    onAccent: '#FFFAF4',
    success: '#3F7D5A',
    danger: '#B23A3A',
    /** Expiring soon. */
    warning: '#B7701C',
    /** The header's night window. */
    scene: '#2E2541',
    sceneText: '#F3ECFF',
    sceneMuted: '#B3A9CF',
    /** Fairy-light bulbs on the header. */
    bulb: '#FFE6A8',
    bulbAlt: '#FFB48A',
    /** Washi tape and other lavender touches. */
    tape: '#7F72C2',
  },
  dark: {
    background: '#1A1630',
    backgroundElement: '#241F3E',
    backgroundSelected: '#2F2852',
    text: '#F3ECFF',
    textSecondary: '#B3A9CF',
    border: '#3B3463',
    /** Peach lamp-light. */
    accent: '#FFB48A',
    onAccent: '#1A1630',
    success: '#8FCBA4',
    danger: '#F28B8B',
    warning: '#F2C46D',
    scene: '#2A2350',
    sceneText: '#F3ECFF',
    sceneMuted: '#B3A9CF',
    bulb: '#FFE6A8',
    bulbAlt: '#FFB48A',
    tape: '#B0A3F5',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Font family names as registered by useFonts() in the root layout. */
export const Fonts = {
  /** Rounded display face for page titles and big numbers. */
  display: 'Baloo2_700Bold',
  displaySemiBold: 'Baloo2_600SemiBold',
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
  card: 20,
  input: 14,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80, web: 80 }) ?? 0;
export const MaxContentWidth = 800;
