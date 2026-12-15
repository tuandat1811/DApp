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

import { SceneHeader } from '@/components/scene-header';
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
import { useSuggestions, type RecipeNeeds } from '@/features/discover/suggestions';
import { countMissing, useAllIngredientChecks } from '@/features/recipes/ingredient-checks';
import { findImportedRecipe, saveRecipe } from '@/features/recipes/recipe-repository';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { useT } from '@/i18n';

/** How many of your own recipes to suggest. */
const OWN_LIMIT = 5;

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
          <LinkImport />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

// ---------- your own recipes, by what is in the fridge ----------

function OwnRecipes({ recipes: all }: { recipes: RecipeNeeds[] }) {
  const theme = useTheme();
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
