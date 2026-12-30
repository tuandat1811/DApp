/**
 * The app is black with white text whatever the phone is set to. Every screen asks here, so
 * following the phone again means returning React Native's useColorScheme() instead, along with
 * `userInterfaceStyle` in app.json and the colors in app/+html.tsx.
 */
export function useColorScheme(): 'light' | 'dark' {
  return 'dark';
}
