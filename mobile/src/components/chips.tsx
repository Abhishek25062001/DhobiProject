import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Motion } from '@/components/motion';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { haptic } from '@/lib/haptics';

export type ChipOption<T extends string> = { value: T; label: string; hint?: string; disabled?: boolean };
type Props<T extends string> = { options: ChipOption<T>[]; value: T | null; onChange: (value: T) => void; wrap?: boolean };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function Chip({ label, hint, selected, disabled, onPress }: { label: string; hint?: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const fill = useDerivedValue(() => withTiming(selected ? 1 : 0, { duration: 180 }));
  const pressed = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fill.get(), [0, 1], [Colors.surface, Colors.brand]),
    borderColor: interpolateColor(fill.get(), [0, 1], [Colors.border, Colors.brand]),
    transform: [{ scale: pressed.get() }],
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPressIn={() => pressed.set(withTiming(0.95, { duration: 80 }))}
      onPressOut={() => pressed.set(withSpring(1, Motion.press))}
      onPress={() => {
        if (!selected) haptic.select();
        onPress();
      }}
      style={[styles.chip, disabled && styles.disabled, animated]}>
      <AppText style={[styles.label, selected && { color: Colors.white }]}>{label}</AppText>
      {!!hint && <AppText style={[styles.hint, selected && { color: Colors.primary[100] }]}>{hint}</AppText>}
    </AnimatedPressable>
  );
}

export function Chips<T extends string>({ options, value, onChange, wrap }: Props<T>) {
  const chips = options.map(option => (
    <Chip key={option.value} label={option.label} hint={option.hint} disabled={option.disabled} selected={option.value === value} onPress={() => onChange(option.value)} />
  ));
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
  chip: { paddingHorizontal: Spacing.lg, minHeight: 38, paddingVertical: 6, borderRadius: Radius.pill, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  disabled: { opacity: 0.4 },
  label: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.slate[700] },
  hint: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.textMuted },
});
