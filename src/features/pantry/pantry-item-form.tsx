import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { STORAGE_LOCATIONS, type Ingredient, type StorageLocation } from '@/db/schema';
import {
  displayName,
  searchIngredients,
} from '@/features/ingredients/ingredient-repository';
import { useTheme } from '@/hooks/use-theme';
import { addDays, longDate, type DateKey } from '@/lib/date';

import { expiryLabel, expiryStatus } from './expiry';
import {
  addPantryItem,
  deletePantryItem,
  LOCATION_LABELS,
  updatePantryItem,
  type PantryRow,
} from './pantry-repository';

const COMMON_UNITS = ['g', 'kg', 'ml', 'l', 'quả', 'cái', 'gói', 'hộp', 'bó', 'chai'];

const EXPIRY_PRESETS: { label: string; days: number | null }[] = [
  { label: 'Không rõ', days: null },
  { label: '3 ngày', days: 3 },
  { label: '1 tuần', days: 7 },
  { label: '2 tuần', days: 14 },
  { label: '1 tháng', days: 30 },
];

type Props = {
  /** The item to edit, or null to add a new one. */
  item: PantryRow | null;
  defaultLocation: StorageLocation;
  today: DateKey;
  onClose: () => void;
};

export function PantryItemForm({ item, defaultLocation, today, onClose }: Props) {
  const theme = useTheme();
  const [name, setName] = useState(item ? displayName(item.name) : '');
  const [quantity, setQuantity] = useState(
    item?.quantity != null ? String(item.quantity).replace('.', ',') : '',
  );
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

  const visibleSuggestions = nameFocused
    ? suggestions.filter((s) => s.name !== name.trim().toLowerCase())
    : [];

  const pickSuggestion = (ingredient: Ingredient) => {
    setName(displayName(ingredient.name));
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
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Đóng" />
        <ThemedView style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} hitSlop={8}>
              <ThemedText themeColor="textSecondary">Huỷ</ThemedText>
            </Pressable>
            <ThemedText type="smallBold">{item ? 'Sửa' : 'Thêm vào tủ'}</ThemedText>
            <Pressable onPress={save} disabled={!canSave} hitSlop={8}>
              <ThemedText type="smallBold" style={{ color: canSave ? theme.accent : theme.textSecondary }}>
                Lưu
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Field label="Tên">
              <Input
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  setNameFocused(true);
                }}
                onFocus={() => setNameFocused(true)}
                placeholder="Ví dụ: Trứng gà"
                autoFocus={!item}
              />
              {visibleSuggestions.length > 0 && (
                <View style={styles.row}>
                  {visibleSuggestions.map((s) => (
                    <Chip key={s.id} label={displayName(s.name)} onPress={() => pickSuggestion(s)} />
                  ))}
                </View>
              )}
            </Field>

            <Field label="Số lượng">
              <View style={styles.quantityRow}>
                <Input
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="10"
                  keyboardType="decimal-pad"
                  style={styles.quantityInput}
                />
                <Input value={unit} onChangeText={setUnit} placeholder="Đơn vị" style={styles.flex} />
              </View>
              {quantityInvalid && (
                <ThemedText type="small" style={{ color: theme.danger }}>
                  Số lượng không hợp lệ
                </ThemedText>
              )}
              <View style={styles.row}>
                {COMMON_UNITS.map((u) => (
                  <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(unit === u ? '' : u)} />
                ))}
              </View>
            </Field>

            <Field label="Để ở đâu">
              <View style={styles.row}>
                {STORAGE_LOCATIONS.map((loc) => (
                  <Chip
                    key={loc}
                    label={LOCATION_LABELS[loc]}
                    selected={location === loc}
                    onPress={() => setLocation(loc)}
                  />
                ))}
              </View>
            </Field>

            <Field label="Hạn sử dụng">
              <View style={styles.row}>
                {EXPIRY_PRESETS.map((p) => {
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

            <Field label="Ghi chú">
              <Input value={note} onChangeText={setNote} placeholder="Không bắt buộc" />
            </Field>

            {item && (
              <Pressable
                onPress={remove}
                style={({ pressed }) => [styles.deleteButton, { borderColor: theme.danger }, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={{ color: theme.danger }}>
                  Đã dùng hết · Xoá khỏi tủ
                </ThemedText>
              </Pressable>
            )}
          </ScrollView>
        </ThemedView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

function Input({ style, ...props }: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }, style]}
    />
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
  field: {
    gap: Spacing.two,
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
  input: {
    fontFamily: Fonts.body,
    fontSize: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radius.input,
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
