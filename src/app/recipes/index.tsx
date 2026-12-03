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
import { useRecipeSummaries, type RecipeSummary } from '@/features/recipes/recipe-repository';
import { useTheme } from '@/hooks/use-theme';
import { formatMinutes } from '@/lib/number';
import { foldText } from '@/lib/text';

type Filter = 'all' | 'favorite' | 'ready';

/** Every required ingredient is in the fridge (and the recipe lists some). */
const isReady = (r: RecipeSummary) => r.ingredientCount > 0 && r.haveCount === r.ingredientCount;

export default function RecipesScreen() {
  const { data: all } = useRecipeSummaries();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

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
          title="Công thức"
          subtitle={all.length > 0 ? `${all.length} món trong sổ` : 'Sổ công thức đang trống'}
          actions={<HeaderButton label="+ Thêm" filled onPress={openEditor} />}
        />

        {all.length > 0 && (
          <>
            <TextField
              value={query}
              onChangeText={setQuery}
              placeholder="Tìm món (gõ không dấu cũng được)"
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                <Chip label="Tất cả" selected={filter === 'all'} onPress={() => setFilter('all')} />
                <Chip label="★ Yêu thích" selected={filter === 'favorite'} onPress={() => setFilter('favorite')} />
                <Chip
                  label={`Nấu được ngay ${all.filter(isReady).length}`}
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
          renderItem={({ item }) => <RecipeCard recipe={item} />}
          contentContainerStyle={styles.list}
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {all.length === 0
                ? 'Chưa có công thức nào. Bấm "+ Thêm" để ghi món đầu tiên.'
                : 'Không có món nào khớp.'}
            </ThemedText>
          }
        />
      </SafeAreaView>
    </ThemedView>
  );
}

function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const theme = useTheme();
  const minutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  const meta = [
    recipe.servings ? `${recipe.servings} người` : '',
    minutes > 0 ? formatMinutes(minutes) : '',
  ].filter(Boolean);

  const ready = isReady(recipe);
  const missing = recipe.ingredientCount - recipe.haveCount;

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
          <ThemedText type="subtitle" style={{ color: theme.warning }} accessibilityLabel="Yêu thích">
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
            {ready ? 'Đủ nguyên liệu' : `Thiếu ${missing}/${recipe.ingredientCount} nguyên liệu`}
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
