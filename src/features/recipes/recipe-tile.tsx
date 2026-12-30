import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { RemoteImage } from '@/components/remote-image';
import { RoundButton } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export const TILE_GAP = 12;

/** Three photos across on a phone, more on wider screens. */
export function useTileGrid() {
  const content = Math.min(useWindowDimensions().width, MaxContentWidth) - 2 * Spacing.three;
  const columns = content < 300 ? 2 : content < 560 ? 3 : 5;
  return { columns, width: Math.floor((content - TILE_GAP * (columns - 1)) / columns) };
}

type Props = {
  title: string;
  imageUri?: string | null;
  width: number;
  onPress: () => void;
  /** Short status under the title. */
  caption?: string;
  captionColor?: ThemeColor;
  /** Leave out to show no heart. */
  favorite?: boolean;
  onToggleFavorite?: () => void;
};

/** A recipe as its photo, with the name below. */
export function RecipeTile({
  title,
  imageUri,
  width,
  onPress,
  caption,
  captionColor = 'textSecondary',
  favorite = false,
  onToggleFavorite,
}: Props) {
  const theme = useTheme();
  const t = useT();
  // A picture that will not load falls back to the empty tile (until there is another one).
  const [broken, setBroken] = useState<string | null>(null);
  const frame = { width, height: Math.round(width * 1.25) };

  return (
    <View style={{ width }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={caption ? `${title}, ${caption}` : title}
        style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
        {imageUri && imageUri !== broken ? (
          <RemoteImage
            source={imageUri}
            onError={() => setBroken(imageUri)}
            style={[styles.photo, frame, { backgroundColor: theme.backgroundElement }]}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View
            style={[
              styles.photo,
              styles.empty,
              frame,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Icon name="utensils" size={26} color={theme.textSecondary} />
          </View>
        )}
        <View>
          <ThemedText type="smallBold" numberOfLines={3} style={styles.title}>
            {title}
          </ThemedText>
          {caption ? (
            <ThemedText type="small" themeColor={captionColor} style={styles.caption}>
              {caption}
            </ThemedText>
          ) : null}
        </View>
      </Pressable>
      {/* Beside the tile's button, not inside it: a button may not hold another one. */}
      {onToggleFavorite ? (
        <View style={styles.heart}>
          <RoundButton
            icon="heart"
            size={28}
            active={favorite}
            label={`${favorite ? t.recipes.unfavorite : t.recipes.favorite}: ${title}`}
            onPress={onToggleFavorite}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    gap: Spacing.two,
  },
  photo: {
    borderRadius: Radius.photo,
  },
  empty: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    lineHeight: 18,
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
  },
  heart: {
    position: 'absolute',
    top: 6,
    right: 6,
  },
  pressed: {
    opacity: 0.7,
  },
});
