import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TextField } from '@/components/form';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeading } from '@/components/section-heading';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import {
  fetchRecipeFromLink,
  importedToRecipeInput,
  normalizeLink,
  PageBlockedError,
} from '@/features/discover/import-from-link';
import { useSuggestions, type RecipeNeeds } from '@/features/discover/suggestions';
import { countMissing, useAllIngredientChecks } from '@/features/recipes/ingredient-checks';
import { findImportedRecipe, saveRecipe, useRecipePhotos } from '@/features/recipes/recipe-repository';
import { RecipeTile, TILE_GAP, useTileGrid } from '@/features/recipes/recipe-tile';
import { useBottomSpace } from '@/hooks/use-bottom-space';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { useT } from '@/i18n';

/** Rows of your own recipes to suggest. */
const OWN_ROWS = 2;

export default function DiscoverScreen() {
  const today = useToday();
  const { data } = useSuggestions(today);
  const bottomSpace = useBottomSpace();
  const t = useT();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <ScreenHeader title={t.discover.title} subtitle={t.discover.subtitle} />
          <OwnRecipes recipes={data.recipes} />
          <LinkImport />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

// ---------- your own recipes, by what is in the fridge ----------

function OwnRecipes({ recipes: all }: { recipes: RecipeNeeds[] }) {
  const t = useT();
  // Counted as on the recipe itself: a tick set by hand wins, otherwise what the fridge has.
  const checks = useAllIngredientChecks(all.map((r) => r.id));
  const recipes = all
    .map((r) => {
      const recipeChecks = checks[r.id];
      return {
        id: r.id,
        title: r.title,
        total: r.required.length,
        missing: countMissing(r.required, recipeChecks),
        // Expiring food that is actually going into the dish (not ticked off as unwanted).
        usesExpiring: r.expiring.filter((id) => recipeChecks?.[id] ?? true).length,
      };
    })
    // Only recipes you can start on: at least one ingredient there.
    .filter((r) => r.missing < r.total)
    // Fewest missing first; among equals, the one that rescues more expiring food.
    .sort(
      (a, b) =>
        a.missing - b.missing ||
        b.usesExpiring - a.usesExpiring ||
        a.missing / a.total - b.missing / b.total,
    );
  const { data: photos } = useRecipePhotos();
  const grid = useTileGrid();
  const limit = OWN_ROWS * grid.columns;
  const shown = recipes.slice(0, limit);

  return (
    <Section
      title={t.discover.fromFridge}
      aside={recipes.length > limit ? t.discover.dishCount(recipes.length) : undefined}>
      {shown.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t.discover.noOwnMatches}
        </ThemedText>
      ) : (
        <View style={styles.grid}>
          {shown.map((r) => {
            const status = r.missing === 0 ? t.recipes.allIngredients : t.discover.missing(r.missing, r.total);
            return (
              <RecipeTile
                key={r.id}
                title={r.title}
                imageUri={photos[r.id]}
                width={grid.width}
                caption={r.usesExpiring > 0 ? `${status} · ${t.discover.usesExpiring(r.usesExpiring)}` : status}
                captionColor={r.usesExpiring > 0 ? 'warning' : r.missing === 0 ? 'success' : 'textSecondary'}
                onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: String(r.id) } }, { withAnchor: true })}
              />
            );
          })}
        </View>
      )}
    </Section>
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
      <SectionHeading title={title} aside={aside} />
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
  },
  content: {
    gap: Spacing.four,
    paddingTop: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: TILE_GAP,
    rowGap: Spacing.four,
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
