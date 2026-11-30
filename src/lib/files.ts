import * as DocumentPicker from 'expo-document-picker';

/** Web versions of file helpers. Phones use files.native.ts. */

/** Download a backup file. */
export async function saveBackupFile(fileName: string, json: string): Promise<void> {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Let the person choose a backup file. Returns its text, or null if they cancel. */
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', '.json'] });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  if (asset.file) return asset.file.text();
  return (await fetch(asset.uri)).text();
}

/** Web portraits are already embedded data, so they travel as they are. */
export async function portraitToPortable(uri: string): Promise<string> {
  return uri;
}

export async function portraitFromPortable(uri: string): Promise<string> {
  return uri;
}
