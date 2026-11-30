import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { newId } from './id';
import { fitWithin } from './portraitSize';

/** Pick a square portrait, shrink it, and keep a copy in the app's own storage. */
export async function pickPortrait(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  let sourceUri = asset.uri;
  try {
    const image = await ImageManipulator.manipulate(asset.uri).resize(fitWithin(asset.width, asset.height)).renderAsync();
    sourceUri = (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
  } catch {
    // Keep the original if it can't be resized.
  }

  const source = new File(sourceUri);
  try {
    const dir = new Directory(Paths.document, 'portraits');
    dir.create({ idempotent: true, intermediates: true });
    const dest = new File(dir, `${newId()}.jpg`);
    await source.copy(dest, { overwrite: true });
    return dest.uri;
  } catch {
    // Fall back to the picker's own copy rather than losing the choice.
    return source.uri;
  }
}
