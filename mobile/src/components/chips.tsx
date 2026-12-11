import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';

export type ChipOption<T extends string> = { value: T; label: string; hint?: string; disabled?: boolean };
type Props<T extends string> = { options: ChipOption<T>[]; value: T | null; onChange: (value: T) => void; wrap?: boolean };

export function Chips<T extends string>({ options, value, onChange, wrap }: Props<T>) {
  const chips = options.map(option => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: option.disabled }}
        disabled={option.disabled}
        onPress={() => onChange(option.value)}
        style={[styles.chip, selected && styles.selected, option.disabled && styles.disabled]}>
        <AppText style={[styles.label, selected && { color: Colors.white }]}>{option.label}</AppText>
        {!!option.hint && <AppText style={[styles.hint, selected && { color: Colors.primary[100] }]}>{option.hint}</AppText>}
      </Pressable>
    );
  });
  if (wrap) return <View style={styles.wrap}>{chips}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.bleedContent}>
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -Spacing.lg },
  bleedContent: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { paddingHorizontal: Spacing.lg, minHeight: 38, paddingVertical: 6, borderRadius: Radius.pill, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: Colors.brand, borderColor: Colors.brand },
  disabled: { opacity: 0.4 },
  label: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.slate[700] },
  hint: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.textMuted },
});
