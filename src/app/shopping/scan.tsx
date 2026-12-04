import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar } from '@/components/top-bar';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import {
  addScannedBought,
  cleanCode,
  findProduct,
  markScannedBought,
  matchShoppingItem,
  undoScan,
  type ScannedProduct,
} from '@/features/shopping/barcode';
import { BarcodeCamera } from '@/features/shopping/barcode-camera';
import { useShoppingList, type ShoppingRow } from '@/features/shopping/shopping-repository';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { foldText } from '@/lib/text';
import { SHOPPING_HOME } from '@/features/shopping/routes';

type Scan =
  | { kind: 'idle' }
  | { kind: 'looking'; code: string }
  /** Ticked off (or added to the basket); `added` when the scan created the row. */
  | { kind: 'bought'; product: ScannedProduct; itemId: number; label: string; added: boolean }
  /** Not on the list as far as the app can tell: the person says what it is. */
  | { kind: 'unmatched'; product: ScannedProduct };

type Done = { itemId: number; label: string; added: boolean };

/** The same code seen again this soon is the camera still looking at it, not a second item. */
const REPEAT_MS = 3000;

/**
 * Scan what was bought: each barcode ticks its item on the shopping list. A code seen before
 * is known at once; a new one is looked up on Open Food Facts and matched by name, and when that
 * fails the person picks the item, which teaches the app the code for next time.
 */
