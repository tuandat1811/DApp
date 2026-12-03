import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
} from '@expo-google-fonts/be-vietnam-pro';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import { openDb, type Database } from '@/db/client';
import migrations from '@/db/migrations/migrations';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function navigationTheme(scheme: 'light' | 'dark'): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = Colors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      background: c.background,
      card: c.background,
      text: c.text,
      border: c.border,
      primary: c.accent,
    },
  };
}

export default function RootLayout() {
  const [db, setDb] = useState<Database | null>(null);
  const [openError, setOpenError] = useState<Error | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    PatrickHand_400Regular,
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
  });

  useEffect(() => {
    openDb().then(setDb, setOpenError);
  }, []);

  if (openError) return <StartupError error={openError} />;
  // Keep the splash screen up until the database and fonts are ready.
  // A font that fails to load falls back to the system font rather than blocking the app.
  if (!db || (!fontsLoaded && !fontError)) return null;
  return <MigratedApp db={db} />;
}

function MigratedApp({ db }: { db: Database }) {
  const colorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) return <StartupError error={error} />;
  if (!success) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navigationTheme(colorScheme)}>
        <AppTabs />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function StartupError({ error }: { error: Error }) {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <ThemedView style={styles.center}>
      <ThemedText type="smallBold">Không mở được cơ sở dữ liệu</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {error.message}
      </ThemedText>
      {error.cause instanceof Error && (
        <ThemedText type="small" themeColor="textSecondary">
          {error.cause.message}
        </ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
});
