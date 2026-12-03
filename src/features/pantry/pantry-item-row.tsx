import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { displayName } from '@/features/ingredients/ingredient-repository';
import { useTheme } from '@/hooks/use-theme';
import type { DateKey } from '@/lib/date';

import { formatQuantity } from '@/lib/number';

import { expiryLabel, expiryStatus } from './expiry';
import { LOCATION_LABELS, type PantryRow } from './pantry-repository';

type Props = {
  item: PantryRow;
  today: DateKey;
  /** Show where it is stored (when the list mixes locations). */
  showLocation: boolean;
  onPress: () => void;
};

export function PantryItemRow({ item, today, showLocation, onPress }: Props) {
  const theme = useTheme();
  const status = expiryStatus(item.expiresAt, today);
  const statusColor =
    status === 'expired' ? theme.danger : status === 'soon' ? theme.warning : theme.textSecondary;

  const details = [
    formatQuantity(item.quantity, item.unit),
    showLocation ? LOCATION_LABELS[item.location] : '',
    item.note ?? '',
  ].filter(Boolean);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Chạm để sửa"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View
        style={[
          styles.dot,
          { backgroundColor: status === 'ok' || status === 'none' ? theme.border : statusColor },
        ]}
      />
      <View style={styles.body}>
        <ThemedText>{displayName(item.name)}</ThemedText>
        {details.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {details.join(' · ')}
          </ThemedText>
        )}
      </View>
      {status !== 'none' && (
        <ThemedText
          type={status === 'ok' ? 'small' : 'smallBold'}
          style={{ color: statusColor }}>
          {expiryLabel(item.expiresAt, today)}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  body: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.6,
  },
});
