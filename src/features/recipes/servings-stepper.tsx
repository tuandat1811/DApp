import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatDecimal } from '@/lib/number';

import { MAX_SERVINGS, MIN_SERVINGS, MULTIPLIERS } from './scale';

type Props = {
  /** Servings the recipe was written for; null when it does not say. */
  base: number | null;
  /** Amounts are multiplied by this. */
  factor: number;
  onChange: (factor: number) => void;
};

/**
 * "Khẩu phần − 4 người +": changes how many people the recipe is for. A recipe that does not
 * say steps through ×½, ×1, ×1½, ×2…
 */
export function ServingsStepper({ base, factor, onChange }: Props) {
  const theme = useTheme();
  const t = useT();
  const r = t.recipes;

  let label: string;
  let less: number | null;
  let more: number | null;
  if (base) {
    const people = Math.round(base * factor);
    label = r.servings(people);
    less = people > MIN_SERVINGS ? (people - 1) / base : null;
    more = people < MAX_SERVINGS ? (people + 1) / base : null;
  } else {
    const index = Math.max(0, MULTIPLIERS.indexOf(factor));
    label = r.times(formatDecimal(MULTIPLIERS[index]));
    less = index > 0 ? MULTIPLIERS[index - 1] : null;
    more = index < MULTIPLIERS.length - 1 ? MULTIPLIERS[index + 1] : null;
  }

  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <ThemedText type="smallBold">{r.servingsLabel}</ThemedText>
        {factor !== 1 && (
          <Pressable onPress={() => onChange(1)} accessibilityRole="button" hitSlop={6}>
            <ThemedText type="small" themeColor="textSecondary">
              {base ? r.originalServings(r.servings(base)) : r.originalServings('×1')}
              <ThemedText type="small" style={{ color: theme.accent }}>
                {'  '}
                {r.resetServings}
              </ThemedText>
            </ThemedText>
          </Pressable>
        )}
      </View>
      <View style={[styles.stepper, { backgroundColor: theme.backgroundElement }]}>
        <StepButton label="−" accessibilityLabel={r.fewerServings} target={less} onChange={onChange} />
        <ThemedText type="smallBold" style={styles.value} accessibilityLiveRegion="polite">
          {label}
        </ThemedText>
        <StepButton label="+" accessibilityLabel={r.moreServings} target={more} onChange={onChange} />
      </View>
    </View>
  );
}

function StepButton({
  label,
  accessibilityLabel,
  target,
  onChange,
}: {
  label: string;
  accessibilityLabel: string;
  target: number | null;
  onChange: (factor: number) => void;
}) {
  const disabled = target == null;
  return (
    <Pressable
      onPress={() => target != null && onChange(target)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [styles.step, (pressed || disabled) && styles.dim]}>
      <ThemedText type="subtitle">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.input,
  },
  step: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 72,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  dim: {
    opacity: 0.35,
  },
});
