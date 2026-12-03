import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Divider } from '@/components/divider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { displayName } from '@/features/ingredients/ingredient-repository';
import { useTheme } from '@/hooks/use-theme';

import { applyDeductions, planDeductions, type CookedAction, type DeductionPlan } from './cooked';
import type { RecipeDetail } from './recipe-repository';

type Props = {
  recipe: RecipeDetail;
  onClose: () => void;
  /** Called after storage was updated, with how many ingredients changed. */
  onDone: (changed: number) => void;
};

/** "Đã nấu": review and apply what cooking took out of the fridge. */
export function CookedSheet({ recipe, onClose, onDone }: Props) {
  const theme = useTheme();
  const [plans, setPlans] = useState<DeductionPlan[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    planDeductions(recipe).then((p) => active && setPlans(p));
    return () => {
      active = false;
    };
    // Planned once when the sheet opens; later fridge changes should not reset the choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (ingredientId: number, action: CookedAction) =>
    setPlans((ps) => ps?.map((p) => (p.ingredientId === ingredientId ? { ...p, action } : p)) ?? null);

  const apply = async () => {
    if (!plans || saving) return;
    setSaving(true);
    try {
      onDone(await applyDeductions(plans));
    } finally {
      setSaving(false);
    }
  };

  const changes = plans?.filter((p) => p.action !== 'keep').length ?? 0;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Đóng" />
        <ThemedView style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <ThemedText themeColor="textSecondary">Huỷ</ThemedText>
            </Pressable>
            <ThemedText type="smallBold">Đã nấu xong</ThemedText>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {plans == null ? (
              <ActivityIndicator style={styles.loading} />
            ) : plans.length === 0 ? (
              <ThemedText themeColor="textSecondary">
                Món này không dùng đồ nào đang có trong tủ, nên không có gì cần trừ.
              </ThemedText>
            ) : (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  Trừ nguyên liệu đã dùng khỏi tủ lạnh. Kiểm tra lại từng món, đồ hết hạn sớm
                  được trừ trước.
                </ThemedText>
                <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  {plans.map((p, index) => (
                    <View key={p.ingredientId}>
                      {index > 0 && <Divider />}
                      <PlanRow plan={p} onChoose={(a) => choose(p.ingredientId, a)} />
                    </View>
                  ))}
                </View>
              </>
            )}

            <Pressable
              onPress={plans && plans.length > 0 ? apply : onClose}
              disabled={saving}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: theme.accent },
                (pressed || saving) && styles.pressed,
              ]}>
              <ThemedText type="smallBold" themeColor="onAccent">
                {plans && plans.length > 0
                  ? changes > 0
                    ? `Cập nhật ${changes} món trong tủ`
                    : 'Xong, không đổi gì trong tủ'
                  : 'Đóng'}
              </ThemedText>
            </Pressable>
          </ScrollView>
        </ThemedView>
      </View>
    </Modal>
  );
}

function PlanRow({ plan, onChoose }: { plan: DeductionPlan; onChoose: (a: CookedAction) => void }) {
  const theme = useTheme();
  const result =
    plan.action === 'all'
      ? 'Hết, bỏ khỏi tủ'
      : plan.action === 'subtract'
        ? `Còn lại ${plan.remaining}`
        : 'Giữ nguyên trong tủ';

  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <ThemedText style={styles.flex}>{displayName(plan.name)}</ThemedText>
        <ThemedText
          type="smallBold"
          style={{ color: plan.action === 'keep' ? theme.textSecondary : plan.action === 'all' ? theme.danger : theme.accent }}>
          {result}
        </ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {plan.need ? `Món cần ${plan.need} · ` : ''}Tủ có {plan.have}
      </ThemedText>
      <View style={styles.chips}>
        {plan.canSubtract && plan.remaining != null && (
          <Chip
            label={`Trừ ${plan.need}`}
            selected={plan.action === 'subtract'}
            onPress={() => onChoose('subtract')}
          />
        )}
        <Chip label="Dùng hết" selected={plan.action === 'all'} onPress={() => onChoose('all')} />
        <Chip label="Vẫn còn" selected={plan.action === 'keep'} onPress={() => onChoose('keep')} />
      </View>
    </View>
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
  headerSpacer: {
    width: 32,
  },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  loading: {
    paddingVertical: Spacing.four,
  },
  card: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  row: {
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  button: {
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
