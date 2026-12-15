import { View } from 'react-native';

import type { RemoteImageProps } from './remote-image';

/**
 * The web version: a plain <img> that sends no Referer. Many recipe sites refuse their
 * pictures to pages on other sites (hotlink protection), which shows as an empty box.
 */
export function RemoteImage({ source, style, contentFit = 'cover', accessibilityLabel, onError }: RemoteImageProps) {
  return (
    <View style={[style, { overflow: 'hidden' }]}>
      {source ? (
        <img
          src={source}
          alt={accessibilityLabel ?? ''}
          referrerPolicy="no-referrer"
          onError={onError}
          style={{ width: '100%', height: '100%', objectFit: contentFit, display: 'block' }}
        />
      ) : null}
    </View>
  );
}
