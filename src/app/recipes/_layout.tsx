import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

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
    </Stack>
  );
}
