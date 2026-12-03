import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { openDb, type Database } from '@/db/client';
import migrations from '@/db/migrations/migrations';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const [db, setDb] = useState<Database | null>(null);
  const [openError, setOpenError] = useState<Error | null>(null);

  useEffect(() => {
    openDb().then(setDb, setOpenError);
  }, []);

  if (openError) return <StartupError error={openError} />;
  // Keep the splash screen up until the database is ready.
  if (!db) return null;
  return <MigratedApp db={db} />;
}

function MigratedApp({ db }: { db: Database }) {
  const colorScheme = useColorScheme();
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) return <StartupError error={error} />;
  if (!success) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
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
