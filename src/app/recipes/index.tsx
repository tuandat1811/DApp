import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HeaderButton, SceneHeader } from '@/components/scene-header';
import { Chip } from '@/components/chip';
import { TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { countMissing, useAllIngredientChecks } from '@/features/recipes/ingredient-checks';
import { useRecipeSummaries, type RecipeSummary } from '@/features/recipes/recipe-repository';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatMinutes } from '@/lib/number';
import { foldText } from '@/lib/text';

type Filter = 'all' | 'favorite' | 'ready';

export default function RecipesScreen() {
  const t = useT();
  const { data: all } = useRecipeSummaries();
  const [query, setQuery] = useState('');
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

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <SceneHeader
          title={t.recipes.title}
          subtitle={all.length > 0 ? t.recipes.count(all.length) : t.recipes.emptySubtitle}
          actions={<HeaderButton label={t.common.addNew} filled onPress={openEditor} />}
        />

        {all.length > 0 && (
          <>
            <TextField
              value={query}
              onChangeText={setQuery}
              placeholder={t.recipes.searchPlaceholder}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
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
          </>
        )}

        <FlatList
          data={visible}
          keyExtractor={(r) => String(r.id)}
          renderItem={({ item }) => <RecipeCard recipe={item} missing={missingOf(item)} />}
          extraData={checks}
          contentContainerStyle={styles.list}
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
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

function RecipeCard({ recipe, missing }: { recipe: RecipeSummary; missing: number }) {
  const theme = useTheme();
  const t = useT();
  const minutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  const meta = [
    recipe.servings ? t.recipes.servings(recipe.servings) : '',
    minutes > 0 ? formatMinutes(minutes) : '',
  ].filter(Boolean);

  const ready = recipe.ingredientCount > 0 && missing === 0;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: String(recipe.id) } })}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <View style={styles.cardTop}>
        <ThemedText type="subtitle" style={styles.flex} numberOfLines={2}>
          {recipe.title}
        </ThemedText>
        {recipe.favorite && (
          <ThemedText type="subtitle" style={{ color: theme.warning }} accessibilityLabel={t.recipes.favorite}>
            ★
          </ThemedText>
        )}
      </View>
      {recipe.description ? (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {recipe.description}
        </ThemedText>
      ) : null}
      <View style={styles.cardBottom}>
        {meta.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {meta.join(' · ')}
          </ThemedText>
        )}
        {recipe.ingredientCount > 0 && (
          <ThemedText type="smallBold" style={{ color: ready ? theme.success : theme.textSecondary }}>
            {ready ? t.recipes.allIngredients : t.recipes.missingIngredients(missing, recipe.ingredientCount)}
          </ThemedText>
        )}
      </View>
    </Pressable>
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
  filters: {
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.three,
    paddingBottom: Spacing.three,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  cardBottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
  pressed: {
    opacity: 0.7,
  },
});
