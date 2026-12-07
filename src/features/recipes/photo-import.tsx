import * as ImagePicker from 'expo-image-picker';
import { extractTextFromImage, isSupported } from 'expo-text-extractor';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { recipeFromText, type RecipeDraft } from './recipe-from-text';

type Status =
  'idle' | 'reading' | 'nothing' | 'failed' | 'noCamera' | { ingredients: number; steps: number };

/** The text extractor on Android takes a file path, not a file:// URL. */
const toPath = (uri: string) =>
  Platform.OS === 'android' && uri.startsWith('file://')
    ? decodeURI(uri.slice('file://'.length))
    : uri;

/**
 * Fills a new recipe from a photo: a cookbook page or a screenshot. The text is read on the phone
 * (Google ML Kit on Android, Apple Vision on iOS), then sorted into title, ingredients and steps.
 */
export function PhotoImport({ onRead }: { onRead: (draft: RecipeDraft) => void }) {
  const theme = useTheme();
  const t = useT();
  const p = t.recipes.photo;
  const [status, setStatus] = useState<Status>('idle');

  if (!isSupported) return null;

  const read = async (fromCamera: boolean) => {
    if (status === 'reading') return;
    if (fromCamera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setStatus('noCamera');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return;
    setStatus('reading');
    try {
      const blocks = await extractTextFromImage(toPath(result.assets[0].uri));
      const draft = recipeFromText(blocks);
      if (!draft.title && draft.ingredients.length === 0 && draft.steps.length === 0) {
        setStatus('nothing');
        return;
      }
      onRead(draft);
      setStatus({ ingredients: draft.ingredients.length, steps: draft.steps.length });
    } catch {
      setStatus('failed');
    }
  };

  const message =
    status === 'reading'
      ? p.reading
      : status === 'nothing'
        ? p.nothing
        : status === 'failed'
          ? p.failed
          : status === 'noCamera'
            ? p.cameraDenied
            : typeof status === 'object'
              ? p.read(status.ingredients, status.steps)
              : p.hint;
  const bad = status === 'nothing' || status === 'failed' || status === 'noCamera';

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{p.heading}</ThemedText>
      <ThemedText
        type="small"
        style={{
          color: bad
            ? theme.danger
            : typeof status === 'object'
              ? theme.success
              : theme.textSecondary,
        }}
      >
        {message}
      </ThemedText>
      <View style={styles.row}>
        {[
          { label: p.camera, camera: true },
          { label: p.library, camera: false },
        ].map((b) => (
          <Pressable
            key={b.label}
            onPress={() => read(b.camera)}
            disabled={status === 'reading'}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              { borderColor: theme.accent },
              (pressed || status === 'reading') && styles.dimmed,
            ]}
          >
            <ThemedText type="smallBold" style={{ color: theme.accent }}>
              {b.label}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  button: {
    borderRadius: Radius.input,
    borderWidth: 1,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  dimmed: {
    opacity: 0.5,
  },
});
