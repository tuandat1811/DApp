import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Divider } from '@/components/divider';
import { HeaderButton, SceneHeader } from '@/components/scene-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { parseAmount, parseIngredientLine } from '@/features/discover/ingredient-line';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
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
import { useTheme } from '@/hooks/use-theme';
import { formatQuantity } from '@/lib/number';
import { useT } from '@/i18n';
import { unitLabel } from '@/i18n/units';

export default function ShoppingScreen() {
  const theme = useTheme();
  const t = useT();
  const { data: items } = useShoppingList();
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
          <SceneHeader
            title={t.shopping.title}
            subtitle={subtitle}
            actions={
              <>
                {toBuy.length > 0 && <HeaderButton label={t.share.button} onPress={share} />}
                <HeaderButton
                  label={t.scan.button}
                  filled
                  onPress={() => router.push('/shopping/scan')}
                />
              </>
            }
          />

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled">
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

            {groups.map((group) => (
              <View key={group.aisle} style={styles.section}>
                {showAisles && (
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {t.shopping.aisles[group.aisle]}
                  </ThemedText>
                )}
                <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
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
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t.shopping.inBasket(inBasket.length)}
                </ThemedText>
                <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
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

          {needsName && (
            <ThemedText type="small" style={[styles.hint, { color: theme.danger }]}>
              {t.shopping.needsName}
            </ThemedText>
          )}
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={(text) => {
                setDraft(text);
                setNeedsName(false);
              }}
              onSubmitEditing={submit}
              submitBehavior="submit"
              placeholder={t.shopping.placeholder}
              placeholderTextColor={theme.textSecondary}
              returnKeyType="done"
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            />
            <Pressable
              onPress={submit}
              disabled={!draft.trim()}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.addButton,
                { backgroundColor: theme.accent },
                (!draft.trim() || pressed) && styles.dimmed,
              ]}>
              <ThemedText type="smallBold" themeColor="onAccent">
                {t.common.add}
              </ThemedText>
            </Pressable>
          </View>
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
        <ThemedText type="smallBold" themeColor="textSecondary">
          {amount}
        </ThemedText>
      ) : null}

      <Pressable
        hitSlop={8}
        onPress={() => deleteShoppingItem(item.id)}
        accessibilityRole="button"
        accessibilityLabel={t.shopping.remove(ingredientLabel(item.name))}
        style={({ pressed }) => [styles.action, pressed && styles.dimmed]}>
        <ThemedText type="small" themeColor="textSecondary">
          ✕
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: {
    paddingHorizontal: Spacing.three,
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
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset,
  },
  flex: {
    flex: 1,
  },
  list: {
    flex: 1,
    marginTop: Spacing.three,
  },
  listContent: {
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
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
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  composer: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  input: {
    flex: 1,
    // Web: a text field will not shrink below its default width otherwise.
    minWidth: 0,
    fontFamily: Fonts.body,
    fontSize: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.input,
    borderWidth: 1,
  },
  addButton: {
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.input,
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
});
