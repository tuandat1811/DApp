import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { RemoteImage } from '@/components/remote-image';
import { Field, TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar, TopBarButton } from '@/components/top-bar';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import { PhotoImport } from '@/features/recipes/photo-import';
import type { ParsedIngredient } from '@/features/discover/ingredient-line';
import { ingredientsFromText, type RecipeDraft } from '@/features/recipes/recipe-from-text';
import { pickRecipePhoto } from '@/features/recipes/recipe-photo';
import { deleteRecipe, loadRecipe, saveRecipe } from '@/features/recipes/recipe-repository';
import { RECIPES_HOME } from '@/features/recipes/routes';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatDecimal, parseDecimal } from '@/lib/number';

type IngredientDraft = {
  key: number;
  name: string;
  quantity: string;
  unit: string;
  note: string;
  /** Not counted as missing when it is not in the fridge. */
  optional: boolean;
};
type StepDraft = { key: number; text: string };

let nextKey = 1;
const newIngredient = (): IngredientDraft => ({
  key: nextKey++,
  name: '',
  quantity: '',
  unit: '',
  note: '',
  optional: false,
});
const newStep = (): StepDraft => ({ key: nextKey++, text: '' });

/** Whole minutes / people: digits only. */
const parseCount = (text: string) => {
  const n = parseDecimal(text);
  return n == null ? null : Number.isInteger(n) ? n : NaN;
};

