import { Image } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

export type RemoteImageProps = {
  /** An http(s) link, a data URI, or a file on this device. */
  source?: string | null;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain';
  transition?: number;
  accessibilityLabel?: string;
  /** The picture could not be loaded (gone, or the site refuses it). */
  onError?: () => void;
};

/** A picture from the web or the device. */
export function RemoteImage({ source, onError, ...props }: RemoteImageProps) {
  return <Image source={source ?? undefined} onError={onError} {...props} />;
}
