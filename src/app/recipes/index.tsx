import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { TextField } from '@/components/form';
import { RoundButton, ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { countMissing, useAllIngredientChecks } from '@/features/recipes/ingredient-checks';
import {
  setFavorite,
  useRecipePhotos,
  useRecipeSummaries,
  type RecipeSummary,
} from '@/features/recipes/recipe-repository';
import { RecipeTile, TILE_GAP, useTileGrid } from '@/features/recipes/recipe-tile';
import { useBottomSpace } from '@/hooks/use-bottom-space';
import { useT } from '@/i18n';
import { foldText } from '@/lib/text';

type Filter = 'all' | 'favorite' | 'ready';

export default function RecipesScreen() {
  const t = useT();
  const { data: all } = useRecipeSummaries();
  const { data: photos } = useRecipePhotos();
  const grid = useTileGrid();
  const bottomSpace = useBottomSpace();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const checks = useAllIngredientChecks(all.map((r) => r.id));
  /** Required ingredients still missing: ticked on the recipe, or else in the fridge. */
  const missingOf = (r: RecipeSummary) => countMissing(r.required, checks[r.id]);
  /** Every required ingredient is there (and the recipe lists some). */
  const isReady = (r: RecipeSummary) => r.ingredientCount > 0 && missingOf(r) === 0;

  const q = foldText(query);
  const visible = all.filter((r) => {
    if (filter === 'favorite' && !r.favorite) return false;
    if (filter === 'ready' && !isReady(r)) return false;
    return !q || foldText(r.title).includes(q);
  });

  const openEditor = () => router.push('/recipes/editor');
  const toggleSearch = () => {
    setSearching(!searching);
    setQuery('');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScreenHeader
          title={t.recipes.title}
          subtitle={all.length > 0 ? t.recipes.count(all.length) : t.recipes.emptySubtitle}
          actions={
            <>
              {all.length > 0 && (
                <RoundButton icon="search" label={t.recipes.search} active={searching} onPress={toggleSearch} />
              )}
              <RoundButton icon="plus" label={t.recipes.editor.newTitle} onPress={openEditor} />
            </>
          }
        />

        {searching && (
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder={t.recipes.searchPlaceholder}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoFocus
          />
        )}

        {all.length > 0 && (
          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              <Chip label={t.common.all} selected={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label={t.recipes.filterFavorite} selected={filter === 'favorite'} onPress={() => setFilter('favorite')} />
              <Chip
                label={t.recipes.filterReady(all.filter(isReady).length)}
                selected={filter === 'ready'}
                onPress={() => setFilter('ready')}
              />
            </ScrollView>
          </View>
        )}

        <FlatList
          // A list cannot change its number of columns, so a rotated tablet gets a new one.
          key={grid.columns}
          numColumns={grid.columns}
          columnWrapperStyle={styles.gridRow}
          data={visible}
          keyExtractor={(r) => String(r.id)}
          renderItem={({ item }) => (
            <RecipeTile
              title={item.title}
              imageUri={photos[item.id]}
              width={grid.width}
              favorite={item.favorite}
              onToggleFavorite={() => setFavorite(item.id, !item.favorite)}
              caption={
                item.ingredientCount === 0
                  ? undefined
                  : isReady(item)
                    ? t.recipes.allIngredients
                    : t.discover.missing(missingOf(item), item.ingredientCount)
              }
              captionColor={isReady(item) ? 'success' : 'textSecondary'}
              onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: String(item.id) } })}
            />
          )}
          extraData={[checks, photos, grid.width]}
          contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {all.length === 0
                ? t.recipes.empty
                : t.recipes.noMatch}
            </ThemedText>
          }
        />
      </SafeAreaView>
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
  filters: {
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.four,
  },
  gridRow: {
    gap: TILE_GAP,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
});
