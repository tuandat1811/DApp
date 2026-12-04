import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/**
 * Hands the backup to the phone's share sheet, to keep in Drive, Files, iCloud or send to
 * yourself.
 */
export async function saveBackupFile(name: string, json: string, dialogTitle: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(json);
  await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle });
}

/** The text of a file the user picks; null if they cancel. */
export async function pickBackupFile(): Promise<string | null> {
  const result = await getDocumentAsync({
    // Some file apps label a .json file as plain text or as a generic file.
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
