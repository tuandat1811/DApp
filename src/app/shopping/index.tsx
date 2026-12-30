import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddRow } from '@/components/add-row';
import { Divider } from '@/components/divider';
import { Icon } from '@/components/icon';
import { RoundButton, ScreenHeader } from '@/components/screen-header';
import { SectionHeading } from '@/components/section-heading';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { parseAmount, parseIngredientLine } from '@/features/discover/ingredient-line';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import { useRecipePhotos } from '@/features/recipes/recipe-repository';
import { RecipeTile } from '@/features/recipes/recipe-tile';
import { AISLES, aisleOf } from '@/features/shopping/aisles';
import {
  addShoppingItem,
  deleteShoppingItem,
  putCheckedAway,
  setShoppingChecked,
  useShoppingList,
  type ShoppingRow,
} from '@/features/shopping/shopping-repository';
import { shareText, shoppingListText, type ShareResult } from '@/features/shopping/share-list';
import { useBottomSpace } from '@/hooks/use-bottom-space';
import { useTheme } from '@/hooks/use-theme';
import { formatQuantity } from '@/lib/number';
import { useT } from '@/i18n';
import { unitLabel } from '@/i18n/units';

export default function ShoppingScreen() {
  const theme = useTheme();
  const t = useT();
  const bottomSpace = useBottomSpace();
  const { data: items } = useShoppingList();
  const { data: photos } = useRecipePhotos();
  const [draft, setDraft] = useState('');
  const [putAway, setPutAway] = useState<number | null>(null);
  // Guards against a double tap / double Enter: the list tops up the same item, so a
  // repeated submit would double the amount, and a repeated "put away" would store items twice.
  const [busy, setBusy] = useState(false);
  // "500g" alone: an amount but nothing to buy.
  const [needsName, setNeedsName] = useState(false);
  const [shared, setShared] = useState<ShareResult | null>(null);

  const toBuy = items.filter((i) => !i.checked);
  const inBasket = items.filter((i) => i.checked);
  // Grouped by store section, in the order of a walk through the store.
  const groups = AISLES.map((aisle) => ({
    aisle,
    items: toBuy.filter((i) => aisleOf(i.name, ingredientLabel(i.name)) === aisle),
  })).filter((g) => g.items.length > 0);
  // The dishes this shopping is for.
  const dishes = new Map<number, string>();
  for (const i of toBuy) if (i.recipeId != null && i.recipeTitle) dishes.set(i.recipeId, i.recipeTitle);
  // A lone "Khác" heading says nothing.
  const showAisles = groups.length > 1 || groups[0]?.aisle !== 'other';

  const submit = async () => {
    const line = draft.trim();
    if (!line || busy) return;
    const amount = parseAmount(line);
    if (amount.quantity != null && !amount.rest) {
      setNeedsName(true);
      return;
    }
    setBusy(true);
    try {
      // "500 g thịt bò", "thịt bò 500g" and "hành lá" all work.
      const parsed = parseIngredientLine(line);
      await addShoppingItem({ name: parsed.name, quantity: parsed.quantity, unit: parsed.unit });
      setDraft('');
      setPutAway(null);
    } finally {
      setBusy(false);
    }
  };

  const putAwayAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      setPutAway(await putCheckedAway());
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const result = await shareText(shoppingListText(items));
    setShared(result === 'shared' ? null : result);
  };

  const subtitle =
    items.length === 0
      ? t.shopping.emptySubtitle
      : toBuy.length === 0
        ? t.shopping.allBought
        : t.shopping.toBuy(toBuy.length);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScreenHeader
            title={t.shopping.title}
            subtitle={subtitle}
            actions={
              <>
                {toBuy.length > 0 && <RoundButton icon="share" label={t.share.button} onPress={share} />}
                <RoundButton icon="barcode" label={t.scan.button} onPress={() => router.push('/shopping/scan')} />
              </>
            }
          />

          <AddRow
            value={draft}
            onChangeText={(text) => {
              setDraft(text);
              setNeedsName(false);
            }}
            onSubmit={submit}
            placeholder={t.shopping.placeholder}
          />
          {needsName && (
            <ThemedText type="small" themeColor="danger" style={styles.hint}>
              {t.shopping.needsName}
            </ThemedText>
          )}

          <ScrollView
            style={styles.list}
            contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {shared != null && (
              <View
                style={[
                  styles.notice,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderLeftColor: shared === 'copied' ? theme.success : theme.danger,
                  },
                ]}>
                <ThemedText
                  type="small"
                  style={{ color: shared === 'copied' ? theme.success : theme.danger }}>
                  {shared === 'copied' ? t.share.copied : t.share.failed}
                </ThemedText>
              </View>
            )}

            {putAway != null && putAway > 0 && (
              <View style={[styles.notice, { backgroundColor: theme.backgroundElement, borderLeftColor: theme.success }]}>
                <ThemedText type="small" style={{ color: theme.success }}>
                  {t.shopping.putAwayNotice(putAway)}
                </ThemedText>
              </View>
            )}

            {items.length === 0 ? (
              <ThemedText themeColor="textSecondary" style={styles.empty}>
                {t.shopping.empty}
              </ThemedText>
            ) : null}

            {dishes.size > 0 && (
              <View style={styles.dishes}>
                <SectionHeading title={t.shopping.recipesInList} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dishRow}>
                  {[...dishes].map(([id, title]) => (
                    <RecipeTile
                      key={id}
                      title={title}
                      imageUri={photos[id]}
                      width={84}
                      onPress={() =>
                        router.push({ pathname: '/recipes/[id]', params: { id: String(id) } }, { withAnchor: true })
                      }
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {groups.map((group) => (
              <View key={group.aisle} style={styles.section}>
                {showAisles && (
                  <SectionHeading title={t.shopping.aisles[group.aisle]} />
                )}
                <View>
                  {group.items.map((item, index) => (
                    <View key={item.id}>
                      {index > 0 && <Divider />}
                      <ShoppingItemRow item={item} />
                    </View>
                  ))}
                </View>
              </View>
            ))}

            {inBasket.length > 0 && (
              <View style={styles.section}>
                <SectionHeading title={t.shopping.inBasket(inBasket.length)} />
                <View>
                  {inBasket.map((item, index) => (
                    <View key={item.id}>
                      {index > 0 && <Divider />}
                      <ShoppingItemRow item={item} />
                    </View>
                  ))}
                </View>
                <Pressable
                  onPress={putAwayAll}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: theme.accent },
                    pressed && styles.dimmed,
                  ]}>
                  <ThemedText type="smallBold" themeColor="onAccent">
                    {t.shopping.putAway(inBasket.length)}
                  </ThemedText>
                </Pressable>
              </View>
            )}
          </ScrollView>

        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

function ShoppingItemRow({ item }: { item: ShoppingRow }) {
  const theme = useTheme();
  const t = useT();
  const amount = formatQuantity(item.quantity, item.unit) || (item.unit && unitLabel(item.unit));

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        accessibilityLabel={item.name}
        hitSlop={8}
        onPress={() => setShoppingChecked(item.id, !item.checked)}
        style={[
          styles.checkbox,
          { borderColor: item.checked ? theme.success : theme.textSecondary },
          item.checked && { backgroundColor: theme.success },
        ]}>
        {item.checked && (
          <ThemedText style={[styles.checkmark, { color: theme.background }]}>✓</ThemedText>
        )}
      </Pressable>

      <Pressable
        onPress={() => setShoppingChecked(item.id, !item.checked)}
        accessibilityRole="button"
        style={styles.body}>
        <ThemedText
          themeColor={item.checked ? 'textSecondary' : 'text'}
          style={item.checked && styles.doneText}>
          {ingredientLabel(item.name)}
        </ThemedText>
        {item.recipeTitle ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {t.shopping.forRecipe(item.recipeTitle)}
          </ThemedText>
        ) : null}
      </Pressable>

      {amount ? (
        <ThemedText type="smallBold" themeColor={item.checked ? 'textSecondary' : 'text'}>
          {amount}
        </ThemedText>
      ) : null}

      <Pressable
        hitSlop={8}
        onPress={() => deleteShoppingItem(item.id)}
        accessibilityRole="button"
        accessibilityLabel={t.shopping.remove(ingredientLabel(item.name))}
        style={({ pressed }) => [styles.action, pressed && styles.dimmed]}>
        <Icon name="close" size={16} color={theme.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: {
    paddingTop: Spacing.two,
  },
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
  },
  flex: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingTop: Spacing.three,
    gap: Spacing.four,
  },
  dishes: {
    gap: Spacing.two,
  },
  dishRow: {
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.half,
  },
  notice: {
    borderRadius: Radius.input,
    borderLeftWidth: 4,
    padding: Spacing.three,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    lineHeight: 16,
  },
  body: {
    flex: 1,
    paddingVertical: Spacing.three,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
  action: {
    paddingHorizontal: Spacing.one,
  },
  primaryButton: {
    marginTop: Spacing.two,
    borderRadius: Radius.pill,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
});
