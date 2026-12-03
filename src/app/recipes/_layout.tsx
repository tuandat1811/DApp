import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

/** Opening a recipe from another tab (e.g. Discover) still leaves the list under it. */
export const unstable_settings = { initialRouteName: 'index' };

/** List → detail → editor, inside the Recipes tab. Screens draw their own top bars. */
export default function RecipesLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      <Stack.Screen name="editor" options={{ presentation: 'modal' }} />
      <Stack.Screen name="cook" options={{ presentation: 'fullScreenModal' }} />
    </Stack>
  );
}
