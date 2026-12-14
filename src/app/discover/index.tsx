import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RemoteImage } from '@/components/remote-image';
import { SceneHeader } from '@/components/scene-header';
import { Chip } from '@/components/chip';
import { Divider } from '@/components/divider';
import { TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import {
  fetchRecipeFromLink,
  importedToRecipeInput,
  normalizeLink,
  PageBlockedError,
} from '@/features/discover/import-from-link';
import { mealsByIngredient, searchMeals, type MealSummary } from '@/features/discover/mealdb';
import { useSuggestions, type CookableRecipe } from '@/features/discover/suggestions';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import { findImportedRecipe, saveRecipe } from '@/features/recipes/recipe-repository';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { useT } from '@/i18n';

/** How many of your own recipes to suggest, and how many more online results each "show more" shows. */
const OWN_LIMIT = 5;
const ONLINE_PAGE = 12;

export default function DiscoverScreen() {
  const today = useToday();
  const { data } = useSuggestions(today);
  const t = useT();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SceneHeader title={t.discover.title} subtitle={t.discover.subtitle} />
          <OwnRecipes recipes={data.recipes} />
          <OnlineRecipes ingredients={data.ingredients} />
          <LinkImport />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

// ---------- your own recipes, by what is in the fridge ----------

function OwnRecipes({ recipes }: { recipes: CookableRecipe[] }) {
  const theme = useTheme();
  const t = useT();
  const shown = recipes.slice(0, OWN_LIMIT);

  return (
    <Section
      title={t.discover.fromFridge}
      aside={recipes.length > OWN_LIMIT ? t.discover.dishCount(recipes.length) : undefined}>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {shown.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.cardEmpty}>
            {t.discover.noOwnMatches}
          </ThemedText>
        ) : (
          shown.map((r, index) => (
            <View key={r.id}>
              {index > 0 && <Divider />}
              <Pressable
                onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: String(r.id) } }, { withAnchor: true })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.ownRow, pressed && styles.pressed]}>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{r.title}</ThemedText>
                  {r.usesExpiring > 0 && (
                    <ThemedText type="small" style={{ color: theme.warning }}>
                      {t.discover.usesExpiring(r.usesExpiring)}
                    </ThemedText>
                  )}
                </View>
                <ThemedText
                  type="smallBold"
                  style={{ color: r.missing === 0 ? theme.success : theme.textSecondary }}>
                  {r.missing === 0 ? t.recipes.allIngredients : t.discover.missing(r.missing, r.total)}
                </ThemedText>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </Section>
  );
}

// ---------- TheMealDB ----------

type OnlineQuery = { kind: 'ingredient'; name: string; label: string } | { kind: 'search'; text: string };

function OnlineRecipes({ ingredients }: { ingredients: { name: string; mealDbName: string; expiringSoon: boolean }[] }) {
  const t = useT();
  const [search, setSearch] = useState('');
  const [chosen, setChosenState] = useState<OnlineQuery | null>(null);
  const [limit, setLimit] = useState(ONLINE_PAGE);
  const setChosen = (q: OnlineQuery) => {
    setChosenState(q);
    setLimit(ONLINE_PAGE);
  };

  // Until something is picked, start from the ingredient that expires first.
  const first = ingredients[0];
  const query: OnlineQuery | null =
    chosen ?? (first ? { kind: 'ingredient', name: first.mealDbName, label: first.name } : null);

  const results = useQuery({
    queryKey: ['mealdb', query],
    queryFn: () =>
      query!.kind === 'ingredient' ? mealsByIngredient(query!.name) : searchMeals(query!.text),
    enabled: query != null,
    staleTime: 60 * 60 * 1000,
  });

  const submitSearch = () => {
    const text = search.trim();
    if (text) setChosen({ kind: 'search', text });
  };

  const meals = results.data ?? [];

  return (
    <Section title={t.discover.online} aside={t.discover.onlineSource}>
      {ingredients.length > 0 && (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {ingredients.map((i) => (
              <Chip
                key={i.mealDbName}
                label={(i.expiringSoon ? '⏳ ' : '') + ingredientLabel(i.name)}
                selected={query?.kind === 'ingredient' && query.name === i.mealDbName}
                onPress={() => setChosen({ kind: 'ingredient', name: i.mealDbName, label: i.name })}
              />
            ))}
          </ScrollView>
        </View>
      )}
      <TextField
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={submitSearch}
        placeholder={t.discover.searchPlaceholder}
        returnKeyType="search"
        autoCapitalize="none"
      />

      {query == null ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t.discover.onlineHint}
        </ThemedText>
      ) : results.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : results.isError ? (
        <ThemedText type="small" themeColor="danger">
          {t.discover.onlineError}
        </ThemedText>
      ) : meals.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {query.kind === 'search'
            ? t.discover.noSearchResults(query.text)
            : t.discover.noIngredientResults(ingredientLabel(query.label))}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {query.kind === 'search'
              ? t.discover.searchResults(meals.length, query.text)
              : t.discover.ingredientResults(meals.length, ingredientLabel(query.label))}
          </ThemedText>
          <View style={styles.grid}>
            {meals.slice(0, limit).map((m) => (
              <MealCard key={m.id} meal={m} />
            ))}
          </View>
          {meals.length > limit && (
            <View style={styles.more}>
              <Chip
                label={t.discover.showMore(meals.length - limit)}
                onPress={() => setLimit(limit + ONLINE_PAGE)}
              />
            </View>
          )}
        </>
      )}
    </Section>
  );
}

