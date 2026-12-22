import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLanguage, useT } from '@/i18n';

import { chooseFirstSync, signIn, signOut, signUp, syncNow, useSync } from './sync-controller';

/** Sign-in and sync status, in the settings sheet. */
export function SyncSection() {
  const theme = useTheme();
  const t = useT().sync;
  const status = useSync((s) => s.status);

  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.title}
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {status === 'disabled' ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t.disabledHint}
          </ThemedText>
        ) : status === 'signedOut' ? (
          <SignInForm />
        ) : status === 'choose' ? (
          <FirstSyncChoice />
        ) : (
          <SignedIn />
        )}
      </View>
    </View>
  );
}

function SignInForm() {
  const theme = useTheme();
  const t = useT().sync;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const submit = async (kind: 'signIn' | 'signUp') => {
    if (busy) return;
    const address = email.trim();
    if (!address || password.length < 6) {
      setNote({ tone: 'error', text: t.missingFields });
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      if (kind === 'signIn') {
        await signIn(address, password);
      } else if (await signUp(address, password)) {
        setNote({ tone: 'ok', text: t.checkEmail });
      }
    } catch (e) {
      setNote({ tone: 'error', text: t.signInError(e instanceof Error ? e.message : String(e)) });
    } finally {
      setBusy(false);
    }
  };

  const field = { backgroundColor: theme.background };
  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        {t.signedOutHint}
      </ThemedText>
      <TextField
        value={email}
        onChangeText={setEmail}
        placeholder={t.email}
        accessibilityLabel={t.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        style={field}
      />
      <TextField
        value={password}
        onChangeText={setPassword}
        placeholder={t.password}
        accessibilityLabel={t.password}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={() => submit('signIn')}
        style={field}
      />
      <View style={styles.row}>
        <Button label={t.signUp} onPress={() => submit('signUp')} disabled={busy} outline />
        <Button label={busy ? t.working : t.signIn} onPress={() => submit('signIn')} disabled={busy} />
      </View>
      {note && (
        <ThemedText type="small" style={{ color: note.tone === 'ok' ? theme.success : theme.danger }}>
          {note.text}
        </ThemedText>
      )}
    </>
  );
}

function SignedIn() {
  const theme = useTheme();
  const t = useT().sync;
  const { locale } = useLanguage();
  const { status, email, lastSyncedAt, error } = useSync();

  const time =
    lastSyncedAt &&
    new Date(lastSyncedAt).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <>
      {email && <ThemedText type="smallBold">{t.signedInAs(email)}</ThemedText>}
      <ThemedText
        type="small"
        style={{ color: status === 'error' ? theme.danger : theme.textSecondary }}>
        {status === 'syncing'
          ? t.syncing
          : status === 'error' && error
            ? t.error(error)
            : time
              ? t.lastSynced(time)
              : t.never}
      </ThemedText>
      <View style={styles.row}>
        <Button label={t.signOut} onPress={() => signOut()} outline />
        <Button label={t.syncNow} onPress={() => syncNow()} disabled={status === 'syncing'} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {t.signOutHint} {t.photosHint}
      </ThemedText>
    </>
  );
}

function FirstSyncChoice() {
  const t = useT().sync;
  const [busy, setBusy] = useState(false);
  const choose = async (choice: 'merge' | 'useAccount') => {
    if (busy) return;
    setBusy(true);
    try {
      await chooseFirstSync(choice);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ThemedText type="smallBold">{t.chooseTitle}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t.useAccountHint}
      </ThemedText>
      <Button label={t.useAccount} onPress={() => choose('useAccount')} disabled={busy} />
      <ThemedText type="small" themeColor="textSecondary">
        {t.mergeHint}
      </ThemedText>
      <Button label={t.merge} onPress={() => choose('merge')} disabled={busy} outline />
      <Button label={t.signOut} onPress={() => signOut()} disabled={busy} outline />
    </>
  );
}

export function Button({
  label,
  onPress,
  disabled = false,
  outline = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  outline?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        outline ? { borderWidth: 1, borderColor: theme.accent } : { backgroundColor: theme.accent },
        (pressed || disabled) && styles.pressed,
      ]}>
      <ThemedText type="smallBold" themeColor={outline ? undefined : 'onAccent'} style={outline && { color: theme.accent }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    flex: 1,
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
