import { DeviceType, deviceType } from 'expo-device';
import { lockAsync, OrientationLock } from 'expo-screen-orientation';
import { Platform } from 'react-native';

/**
 * Phones stay upright: the screens are laid out for a tall screen, and landscape leaves room
 * for one or two rows. Tablets turn freely (app.json allows every orientation), e.g. standing
 * sideways on the kitchen counter in cooking mode.
 */
export function lockPhonesToPortrait() {
  if (Platform.OS === 'web' || deviceType === DeviceType.TABLET) return;
  lockAsync(OrientationLock.PORTRAIT_UP).catch(() => {});
}
