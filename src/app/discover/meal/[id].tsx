import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RemoteImage } from '@/components/remote-image';
import { SceneHeader } from '@/components/scene-header';
import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar } from '@/components/top-bar';
import { useDbQuery } from '@/db/use-db-query';
import { BottomTabInset, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { toVietnameseIngredient } from '@/features/discover/ingredient-dictionary';
import { parseAmount } from '@/features/discover/ingredient-line';
import { getMeal, mealToRecipeInput, type MealDetail } from '@/features/discover/mealdb';
import { DISCOVER_HOME } from '@/features/discover/routes';
import { useStoredIngredientNames } from '@/features/discover/suggestions';
import { displayName, normalizeName } from '@/features/ingredients/ingredient-repository';
import {
  clearIngredientChecks,
  setIngredientChecked,
  useIngredientChecks,
} from '@/features/recipes/ingredient-checks';
import { findSavedRecipe, loadRecipe, saveRecipe } from '@/features/recipes/recipe-repository';
import { addShoppingItem } from '@/features/shopping/shopping-repository';
import { SHOPPING_HOME } from '@/features/shopping/routes';
import { useTheme } from '@/hooks/use-theme';
import { useLanguage, useT } from '@/i18n';

export default function MealScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const meal = useQuery({
    queryKey: ['mealdb', 'meal', id],
    queryFn: () => getMeal(id),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const t = useT();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(DISCOVER_HOME));

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <TopBar leftLabel={t.discover.back} onLeft={goBack} />
        {meal.isPending ? (
          <ActivityIndicator style={styles.loading} />
        ) : meal.isError ? (
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {t.discover.meal.loadError}
          </ThemedText>
        ) : meal.data == null ? (
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {t.discover.meal.notFound}
          </ThemedText>
        ) : (
          <MealBody meal={meal.data} />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function MealBody({ meal }: { meal: MealDetail }) {
  const theme = useTheme();
  const t = useT();
  const { locale } = useLanguage();
  const { data: stored } = useStoredIngredientNames();
  // Follows saves and deletes, so the button is right after coming back.
  const { data: savedId } = useDbQuery(() => findSavedRecipe('api', meal.id), [meal.id], ['recipes'], null as number | null);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addedToShopping, setAddedToShopping] = useState(false);
  const listKey = `meal-${meal.id}`;
  const checks = useIngredientChecks(listKey);

  const items = meal.ingredients.map((i) => {
    const vi = toVietnameseIngredient(i.name);
    const key = normalizeName(vi);
    const inPantry = stored.has(key);
    // Ticked by hand (bought), or else ticked because it is in the fridge.
    return { ...i, vi, key, inPantry, checked: checks[key] ?? inPantry };
  });
  const have = items.filter((i) => i.checked).length;
  // One line per ingredient: TheMealDB sometimes lists one twice.
  const missing = items.filter((i, index) => !i.checked && items.findIndex((o) => o.key === i.key) === index);

  const addMissingToShopping = async () => {
    // A second tap while saving would add every amount again.
    if (adding) return;
    setAdding(true);
    try {
      for (const i of missing) {
        const amount = parseAmount(i.measure);
        await addShoppingItem({ name: i.vi, quantity: amount.quantity, unit: amount.unit });
      }
      setAddedToShopping(true);
    } finally {
      setAdding(false);
    }
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // Checked again here in case it was saved since the screen opened.
      const id = (await findSavedRecipe('api', meal.id)) ?? (await saveRecipe(null, mealToRecipeInput(meal)));
      // Ticks made here carry over to the saved recipe.
      const saved = await loadRecipe(id);
      for (const ingredient of saved?.ingredients ?? []) {
        const tick = checks[normalizeName(ingredient.name)];
        if (tick !== undefined) setIngredientChecked(id, ingredient.ingredientId, tick);
      }
      router.push({ pathname: '/recipes/[id]', params: { id: String(id) } }, { withAnchor: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {meal.thumb ? (
        <RemoteImage
          source={meal.thumb}
          style={[styles.image, { backgroundColor: theme.backgroundSelected }]}
          contentFit="cover"
          transition={150}
          accessibilityLabel={meal.name}
        />
      ) : null}

      <SceneHeader title={meal.name} subtitle={[meal.category, meal.area].filter(Boolean).join(' · ') || undefined} />

      <Pressable
        onPress={save}
        disabled={saving}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: savedId ? theme.backgroundSelected : theme.accent },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="smallBold" themeColor={savedId ? 'text' : 'onAccent'}>
          {saving ? t.common.saving : savedId ? t.discover.meal.alreadySaved : t.discover.meal.save}
        </ThemedText>
      </Pressable>

      <Section
        title={t.recipes.ingredients}
        aside={
          items.length > 0
            ? have === items.length
              ? t.recipes.allIngredients
              : t.recipes.haveCount(have, items.length)
            : undefined
        }
        asideColor={have === items.length ? theme.success : theme.textSecondary}>
        {items.map((item, index) => {
          const name = locale === 'en' ? item.name : displayName(item.vi);
          const fromFridge = item.checked && checks[item.key] === undefined;
          return (
            <View key={`${item.name}-${index}`}>
              {index > 0 && <Divider />}
              <Pressable
                onPress={() => setIngredientChecked(listKey, item.key, !item.checked)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.checked }}
                accessibilityLabel={name}
                style={({ pressed }) => [styles.ingredientRow, pressed && styles.pressed]}>
                <View
                  style={[
                    styles.checkbox,
                    { borderColor: item.checked ? theme.success : theme.textSecondary },
                    item.checked && { backgroundColor: theme.success },
                  ]}>
                  {item.checked && (
                    <ThemedText style={[styles.checkmark, { color: theme.background }]}>✓</ThemedText>
                  )}
                </View>
                <View style={styles.flex}>
                  {/* TheMealDB names are English; in Vietnamese the saved name leads, the original below. */}
                  <ThemedText themeColor={item.checked ? 'textSecondary' : 'text'}>{name}</ThemedText>
                  {locale === 'vi' && item.vi !== item.name ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {item.name}
                    </ThemedText>
                  ) : null}
                  {fromFridge ? (
                    <ThemedText type="small" style={{ color: theme.success }}>
                      {t.recipes.inFridgeTag}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText type="smallBold" themeColor="textSecondary" style={styles.measure}>
                  {item.measure}
                </ThemedText>
              </Pressable>
            </View>
          );
        })}
      </Section>
      {Object.keys(checks).length > 0 && (
        <Pressable
          onPress={() => clearIngredientChecks(listKey)}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.clearChecks, pressed && styles.pressed]}>
          <ThemedText type="small" style={{ color: theme.accent }}>
            {t.recipes.clearChecks}
          </ThemedText>
        </Pressable>
      )}

      {missing.length > 0 && (
        <Pressable
          onPress={addedToShopping ? () => router.navigate(SHOPPING_HOME) : addMissingToShopping}
          disabled={adding}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: addedToShopping ? theme.backgroundSelected : theme.accent },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold" themeColor={addedToShopping ? 'text' : 'onAccent'}>
            {addedToShopping ? t.recipes.addedToShopping : t.recipes.addMissing(missing.length)}
          </ThemedText>
        </Pressable>
      )}

      <Section title={t.recipes.steps} aside={t.discover.meal.stepsLanguage}>
        {meal.steps.map((step, index) => (
          <View key={index}>
            {index > 0 && <Divider />}
            <View style={styles.stepRow}>
              <ThemedText type="display" style={[styles.stepNumber, { color: theme.tape }]}>
                {index + 1}
              </ThemedText>
              <ThemedText style={styles.flex}>{step}</ThemedText>
            </View>
          </View>
        ))}
      </Section>

      {meal.sourceUrl ? (
        <Pressable onPress={() => Linking.openURL(meal.sourceUrl!)} accessibilityRole="link">
          <ThemedText type="small" style={{ color: theme.accent }}>
            {t.common.viewOriginal}
          </ThemedText>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function Section({
  title,
  aside,
  asideColor,
  children,
}: {
  title: string;
  aside?: string;
  asideColor?: string;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ThemedText type="subtitle">{title}</ThemedText>
        {aside ? (
          <ThemedText type="smallBold" style={{ color: asideColor ?? theme.textSecondary }}>
            {aside}
          </ThemedText>
        ) : null}
      </View>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>{children}</View>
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
    paddingBottom: Spacing.five,
  },
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
  },
  image: {
    width: '100%',
    aspectRatio: 16 / 10,
    // Tablets and landscape: the photo would otherwise fill the screen.
    maxHeight: 320,
    borderRadius: Radius.card,
  },
  button: {
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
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
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearChecks: {
    alignSelf: 'flex-start',
    marginTop: -Spacing.two,
  },
  checkmark: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    lineHeight: 16,
  },
  measure: {
    maxWidth: '40%',
    textAlign: 'right',
  },
  stepRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  stepNumber: {
    fontSize: 32,
    lineHeight: 40,
    minWidth: 24,
  },
  pressed: {
    opacity: 0.7,
  },
});
