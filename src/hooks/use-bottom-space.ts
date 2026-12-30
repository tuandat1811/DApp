import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset, Spacing } from '@/constants/theme';

/** Padding for the end of a list, so its last row can scroll clear of the tab bar. */
export function useBottomSpace() {
  const { bottom } = useSafeAreaInsets();
  // On the web the bar floats above the iPhone's home bar; native bars include it already.
  return BottomTabInset + Spacing.three + (Platform.OS === 'web' ? bottom : 0);
}
