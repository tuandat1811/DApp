import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HeaderButton, SceneHeader } from '@/components/scene-header';
import { Chip } from '@/components/chip';
import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { STORAGE_LOCATIONS, type StorageLocation } from '@/db/schema';
import { expiryStatus } from '@/features/pantry/expiry';
import { PantryItemForm } from '@/features/pantry/pantry-item-form';
import { PantryItemRow } from '@/features/pantry/pantry-item-row';
import { LOCATION_LABELS, usePantryItems, type PantryRow } from '@/features/pantry/pantry-repository';
import { useTheme } from '@/hooks/use-theme';
import { todayKey } from '@/lib/date';

type Filter = StorageLocation | 'all' | 'expiring';

export default function FridgeScreen() {
  const theme = useTheme();
  const [today, setToday] = useState(todayKey);
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<PantryRow | 'new' | null>(null);

  // Expiry labels depend on the date; refresh it whenever the tab is shown.
  useFocusEffect(useCallback(() => setToday(todayKey()), []));

  const { data: items } = usePantryItems();

  const expiredCount = items.filter((i) => expiryStatus(i.expiresAt, today) === 'expired').length;
  const soonCount = items.filter((i) => expiryStatus(i.expiresAt, today) === 'soon').length;

  const visible = items.filter((i) => {
    if (filter === 'all') return true;
    if (filter === 'expiring') {
      const s = expiryStatus(i.expiresAt, today);
      return s === 'expired' || s === 'soon';
    }
    return i.location === filter;
  });

  const countAt = (loc: StorageLocation) => items.filter((i) => i.location === loc).length;

  const warning = [
    expiredCount > 0 && `${expiredCount} món đã hết hạn`,
    soonCount > 0 && `${soonCount} món sắp hết hạn`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <SceneHeader
          title="Tủ lạnh"
          subtitle={items.length > 0 ? `${items.length} món đang có` : 'Chưa có gì trong tủ'}
          actions={<HeaderButton label="+ Thêm" filled onPress={() => setEditing('new')} />}
        />

        {warning !== '' && (
          <Pressable
            onPress={() => setFilter('expiring')}
            style={({ pressed }) => [
              styles.warning,
              { borderColor: expiredCount > 0 ? theme.danger : theme.warning, backgroundColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={[styles.flex, { color: expiredCount > 0 ? theme.danger : theme.warning }]}>
              {warning}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Xem
            </ThemedText>
          </Pressable>
        )}

        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <Chip label={`Tất cả ${items.length}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {STORAGE_LOCATIONS.map((loc) => (
              <Chip
                key={loc}
                label={`${LOCATION_LABELS[loc]} ${countAt(loc)}`}
                selected={filter === loc}
                onPress={() => setFilter(loc)}
              />
            ))}
            <Chip
              label={`Sắp hết hạn ${expiredCount + soonCount}`}
              selected={filter === 'expiring'}
              onPress={() => setFilter('expiring')}
            />
          </ScrollView>
        </View>

        <FlatList
          data={visible}
          keyExtractor={(i) => String(i.id)}
          ItemSeparatorComponent={Divider}
          renderItem={({ item }) => (
            <PantryItemRow
              item={item}
              today={today}
              showLocation={filter === 'all' || filter === 'expiring'}
              onPress={() => setEditing(item)}
            />
          )}
          style={styles.flex}
          contentContainerStyle={
            visible.length > 0 && [styles.card, { backgroundColor: theme.backgroundElement }]
          }
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {items.length === 0
                ? 'Tủ đang trống. Bấm "+ Thêm" để ghi lại những gì bạn có.'
                : 'Không có món nào ở đây.'}
            </ThemedText>
          }
        />
      </SafeAreaView>

      {editing && (
        <PantryItemForm
          item={editing === 'new' ? null : editing}
          defaultLocation={filter === 'freezer' || filter === 'pantry' ? filter : 'fridge'}
          today={today}
          onClose={() => setEditing(null)}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset,
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderLeftWidth: 4,
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  filters: {
    gap: Spacing.two,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
  },
  pressed: {
    opacity: 0.6,
  },
});
