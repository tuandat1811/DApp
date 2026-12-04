import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

/** The shopping list, and the barcode scanner over it. */
export default function ShoppingLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal' }} />
    </Stack>
  );
}
