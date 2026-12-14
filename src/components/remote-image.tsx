import { Image } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

export type RemoteImageProps = {
  /** An http(s) link, or a file on this device. */
  source?: string | null;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain';
  transition?: number;
  accessibilityLabel?: string;
};

/** A picture from the web or the device. */
export function RemoteImage({ source, ...props }: RemoteImageProps) {
  return <Image source={source ?? undefined} {...props} />;
}