export default function ScanScreen() {
  const theme = useTheme();
  const t = useT();
  const { data: items } = useShoppingList();
  const [scan, setScan] = useState<Scan>({ kind: 'idle' });
  const [done, setDone] = useState<Done[]>([]);
  const [typed, setTyped] = useState('');
  const [badCode, setBadCode] = useState(false);
  const [name, setName] = useState('');
  const busy = useRef(false);
  const last = useRef({ code: '', at: 0 });
  // The list as it is now: a scan runs across renders, and an old copy would miss a fresh tick.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const close = () => (router.canGoBack() ? router.back() : router.replace(SHOPPING_HOME));

  const bought = (product: ScannedProduct, item: Done) => {
    setScan({ kind: 'bought', product, ...item });
    setDone((list) => [item, ...list.filter((d) => d.itemId !== item.itemId)]);
  };

  const run = async (code: string, fromCamera: boolean) => {
    const now = Date.now();
    if (busy.current) return;
    if (fromCamera && last.current.code === code && now - last.current.at < REPEAT_MS) return;
    busy.current = true;
    last.current = { code, at: now };
    setScan({ kind: 'looking', code });
    try {
      const product = await findProduct(code);
      const match = matchShoppingItem(product, itemsRef.current);
      if (match) {
        await markScannedBought(product, match);
        bought(product, { itemId: match.id, label: ingredientLabel(match.name), added: false });
      } else {
        setName(
          product.ingredientName ? ingredientLabel(product.ingredientName) : (product.name ?? ''),
        );
        setScan({ kind: 'unmatched', product });
      }
    } finally {
      busy.current = false;
    }
  };

  const submitTyped = () => {
    const code = cleanCode(typed);
    if (!code) {
      setBadCode(true);
      return;
    }
    setTyped('');
    run(code, false);
  };

  const pick = async (product: ScannedProduct, item: ShoppingRow) => {
    await markScannedBought(product, item);
    bought(product, { itemId: item.id, label: ingredientLabel(item.name), added: false });
  };

  const add = async (product: ScannedProduct) => {
    if (!name.trim() || busy.current) return;
    busy.current = true;
    try {
      const itemId = await addScannedBought(product, name);
      bought(product, { itemId, label: name.trim(), added: true });
    } finally {
      busy.current = false;
    }
  };

  const undo = async (current: Extract<Scan, { kind: 'bought' }>, thenPick: boolean) => {
    await undoScan(current.itemId, current.added);
    setDone((list) => list.filter((d) => d.itemId !== current.itemId));
    if (thenPick) {
      setName(current.product.name ?? '');
      setScan({ kind: 'unmatched', product: current.product });
    } else {
      setScan({ kind: 'idle' });
    }
  };

  const open = items.filter((i) => !i.checked);
  // Waiting on the person (or the lookup): the camera holds off meanwhile.
  const paused = scan.kind === 'looking' || scan.kind === 'unmatched';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <TopBar leftLabel={t.common.close} onLeft={close} title={t.scan.title} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BarcodeCamera paused={paused} onCode={(code) => run(code, true)} />

          <View style={styles.row}>
            <TextInput
              value={typed}
              onChangeText={(text) => {
                setTyped(text);
                setBadCode(false);
              }}
              onSubmitEditing={submitTyped}
              keyboardType="number-pad"
              returnKeyType="search"
              placeholder={t.scan.codePlaceholder}
              placeholderTextColor={theme.textSecondary}
              style={[
                styles.input,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}
            />
            <SmallButton
              label={t.scan.find}
              onPress={submitTyped}
              disabled={!typed.trim()}
              filled
            />
          </View>
          {badCode && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {t.scan.badCode}
            </ThemedText>
          )}

          {scan.kind === 'idle' && (
            <ThemedText type="small" themeColor="textSecondary">
              {t.scan.hint}
            </ThemedText>
          )}

          {scan.kind === 'looking' && (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText themeColor="textSecondary">{t.scan.looking(scan.code)}</ThemedText>
            </View>
          )}

          {scan.kind === 'bought' && (
            <View
              style={[
                styles.card,
                { backgroundColor: theme.backgroundElement, borderLeftColor: theme.success },
                styles.accentCard,
              ]}
            >
              <ThemedText type="smallBold" style={{ color: theme.success }}>
                {scan.added ? t.scan.added(scan.label) : t.scan.bought(scan.label)}
              </ThemedText>
              {scan.product.name && foldText(scan.product.name) !== foldText(scan.label) ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {scan.product.name}
                </ThemedText>
              ) : null}
              <View style={styles.wrap}>
                <SmallButton label={t.scan.undo} onPress={() => undo(scan, false)} />
                {!scan.added && (
                  <SmallButton label={t.scan.notThis} onPress={() => undo(scan, true)} />
                )}
              </View>
            </View>
          )}

          {scan.kind === 'unmatched' && (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">
                {scan.product.name ?? t.scan.unknown(scan.product.code)}
              </ThemedText>
              {open.length > 0 && (
                <>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t.scan.whichItem}
                  </ThemedText>
                  <View style={styles.wrap}>
                    {open.map((item) => (
                      <SmallButton
                        key={item.id}
                        label={ingredientLabel(item.name)}
                        onPress={() => pick(scan.product, item)}
                      />
                    ))}
                  </View>
                </>
              )}
              <ThemedText type="small" themeColor="textSecondary">
                {open.length > 0 ? t.scan.orAdd : t.scan.addToBasketHint}
              </ThemedText>
              <View style={styles.row}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  onSubmitEditing={() => add(scan.product)}
                  placeholder={t.scan.namePlaceholder}
                  placeholderTextColor={theme.textSecondary}
                  style={[
                    styles.input,
                    {
                      color: theme.text,
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                />
                <SmallButton
                  label={t.scan.addToBasket}
                  onPress={() => add(scan.product)}
                  disabled={!name.trim()}
                  filled
                />
              </View>
              <View style={styles.wrap}>
                <SmallButton label={t.scan.skip} onPress={() => setScan({ kind: 'idle' })} />
              </View>
            </View>
          )}

          {done.length > 0 && (
            <View style={styles.section}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {t.scan.scanned(done.length)}
              </ThemedText>
              {done.map((d) => (
                <ThemedText key={d.itemId} type="small">
                  {`✓ ${d.label}`}
                </ThemedText>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function SmallButton({
  label,
  onPress,
  disabled = false,
  filled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  filled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.smallButton,
        filled
          ? { backgroundColor: theme.accent, borderColor: theme.accent }
          : { borderColor: theme.border },
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      <ThemedText type="smallBold" themeColor={filled ? 'onAccent' : 'text'}>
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
  },
  content: {
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    // Web: a text field will not shrink below its default width otherwise.
    minWidth: 0,
    fontFamily: Fonts.body,
    fontSize: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.input,
    borderWidth: 1,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  accentCard: {
    borderLeftWidth: 4,
  },
  section: {
    gap: Spacing.one,
  },
  smallButton: {
    borderRadius: Radius.input,
    borderWidth: 1,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
});
