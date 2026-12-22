import { Baloo2_600SemiBold, Baloo2_700Bold } from '@expo-google-fonts/baloo-2';
import {
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
} from '@expo-google-fonts/nunito';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useFonts } from 'expo-font';
import { useLocales } from 'expo-localization';
import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import { getRawDb, openDb, type Database } from '@/db/client';
// The app's hook, not React Native's: on web it waits for hydration like every screen does.
import { useColorScheme } from '@/hooks/use-color-scheme';
import migrations from '@/db/migrations/migrations';
import { useMigrations } from '@/db/use-migrations';
import { setUpAlarms } from '@/features/timers/alarm';
import { TimerAlarm } from '@/features/timers/timer-alarm';
import { loadTimers } from '@/features/timers/timer-store';
import { ReminderWatcher } from '@/features/todos/reminder-watcher';
import { PushSync } from '@/features/push/push-sync';
import { SyncManager } from '@/features/sync/sync-manager';
import { WidgetSync } from '@/features/widgets/widget-sync';
import { loadLanguagePreference, refreshSystemLocale, useLanguage, useT } from '@/i18n';
import { lockPhonesToPortrait } from '@/lib/orientation';

SplashScreen.preventAutoHideAsync();

lockPhonesToPortrait();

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
  const [languageLoaded, setLanguageLoaded] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_600SemiBold,
    Baloo2_700Bold,
    Nunito_400Regular,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
  });

  useEffect(() => {
    openDb().then(setDb, setOpenError);
    loadLanguagePreference().finally(() => setLanguageLoaded(true));
    setUpAlarms();
    loadTimers();
  }, []);

  if (openError) return <StartupError error={openError} />;
  // Keep the splash screen up until the database and fonts are ready.
  // A font that fails to load falls back to the system font rather than blocking the app.
  if (!db || !languageLoaded || (!fontsLoaded && !fontError)) return null;
  return <MigratedApp db={db} />;
}

function MigratedApp({ db }: { db: Database }) {
  const colorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { success, error } = useMigrations(db, migrations);
  const phoneLocales = useLocales();
  const { locale } = useLanguage();

  // When the app follows the phone's language, follow it while running too.
  useEffect(() => {
    refreshSystemLocale();
  }, [phoneLocales]);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
    // On the web the setting from openDb() is found off by now; without it, deleting a recipe
    // would leave its ingredient lines behind (and sync would not hear of them).
    if (success) getRawDb().execAsync('PRAGMA foreign_keys = ON;').catch(() => {});
  }, [success, error]);

  if (error) return <StartupError error={error} />;
  if (!success) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navigationTheme(colorScheme)}>
        {/*
          Remounted when the language changes: formatting helpers read the language themselves,
          and the React Compiler would otherwise keep values it already computed.
        */}
        <AppTabs key={locale} />
        <TimerAlarm />
        <ReminderWatcher />
        <WidgetSync />
        <SyncManager />
        <PushSync />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function StartupError({ error }: { error: Error }) {
  const t = useT();
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <ThemedView style={styles.center}>
      <ThemedText type="smallBold">{t.startup.dbError}</ThemedText>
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
