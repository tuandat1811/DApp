import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Wide enough for the recipe header on a tablet, small enough to keep in the database. */
const MAX_WIDTH = 1200;
const QUALITY = 0.7;

/**
 * Lets the person pick a photo for a recipe. Returns it as a JPEG data URI, or null when
 * they cancel. Kept as data, not as a file: it then shows on the web too, and sync takes
 * it to the other devices like any other field.
 */
export async function pickRecipePhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY, base64: true });
  if (!result.base64) throw new Error('No image data');
  return `data:image/jpeg;base64,${result.base64}`;
}
