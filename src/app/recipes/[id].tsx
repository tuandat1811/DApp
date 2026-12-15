import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RemoteImage } from '@/components/remote-image';
import { HeaderButton, SceneHeader } from '@/components/scene-header';
import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar } from '@/components/top-bar';
import { BottomTabInset, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import {
  clearIngredientChecks,
  setIngredientChecked,
  useIngredientChecks,
} from '@/features/recipes/ingredient-checks';
import { setFavorite, useRecipe, type RecipeDetail } from '@/features/recipes/recipe-repository';
import { CookedSheet } from '@/features/recipes/cooked-sheet';
import { scaleRecipe } from '@/features/recipes/scale';
import { ServingsStepper } from '@/features/recipes/servings-stepper';
import { RECIPES_HOME } from '@/features/recipes/routes';
import { addShoppingItem } from '@/features/shopping/shopping-repository';
import { StepTimers } from '@/features/timers/timer-chip';
import { SHOPPING_HOME } from '@/features/shopping/routes';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { unitLabel } from '@/i18n/units';
import { formatMinutes, formatQuantity } from '@/lib/number';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe } = useRecipe(Number(id));
  const t = useT();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(RECIPES_HOME));

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <TopBar leftLabel={t.recipes.back} onLeft={goBack} />
        {recipe === undefined ? null : recipe === null ? (
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {t.recipes.notFound}
          </ThemedText>
        ) : (
          <RecipeBody recipe={recipe} />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function RecipeBody({ recipe: original }: { recipe: RecipeDetail }) {
  const theme = useTheme();
  const t = useT();
  const [addedToShopping, setAddedToShopping] = useState(false);
  const [adding, setAdding] = useState(false);
  const [cookedOpen, setCookedOpen] = useState(false);
  /** Amounts are multiplied by this (servings changed). */
  const [factor, setFactor] = useState(1);
  const recipe = scaleRecipe(original, factor);
  /** Shown after "Đã nấu": how many fridge items changed. */
  const [cookedNotice, setCookedNotice] = useState<number | null>(null);

  const meta = [
    recipe.prepMinutes ? t.recipes.prep(formatMinutes(recipe.prepMinutes)) : '',
    recipe.cookMinutes ? t.recipes.cook(formatMinutes(recipe.cookMinutes)) : '',
  ].filter(Boolean);

  const checks = useIngredientChecks(recipe.id);
  // A picture that will not load leaves no empty box (until the recipe gets another one).
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const hasManualChecks = Object.keys(checks).length > 0;
  /** Ticked by hand (bought), or else ticked because it is in the fridge. */
  const isChecked = (i: RecipeDetail['ingredients'][number]) => checks[i.ingredientId] ?? i.inPantry;

  const required = recipe.ingredients.filter((i) => !i.optional);
  const missing = required.filter((i) => !isChecked(i));
  // Counted per ingredient: a recipe may list one twice (its amounts are added on the list).
  const requiredCount = new Set(required.map((i) => i.ingredientId)).size;
  const missingCount = new Set(missing.map((i) => i.ingredientId)).size;

  const addMissingToShopping = async () => {
    // A second tap while saving would add every amount again (the list tops up same items).
    if (adding) return;
    setAdding(true);
    try {
      for (const i of missing) {
        await addShoppingItem({ name: i.name, quantity: i.quantity, unit: i.unit, recipeId: recipe.id });
      }
      setAddedToShopping(true);
    } finally {
      setAdding(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {recipe.imageUri && recipe.imageUri !== brokenImage ? (
        <RemoteImage
          source={recipe.imageUri}
          onError={() => setBrokenImage(recipe.imageUri)}
          style={[styles.image, { backgroundColor: theme.backgroundSelected }]}
          contentFit="cover"
          transition={150}
          accessibilityLabel={recipe.title}
        />
      ) : null}

      <SceneHeader
        title={recipe.title}
        subtitle={meta.join(' · ') || undefined}
        actions={
          <>
            <HeaderButton
              label={recipe.favorite ? '★' : '☆'}
              accessibilityLabel={recipe.favorite ? t.recipes.unfavorite : t.recipes.favorite}
              filled={recipe.favorite}
              onPress={() => setFavorite(recipe.id, !recipe.favorite)}
            />
            <HeaderButton
              label={t.common.edit}
              onPress={() =>
                router.push({ pathname: '/recipes/editor', params: { id: String(recipe.id) } })
              }
            />
          </>
        }
      />

      {recipe.description ? (
        <ThemedText themeColor="textSecondary">{recipe.description}</ThemedText>
      ) : null}

      <View style={styles.cookRow}>
        {recipe.steps.length > 0 && (
          <Pressable
            onPress={() => router.push({ pathname: '/recipes/cook', params: { id: String(recipe.id), scale: String(factor) } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, styles.flex, { backgroundColor: theme.accent }, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="onAccent">
              {t.recipes.startCooking}
            </ThemedText>
          </Pressable>
        )}
        <Pressable
          onPress={() => {
            setCookedNotice(null);
            setCookedOpen(true);
          }}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            styles.flex,
            { borderWidth: 1, borderColor: theme.accent },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold" style={{ color: theme.accent }}>
            {t.recipes.cooked}
          </ThemedText>
        </Pressable>
      </View>
      {cookedNotice != null && (
        <ThemedText type="small" style={{ color: theme.success }}>
          {cookedNotice > 0
            ? t.recipes.cookedChanged(cookedNotice)
            : t.recipes.cookedUnchanged}
        </ThemedText>
      )}

      <ServingsStepper base={original.servings} factor={factor} onChange={setFactor} />

      <Section
        title={t.recipes.ingredients}
        aside={
          required.length > 0
            ? missing.length === 0
              ? t.recipes.allIngredients
              : t.recipes.haveCount(requiredCount - missingCount, requiredCount)
            : undefined
        }
        asideColor={missing.length === 0 ? theme.success : theme.textSecondary}>
        {recipe.ingredients.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.cardEmpty}>
            {t.recipes.noIngredients}
          </ThemedText>
        ) : (
          recipe.ingredients.map((item, index) => {
            const checked = isChecked(item);
            const fromFridge = checked && checks[item.ingredientId] === undefined;
            const name = ingredientLabel(item.name);
            return (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <Pressable
                  onPress={() => setIngredientChecked(recipe.id, item.ingredientId, !checked)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  accessibilityLabel={name}
                  style={({ pressed }) => [styles.ingredientRow, pressed && styles.pressed]}>
                  <View
                    style={[
                      styles.checkbox,
                      { borderColor: checked ? theme.success : theme.textSecondary },
                      checked && { backgroundColor: theme.success },
                    ]}>
                    {checked && (
                      <ThemedText style={[styles.checkmark, { color: theme.background }]}>✓</ThemedText>
                    )}
                  </View>
                  <View style={styles.flex}>
                    <ThemedText themeColor={checked ? 'textSecondary' : 'text'}>
                      {name}
                      {item.optional ? (
                        <ThemedText type="small" themeColor="textSecondary">
                          {'  '}{t.recipes.optionalTag}
                        </ThemedText>
                      ) : null}
                    </ThemedText>
                    {item.note ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        {item.note}
                      </ThemedText>
                    ) : null}
                    {fromFridge ? (
                      <ThemedText type="small" style={{ color: theme.success }}>
                        {t.recipes.inFridgeTag}
                      </ThemedText>
                    ) : null}
                  </View>
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {formatQuantity(item.quantity, item.unit) || (item.unit && unitLabel(item.unit))}
                  </ThemedText>
                </Pressable>
              </View>
            );
          })
        )}
      </Section>
      {hasManualChecks && (
        <Pressable
          onPress={() => clearIngredientChecks(recipe.id)}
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
            {addedToShopping
              ? t.recipes.addedToShopping
              : t.recipes.addMissing(missingCount)}
          </ThemedText>
        </Pressable>
      )}

      <Section title={t.recipes.steps}>
        {recipe.steps.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.cardEmpty}>
            {t.recipes.noSteps}
          </ThemedText>
        ) : (
          recipe.steps.map((step, index) => (
            <View key={step.id}>
              {index > 0 && <Divider />}
              <View style={styles.stepRow}>
                <ThemedText type="display" style={[styles.stepNumber, { color: theme.tape }]}>
                  {index + 1}
                </ThemedText>
                <View style={[styles.flex, styles.stepBody]}>
                  <ThemedText>{step.text}</ThemedText>
                  <StepTimers
                    stepKey={`recipe-${recipe.id}-step-${index + 1}`}
                    label={t.timers.stepLabel(recipe.title, index + 1)}
                    text={step.text}
                  />
                </View>
              </View>
            </View>
          ))
        )}
      </Section>

      {cookedOpen && (
        <CookedSheet
          recipe={recipe}
          onClose={() => setCookedOpen(false)}
          onDone={(n) => {
            setCookedOpen(false);
            setCookedNotice(n);
            // Bought for this cook and now used: next time starts from the fridge again.
            clearIngredientChecks(recipe.id);
          }}
        />
      )}

      {recipe.sourceUrl ? (
        <Pressable onPress={() => Linking.openURL(recipe.sourceUrl!)} accessibilityRole="link">
          <ThemedText type="small" style={{ color: theme.accent }}>
            {recipe.source === 'api' ? t.recipes.fromMealDb : ''}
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
          <ThemedText type="smallBold" style={{ color: asideColor }}>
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
  image: {
    width: '100%',
    aspectRatio: 16 / 10,
    // Tablets and landscape: the photo would otherwise fill the screen.
    maxHeight: 320,
    borderRadius: Radius.card,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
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
  checkmark: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    lineHeight: 16,
  },
  clearChecks: {
    alignSelf: 'flex-start',
    marginTop: -Spacing.two,
  },
  stepRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  stepBody: {
    gap: Spacing.two,
  },
  stepNumber: {
    fontSize: 32,
    lineHeight: 40,
    minWidth: 24,
  },
  cookRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  button: {
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