function MealCard({ meal }: { meal: MealSummary }) {
  const theme = useTheme();
  // Tablets and landscape: three across, so the photos stay a sensible size.
  const wide = useWindowDimensions().width >= 600;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/discover/meal/[id]', params: { id: meal.id } })}
      accessibilityRole="button"
      accessibilityLabel={meal.name}
      style={({ pressed }) => [
        styles.mealCard,
        wide && styles.mealCardWide,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <RemoteImage
        source={meal.thumb ? `${meal.thumb}/medium` : undefined}
        style={[styles.mealImage, { backgroundColor: theme.backgroundSelected }]}
        contentFit="cover"
        transition={150}
      />
      {/* Padding sits on a wrapper: on web, a clamped line would show through the text's own padding. */}
      <View style={styles.mealName}>
        <ThemedText type="smallBold" numberOfLines={2}>
          {meal.name}
        </ThemedText>
      </View>
    </Pressable>
  );
}

// ---------- import from a link ----------

function LinkImport() {
  const theme = useTheme();
  const t = useT();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const importLink = async () => {
    if (!link.trim() || busy) return;
    setBusy(true);
    setError(null);
    const openRecipe = (id: number) => {
      setLink('');
      router.push({ pathname: '/recipes/[id]', params: { id: String(id) } }, { withAnchor: true });
    };
    try {
      // Already imported from this link: open it instead of saving a second copy.
      const saved = await findImportedRecipe([normalizeLink(link)]);
      if (saved != null) return openRecipe(saved);
      const { recipe, url } = await fetchRecipeFromLink(link);
      const id = (await findImportedRecipe([url])) ?? (await saveRecipe(null, importedToRecipeInput(recipe, url)));
      openRecipe(id);
    } catch (err) {
      if (err instanceof PageBlockedError && Platform.OS !== 'web') {
        // The site turned the app away; open it in the in-app browser instead.
        router.push({ pathname: '/discover/import', params: { url: err.url } });
        return;
      }
      setError(err instanceof Error ? err.message : t.discover.importFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={t.discover.importTitle}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.discover.importIntro}
      </ThemedText>
      <View style={styles.linkRow}>
        <TextField
          value={link}
          onChangeText={(t) => {
            setLink(t);
            setError(null);
          }}
          onSubmitEditing={importLink}
          placeholder="https://…"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          invalid={!!error}
          style={styles.flex}
        />
        <Pressable
          onPress={importLink}
          disabled={busy || !link.trim()}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.linkButton,
            { backgroundColor: theme.accent, opacity: busy || !link.trim() ? 0.5 : 1 },
            pressed && styles.pressed,
          ]}>
          {busy ? (
            <ActivityIndicator color={theme.onAccent} />
          ) : (
            <ThemedText type="smallBold" themeColor="onAccent">
              {t.discover.importButton}
            </ThemedText>
          )}
        </Pressable>
      </View>
      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
    </Section>
  );
}

// ---------- layout ----------

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ThemedText type="subtitle">{title}</ThemedText>
        {aside ? (
          <ThemedText type="small" themeColor="textSecondary">
            {aside}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </View>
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
    paddingBottom: BottomTabInset,
  },
  content: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: Spacing.two,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  cardEmpty: {
    paddingVertical: Spacing.three,
  },
  ownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  chips: {
    gap: Spacing.two,
  },
  loading: {
    paddingVertical: Spacing.four,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  mealCard: {
    flexBasis: '46%',
    flexGrow: 1,
    maxWidth: '50%',
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  mealCardWide: {
    flexBasis: '30%',
    maxWidth: '33.4%',
  },
  mealImage: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  mealName: {
    padding: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  more: {
    alignItems: 'center',
  },
  linkRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'stretch',
  },
  linkButton: {
    borderRadius: Radius.input,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  pressed: {
    opacity: 0.7,
  },
});
