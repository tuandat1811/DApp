import { View, type ViewProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemeColor;
  /** A thin line around it: a sheet or dialog would not stand out from the black page behind. */
  outlined?: boolean;
};

export function ThemedView({ style, lightColor, darkColor, type, outlined = false, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        { backgroundColor: theme[type ?? 'background'] },
        outlined && { borderWidth: 1, borderColor: theme.border },
        style,
      ]}
      {...otherProps}
    />
  );
}
