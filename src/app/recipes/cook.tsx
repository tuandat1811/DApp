import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar } from '@/components/top-bar';
import { BottomTabInset, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import { CookedSheet } from '@/features/recipes/cooked-sheet';
import { clearIngredientChecks } from '@/features/recipes/ingredient-checks';
import { scaleRecipe } from '@/features/recipes/scale';
import { useRecipe, type RecipeDetail } from '@/features/recipes/recipe-repository';
import { RECIPES_HOME } from '@/features/recipes/routes';
import { StepTimers } from '@/features/timers/timer-chip';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { unitLabel } from '@/i18n/units';
import { formatQuantity } from '@/lib/number';

/** Cooking mode: one step per page, big text, screen kept on. */
export default function CookScreen() {
  useKeepAwake();
  const { id, scale } = useLocalSearchParams<{ id: string; scale?: string }>();
  const { data: saved } = useRecipe(Number(id));
  // Same amounts as the recipe screen it was opened from.
  const recipe = saved ? scaleRecipe(saved, Number(scale ?? 1)) : saved;
  const t = useT();

  const close = () => (router.canGoBack() ? router.back() : router.replace(RECIPES_HOME));

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <TopBar leftLabel={t.common.close} onLeft={close} title={recipe?.title} />
        {recipe ? <CookingSteps recipe={recipe} onFinish={close} /> : null}
      </SafeAreaView>
    </ThemedView>
  );
}

function CookingSteps({ recipe, onFinish }: { recipe: RecipeDetail; onFinish: () => void }) {
  const theme = useTheme();
  const t = useT();
  const c = t.recipes.cookMode;
  // Page 0 is "get everything ready"; pages 1…n are the steps.
  const [page, setPage] = useState(0);
  const [cooked, setCooked] = useState(false);
  const last = recipe.steps.length;
  const step = page > 0 ? recipe.steps[page - 1] : null;

  return (
    <View style={styles.flex}>
      <View style={styles.progress}>
        {Array.from({ length: last + 1 }, (_, i) => (
          <View
            key={i}
            style={[
              styles.progressDot,
              { backgroundColor: i <= page ? theme.accent : theme.backgroundSelected },
            ]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {step == null ? (
          <>
            <ThemedText type="title">{c.prepare}</ThemedText>
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              {recipe.ingredients.length === 0 ? (
                <ThemedText themeColor="textSecondary" style={styles.cardRow}>
                  {c.noIngredients}
                </ThemedText>
              ) : (
                recipe.ingredients.map((item, index) => (
                  <View key={item.id}>
                    {index > 0 && <Divider />}
                    <View style={styles.cardRow}>
                      <ThemedText style={[styles.bigLine, styles.flex]}>{ingredientLabel(item.name)}</ThemedText>
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        {formatQuantity(item.quantity, item.unit) || (item.unit && unitLabel(item.unit))}
                      </ThemedText>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        ) : (
          <>
            <ThemedText type="smallBold" style={{ color: theme.accent }}>
              {c.step(page, last)}
            </ThemedText>
            <ThemedText style={styles.stepText}>{step.text}</ThemedText>
            <StepTimers
              large
              stepKey={`recipe-${recipe.id}-step-${page}`}
              label={t.timers.stepLabel(recipe.title, page)}
              text={step.text}
            />
          </>
        )}
      </ScrollView>

      <View style={styles.nav}>
        <NavButton
          label={c.previous}
          onPress={() => setPage(page - 1)}
          disabled={page === 0}
          secondary
        />
        {page < last ? (
          <NavButton label={page === 0 ? c.begin : c.next} onPress={() => setPage(page + 1)} />
        ) : (
          <NavButton label={c.finish} onPress={() => setCooked(true)} />
        )}
      </View>

      {cooked && (
        <CookedSheet
          recipe={recipe}
          onClose={() => setCooked(false)}
          onDone={() => {
            // As on the recipe screen: what was bought is used now.
            clearIngredientChecks(recipe.id);
            onFinish();
          }}
        />
      )}
    </View>
  );
}

function NavButton({
  label,
  onPress,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.navButton,
        secondary
          ? { backgroundColor: theme.backgroundElement, borderColor: theme.border, borderWidth: 1 }
          : { backgroundColor: theme.accent },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <ThemedText type="smallBold" themeColor={secondary ? 'text' : 'onAccent'} style={styles.navLabel}>
        {label}
      </ThemedText>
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
    // On native this screen covers the tab bar; on web the tab bar stays on top of it.
    paddingBottom: Platform.OS === 'web' ? BottomTabInset : 0,
  },
  flex: {
    flex: 1,
  },
  progress: {
    flexDirection: 'row',
    gap: Spacing.one,
    marginBottom: Spacing.three,
  },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  page: {
    gap: Spacing.three,
    paddingBottom: Spacing.four,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  bigLine: {
    fontSize: 18,
    lineHeight: 26,
  },
  /** Big enough to read from a step away, with wet hands. */
  stepText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 24,
    lineHeight: 36,
  },
  nav: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  navButton: {
    flex: 1,
    borderRadius: Radius.input,
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  navLabel: {
    fontSize: 16,
  },
  dimmed: {
    opacity: 0.5,
  },
});
