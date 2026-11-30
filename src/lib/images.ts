import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { fitWithin } from './portraitSize';

/**
 * Web version: browsers can't keep picked files, so the portrait is stored as
 * a small embedded JPEG (around 40 KB). Phones use images.native.ts.
 */
export async function pickPortrait(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  try {
    const image = await ImageManipulator.manipulate(asset.uri).resize(fitWithin(asset.width, asset.height)).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.78, base64: true });
    if (saved.base64) return `data:image/jpeg;base64,${saved.base64}`;
  } catch {
    // Fall through to the original if resizing isn't possible in this browser.
  }
  return asset.uri;
}
