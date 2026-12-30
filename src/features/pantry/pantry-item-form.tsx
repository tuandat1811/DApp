import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Chip } from '@/components/chip';
import { Field, TextField as Input } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { STORAGE_LOCATIONS, type Ingredient, type StorageLocation } from '@/db/schema';
import { ingredientLabel, searchIngredients } from '@/features/ingredients/ingredient-repository';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatDecimal } from '@/lib/number';
import { addDays, longDate, type DateKey } from '@/lib/date';

import { expiryLabel, expiryStatus } from './expiry';
import {
  addPantryItem,
  deletePantryItem,
  updatePantryItem,
  type PantryRow,
} from './pantry-repository';


type Props = {
  /** The item to edit, or null to add a new one. */
  item: PantryRow | null;
  defaultLocation: StorageLocation;
  today: DateKey;
  onClose: () => void;
};

export function PantryItemForm({ item, defaultLocation, today, onClose }: Props) {
  const theme = useTheme();
  const t = useT();
  const f = t.fridge.form;
  const [name, setName] = useState(item ? ingredientLabel(item.name) : '');
  const [quantity, setQuantity] = useState(item?.quantity != null ? formatDecimal(item.quantity) : '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [location, setLocation] = useState<StorageLocation>(item?.location ?? defaultLocation);
  const [expiresAt, setExpiresAt] = useState<DateKey | null>(item?.expiresAt ?? null);
  const [note, setNote] = useState(item?.note ?? '');
  const [suggestions, setSuggestions] = useState<Ingredient[]>([]);
  const [nameFocused, setNameFocused] = useState(!item);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    searchIngredients(name).then((rows) => {
      if (!cancelled) setSuggestions(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [name]);

  const expiryPresets: { label: string; days: number | null }[] = [
    { label: f.expiryUnknown, days: null },
    { label: f.expiryDays, days: 3 },
    { label: f.expiryWeek, days: 7 },
    { label: f.expiryTwoWeeks, days: 14 },
    { label: f.expiryMonth, days: 30 },
  ];

  const visibleSuggestions = nameFocused
    ? suggestions.filter((s) => s.name !== name.trim().toLowerCase())
    : [];

  const pickSuggestion = (ingredient: Ingredient) => {
    setName(ingredientLabel(ingredient.name));
    if (!unit && ingredient.defaultUnit) setUnit(ingredient.defaultUnit);
    setNameFocused(false);
  };

  const parsedQuantity = quantity.trim() ? Number(quantity.replace(',', '.')) : null;
  const quantityInvalid = parsedQuantity != null && (!Number.isFinite(parsedQuantity) || parsedQuantity < 0);
  const canSave = name.trim().length > 0 && !quantityInvalid && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    const input = { name, quantity: parsedQuantity, unit, location, expiresAt, note };
    try {
      if (item) await updatePantryItem(item.id, input);
      else await addPantryItem(input);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!item) return;
    await deletePantryItem(item.id);
    onClose();
  };

  const status = expiryStatus(expiresAt, today);
  const statusColor =
    status === 'expired' ? theme.danger : status === 'soon' ? theme.warning : theme.textSecondary;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.common.close} />
        <ThemedView outlined style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} hitSlop={8}>
              <ThemedText themeColor="textSecondary">{t.common.cancel}</ThemedText>
            </Pressable>
            <ThemedText type="smallBold">{item ? f.editTitle : f.addTitle}</ThemedText>
            <Pressable onPress={save} disabled={!canSave} hitSlop={8}>
              <ThemedText type="smallBold" style={{ color: canSave ? theme.accent : theme.textSecondary }}>
                {t.common.save}
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Field label={f.name}>
              <Input
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  setNameFocused(true);
                }}
                onFocus={() => setNameFocused(true)}
                placeholder={f.namePlaceholder}
                autoFocus={!item}
              />
              {visibleSuggestions.length > 0 && (
                <View style={styles.row}>
                  {visibleSuggestions.map((s) => (
                    <Chip key={s.id} label={ingredientLabel(s.name)} onPress={() => pickSuggestion(s)} />
                  ))}
                </View>
              )}
            </Field>

            <Field label={f.quantity}>
              <View style={styles.quantityRow}>
                <Input
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="10"
                  keyboardType="decimal-pad"
                  style={styles.quantityInput}
                />
                <Input value={unit} onChangeText={setUnit} placeholder={f.unit} style={styles.flex} />
              </View>
              {quantityInvalid && (
                <ThemedText type="small" style={{ color: theme.danger }}>
                  {f.invalidQuantity}
                </ThemedText>
              )}
              <View style={styles.row}>
                {f.units.map((u) => (
                  <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(unit === u ? '' : u)} />
                ))}
              </View>
            </Field>

            <Field label={f.location}>
              <View style={styles.row}>
                {STORAGE_LOCATIONS.map((loc) => (
                  <Chip
                    key={loc}
                    label={t.fridge.locations[loc]}
                    selected={location === loc}
                    onPress={() => setLocation(loc)}
                  />
                ))}
              </View>
            </Field>

            <Field label={f.expiry}>
              <View style={styles.row}>
                {expiryPresets.map((p) => {
                  const value = p.days == null ? null : addDays(today, p.days);
                  return (
                    <Chip
                      key={p.label}
                      label={p.label}
                      selected={expiresAt === value}
                      onPress={() => setExpiresAt(value)}
                    />
                  );
                })}
              </View>
              {expiresAt && (
                <View style={styles.dateRow}>
                  <StepButton label="‹" onPress={() => setExpiresAt(addDays(expiresAt, -1))} />
                  <View style={styles.dateText}>
                    <ThemedText type="smallBold">{longDate(expiresAt)}</ThemedText>
                    <ThemedText type="small" style={{ color: statusColor }}>
                      {expiryLabel(expiresAt, today)}
                    </ThemedText>
                  </View>
                  <StepButton label="›" onPress={() => setExpiresAt(addDays(expiresAt, 1))} />
                </View>
              )}
            </Field>

            <Field label={f.note}>
              <Input value={note} onChangeText={setNote} placeholder={t.common.optional} />
            </Field>

            {item && (
              <Pressable
                onPress={remove}
                style={({ pressed }) => [styles.deleteButton, { borderColor: theme.danger }, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={{ color: theme.danger }}>
                  {f.usedUp}
                </ThemedText>
              </Pressable>
            )}
          </ScrollView>
        </ThemedView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StepButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.stepButton}>
        <ThemedText type="smallBold">{label}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '90%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    paddingBottom: Spacing.four,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.three,
  },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  quantityRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  quantityInput: {
    width: 100,
  },
  flex: {
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  dateText: {
    flex: 1,
    alignItems: 'center',
  },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