export default function RecipeEditorScreen() {
  const theme = useTheme();
  const t = useT();
  const e = t.recipes.editor;
  const params = useLocalSearchParams<{ id?: string }>();
  const recipeId = params.id ? Number(params.id) : null;

  const [loaded, setLoaded] = useState(recipeId == null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [servings, setServings] = useState('');
  const [prepMinutes, setPrepMinutes] = useState('');
  const [cookMinutes, setCookMinutes] = useState('');
  const [items, setItems] = useState<IngredientDraft[]>(() => [newIngredient()]);
  const [steps, setSteps] = useState<StepDraft[]>(() => [newStep()]);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // Editing: fill the form once from the saved recipe.
  useEffect(() => {
    if (recipeId == null) return;
    loadRecipe(recipeId).then((r) => {
      // Deleted meanwhile: nothing to edit.
      if (!r) {
        if (router.canGoBack()) router.back();
        else router.replace(RECIPES_HOME);
        return;
      }
      setTitle(r.title);
      setDescription(r.description ?? '');
      setImageUri(r.imageUri);
      setServings(r.servings != null ? String(r.servings) : '');
      setPrepMinutes(r.prepMinutes != null ? String(r.prepMinutes) : '');
      setCookMinutes(r.cookMinutes != null ? String(r.cookMinutes) : '');
      setItems(
        r.ingredients.length > 0
          ? r.ingredients.map((i) => ({
              key: nextKey++,
              name: ingredientLabel(i.name),
              quantity: i.quantity != null ? formatDecimal(i.quantity) : '',
              unit: i.unit ?? '',
              note: i.note ?? '',
              optional: i.optional,
            }))
          : [newIngredient()],
      );
      setSteps(r.steps.length > 0 ? r.steps.map((s) => ({ key: nextKey++, text: s.text })) : [newStep()]);
      setLoaded(true);
    });
  }, [recipeId]);

  // ---- validation ----
  const servingsValue = parseCount(servings);
  const prepValue = parseCount(prepMinutes);
  const cookValue = parseCount(cookMinutes);
  const filledItems = items.filter((i) => i.name.trim());
  const badQuantityKeys = new Set(
    items.filter((i) => Number.isNaN(parseDecimal(i.quantity))).map((i) => i.key),
  );
  const valid =
    title.trim().length > 0 &&
    !Number.isNaN(servingsValue) &&
    !Number.isNaN(prepValue) &&
    !Number.isNaN(cookValue) &&
    badQuantityKeys.size === 0;

  const close = () => (router.canGoBack() ? router.back() : router.replace(RECIPES_HOME));

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      const id = await saveRecipe(recipeId, {
        title,
        description,
        servings: servingsValue,
        prepMinutes: prepValue,
        cookMinutes: cookValue,
        ingredients: filledItems.map((i) => ({
          name: i.name,
          quantity: parseDecimal(i.quantity),
          unit: i.unit,
          note: i.note,
          optional: i.optional,
        })),
        steps: steps.map((s) => s.text).filter((t) => t.trim()),
        imageUri,
      });
      if (recipeId == null) {
        router.replace({ pathname: '/recipes/[id]', params: { id: String(id) } });
      } else {
        close();
      }
    } finally {
      setSaving(false);
    }
  };

  const choosePhoto = async () => {
    setPhotoError(false);
    try {
      const photo = await pickRecipePhoto();
      if (photo) setImageUri(photo);
    } catch {
      setPhotoError(true);
    }
  };

  const remove = async () => {
    if (recipeId == null) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await deleteRecipe(recipeId);
    router.dismissTo(RECIPES_HOME);
  };

  /** Adds read ingredients after the filled rows; empty rows are dropped. */
  const addIngredients = (read: ParsedIngredient[]) => {
    if (read.length === 0) return;
    const rows = read.map((i) => ({
      ...newIngredient(),
      name: i.name,
      quantity: i.quantity != null ? formatDecimal(i.quantity) : '',
      unit: i.unit ?? '',
      note: i.note ?? '',
    }));
    setItems((list) => [...list.filter((i) => i.name.trim()), ...rows]);
  };

  /** The pasted list split into rows; the box closes once something was read. */
  const splitPasted = () => {
    const read = ingredientsFromText(pasteText);
    if (read.length === 0) return;
    addIngredients(read);
    setPasteText('');
    setPasteOpen(false);
  };

  /** A recipe read from a photo: fills what is still empty, and adds to the lists. */
  const fillFromPhoto = (draft: RecipeDraft) => {
    if (!title.trim() && draft.title) setTitle(draft.title);
    if (!servings.trim() && draft.servings != null) setServings(String(draft.servings));
    if (!description.trim() && draft.extra) setDescription(draft.extra);
    addIngredients(draft.ingredients);
    if (draft.steps.length > 0) {
      const read = draft.steps.map((text) => ({ ...newStep(), text }));
      setSteps((list) => [...list.filter((s) => s.text.trim()), ...read]);
    }
  };

  // ---- list helpers ----
  const updateItem = (key: number, patch: Partial<IngredientDraft>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const removeItem = (key: number) =>
    setItems((list) => (list.length > 1 ? list.filter((i) => i.key !== key) : [newIngredient()]));
  const updateStep = (key: number, text: string) =>
    setSteps((list) => list.map((s) => (s.key === key ? { ...s, text } : s)));
  const removeStep = (key: number) =>
    setSteps((list) => (list.length > 1 ? list.filter((s) => s.key !== key) : [newStep()]));
  const moveStepUp = (index: number) =>
    setSteps((list) => {
      if (index === 0) return list;
      const copy = [...list];
      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
      return copy;
    });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <TopBar
          leftLabel={t.common.cancel}
          onLeft={close}
          title={recipeId == null ? e.newTitle : e.editTitle}
          right={<TopBarButton label={t.common.save} onPress={save} disabled={!valid || saving || !loaded} />}
        />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {loaded && (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.content}>
              {recipeId == null && <PhotoImport onRead={fillFromPhoto} />}

              <Field label={e.photo}>
                {imageUri ? (
                  <View style={styles.photoBox}>
                    <RemoteImage
                      source={imageUri}
                      style={[styles.photo, { backgroundColor: theme.backgroundSelected }]}
                      contentFit="cover"
                      accessibilityLabel={e.photo}
                    />
                    <View style={styles.row}>
                      <Chip label={e.changePhoto} onPress={choosePhoto} />
                      <Chip label={e.removePhoto} onPress={() => setImageUri(null)} />
                    </View>
                  </View>
                ) : (
                  <AddButton label={e.addPhoto} onPress={choosePhoto} />
                )}
                {photoError && (
                  <ThemedText type="small" themeColor="danger">
                    {e.photoFailed}
                  </ThemedText>
                )}
              </Field>

              <Field label={e.name}>
                <TextField value={title} onChangeText={setTitle} placeholder={e.namePlaceholder} autoFocus={recipeId == null} />
              </Field>

              <Field label={e.description}>
                <TextField
                  value={description}
                  onChangeText={setDescription}
                  placeholder={t.common.optional}
                  multiline
                />
              </Field>

              <View style={styles.numbers}>
                <View style={styles.flex}>
                  <Field label={e.servings}>
                    <TextField value={servings} onChangeText={setServings} placeholder="2" keyboardType="number-pad" invalid={Number.isNaN(servingsValue)} />
                  </Field>
                </View>
                <View style={styles.flex}>
                  <Field label={e.prepMinutes}>
                    <TextField value={prepMinutes} onChangeText={setPrepMinutes} placeholder="15" keyboardType="number-pad" invalid={Number.isNaN(prepValue)} />
                  </Field>
                </View>
                <View style={styles.flex}>
                  <Field label={e.cookMinutes}>
                    <TextField value={cookMinutes} onChangeText={setCookMinutes} placeholder="30" keyboardType="number-pad" invalid={Number.isNaN(cookValue)} />
                  </Field>
                </View>
              </View>

              <Field label={e.ingredients}>
                {items.map((item) => (
                  <View key={item.key} style={[styles.group, { borderColor: theme.border }]}>
                    <View style={styles.row}>
                      <TextField
                        value={item.name}
                        onChangeText={(name) => updateItem(item.key, { name })}
                        placeholder={e.ingredientName}
                        style={styles.flex}
                      />
                      <RemoveButton onPress={() => removeItem(item.key)} label={e.removeIngredient} />
                    </View>
                    <View style={styles.row}>
                      <TextField
                        value={item.quantity}
                        onChangeText={(quantity) => updateItem(item.key, { quantity })}
                        placeholder={e.quantity}
                        keyboardType="decimal-pad"
                        invalid={badQuantityKeys.has(item.key)}
                        style={styles.quantity}
                      />
                      <TextField
                        value={item.unit}
                        onChangeText={(unit) => updateItem(item.key, { unit })}
                        placeholder={e.unit}
                        style={styles.unit}
                      />
                      <TextField
                        value={item.note}
                        onChangeText={(note) => updateItem(item.key, { note })}
                        placeholder={e.note}
                        style={styles.flex}
                      />
                    </View>
                    <View style={styles.row}>
                      <Chip
                        label={t.common.optional}
                        selected={item.optional}
                        onPress={() => updateItem(item.key, { optional: !item.optional })}
                      />
                    </View>
                  </View>
                ))}
                <AddButton label={e.addIngredient} onPress={() => setItems((l) => [...l, newIngredient()])} />
                {pasteOpen ? (
                  <View style={styles.photoBox}>
                    <TextField
                      value={pasteText}
                      onChangeText={setPasteText}
                      placeholder={e.pastePlaceholder}
                      multiline
                      autoFocus
                      style={styles.pasteBox}
                    />
                    <View style={styles.row}>
                      <Chip
                        label={e.splitIngredients(ingredientsFromText(pasteText).length)}
                        selected
                        onPress={splitPasted}
                      />
                      <Chip
                        label={t.common.cancel}
                        onPress={() => {
                          setPasteOpen(false);
                          setPasteText('');
                        }}
                      />
                    </View>
                  </View>
                ) : (
                  <AddButton label={e.pasteIngredients} onPress={() => setPasteOpen(true)} />
                )}
              </Field>

              <Field label={e.steps}>
                {steps.map((step, index) => (
                  <View key={step.key} style={styles.stepRow}>
                    <ThemedText type="display" style={[styles.stepNumber, { color: theme.textSecondary }]}>
                      {index + 1}
                    </ThemedText>
                    <TextField
                      value={step.text}
                      onChangeText={(text) => updateStep(step.key, text)}
                      placeholder={index === 0 ? e.firstStepPlaceholder : e.nextStepPlaceholder}
                      multiline
                      style={styles.flex}
                    />
                    <View style={styles.stepActions}>
                      {index > 0 && (
                        <Pressable onPress={() => moveStepUp(index)} hitSlop={6} accessibilityLabel={e.moveStepUp}>
                          <ThemedText type="smallBold" themeColor="textSecondary">↑</ThemedText>
                        </Pressable>
                      )}
                      <RemoveButton onPress={() => removeStep(step.key)} label={e.removeStep} />
                    </View>
                  </View>
                ))}
                <AddButton label={e.addStep} onPress={() => setSteps((l) => [...l, newStep()])} />
              </Field>

              {recipeId != null && (
                <Pressable
                  onPress={remove}
                  onBlur={() => setConfirmDelete(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.deleteButton,
                    { borderColor: theme.danger },
                    confirmDelete && { backgroundColor: theme.danger },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold" style={{ color: confirmDelete ? theme.onAccent : theme.danger }}>
                    {confirmDelete ? e.confirmDelete : e.deleteRecipe}
                  </ThemedText>
                </Pressable>
              )}
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={label} accessibilityRole="button" style={styles.remove}>
      <ThemedText themeColor="textSecondary">✕</ThemedText>
    </Pressable>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.addButton, { borderColor: theme.textSecondary }, pressed && styles.pressed]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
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
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  photoBox: {
    gap: Spacing.two,
  },
  photo: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.card,
  },
  numbers: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  group: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pasteBox: {
    minHeight: 140,
  },
  quantity: {
    width: 96,
  },
  unit: {
    width: 84,
  },
  remove: {
    paddingHorizontal: Spacing.one,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  stepNumber: {
    fontSize: 30,
    lineHeight: 40,
    minWidth: 22,
  },
  stepActions: {
    paddingTop: Spacing.three,
    gap: Spacing.three,
    alignItems: 'center',
  },
  addButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  deleteButton: {
    borderWidth: 1,
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
