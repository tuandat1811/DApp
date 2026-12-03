import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

/** Suggestions → an online recipe's preview, inside the Discover tab. */
export default function DiscoverLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="meal/[id]" />
      <Stack.Screen name="import" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
