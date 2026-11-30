import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { newId } from './id';

/** Write the backup, then open the share sheet so it can go to Drive, email or Files. */
export async function saveBackupFile(fileName: string, json: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save your backup',
    UTI: 'public.json',
  });
}

/** Let the person choose a backup file. Returns its text, or null if they cancel. */
export async function pickBackupFile(): Promise<string | null> {
  // Some Android file apps label .json files as plain text or generic data.
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.length) return null;
  return new File(result.assets[0].uri).text();
}

/** Embed a portrait file in the backup so it works on any device. */
export async function portraitToPortable(uri: string): Promise<string> {
  if (!uri.startsWith('file:')) return uri;
  try {
    const file = new File(uri);
    if (!file.exists) return '';
    const type = /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
    return `data:${type};base64,${await file.base64()}`;
  } catch {
    return '';
  }
}

/** Turn an embedded portrait back into a file, keeping the app's saved data small. */
export async function portraitFromPortable(uri: string): Promise<string> {
  const match = /^data:image\/(png|jpe?g|webp);base64,(.*)$/s.exec(uri);
  if (!match) return uri;
  const dir = new Directory(Paths.document, 'portraits');
  dir.create({ idempotent: true, intermediates: true });
  const ext = match[1] === 'png' ? 'png' : match[1] === 'webp' ? 'webp' : 'jpg';
  const file = new File(dir, `${newId()}.${ext}`);
  file.create();
  await file.write(match[2], { encoding: 'base64' });
  return file.uri;
}
