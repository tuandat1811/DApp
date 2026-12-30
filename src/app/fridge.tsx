import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { Divider } from '@/components/divider';
import { RoundButton, ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { STORAGE_LOCATIONS, type StorageLocation } from '@/db/schema';
import { expiryStatus } from '@/features/pantry/expiry';
import { PantryItemForm } from '@/features/pantry/pantry-item-form';
import { PantryItemRow } from '@/features/pantry/pantry-item-row';
import { usePantryItems, type PantryRow } from '@/features/pantry/pantry-repository';
import { useBottomSpace } from '@/hooks/use-bottom-space';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { useT } from '@/i18n';

type Filter = StorageLocation | 'all' | 'expiring';

export default function FridgeScreen() {
  const theme = useTheme();
  const bottomSpace = useBottomSpace();
  const t = useT();
  // Expiry labels depend on the date.
  const today = useToday();
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<PantryRow | 'new' | null>(null);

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
    expiredCount > 0 && t.fridge.expiredCount(expiredCount),
    soonCount > 0 && t.fridge.soonCount(soonCount),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScreenHeader
          title={t.fridge.title}
          subtitle={items.length > 0 ? t.fridge.count(items.length) : t.fridge.emptySubtitle}
          actions={<RoundButton icon="plus" label={t.fridge.form.addTitle} onPress={() => setEditing('new')} />}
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
              {t.fridge.viewExpiring}
            </ThemedText>
          </Pressable>
        )}

        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <Chip label={t.fridge.filterAll(items.length)} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {STORAGE_LOCATIONS.map((loc) => (
              <Chip
                key={loc}
                label={`${t.fridge.locations[loc]} ${countAt(loc)}`}
                selected={filter === loc}
                onPress={() => setFilter(loc)}
              />
            ))}
            <Chip
              label={t.fridge.filterExpiring(expiredCount + soonCount)}
              selected={filter === 'expiring'}
              onPress={() => setFilter('expiring')}
            />
          </ScrollView>
        </View>

        <FlatList
          data={visible}
          keyExtractor={(i) => String(i.id)}
          showsVerticalScrollIndicator={false}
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
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {items.length === 0
                ? t.fridge.empty
                : t.fridge.emptyFilter}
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
    paddingTop: Spacing.two,
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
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
