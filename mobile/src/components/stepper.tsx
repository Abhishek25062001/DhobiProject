import { Minus, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Motion, RollingNumber } from '@/components/motion';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { haptic } from '@/lib/haptics';

type Props = { quantity: number; onChange: (quantity: number) => void; label: string };

// "Add" turns into a filled − n + control in place. The control keeps one size, so the row never shifts.
export function Stepper({ quantity, onChange, label }: Props) {
  const active = quantity > 0;
  const fill = useDerivedValue(() => withTiming(active ? 1 : 0, { duration: 200 }));
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fill.get(), [0, 1], [Colors.primary[50], Colors.brand]),
    borderColor: interpolateColor(fill.get(), [0, 1], [Colors.primary[200], Colors.brand]),
    transform: [{ scale: scale.get() }],
  }));

  const change = (next: number) => {
    haptic.tap();
    scale.set(withSequence(withTiming(next > quantity ? 1.08 : 0.94, { duration: 80 }), withSpring(1, Motion.pop)));
    onChange(next);
  };

  return (
    <Animated.View style={[styles.frame, animated]}>
      {active ? (
        <Animated.View key="stepper" entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)} style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove one ${label}`} onPress={() => change(quantity - 1)} style={styles.button} hitSlop={8}>
            <Minus size={16} color={Colors.white} strokeWidth={3} />
          </Pressable>
          <RollingNumber value={quantity} style={styles.quantity} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Add one ${label}`} onPress={() => change(quantity + 1)} style={styles.button} hitSlop={8}>
            <Plus size={16} color={Colors.white} strokeWidth={3} />
          </Pressable>
        </Animated.View>
      ) : (
        <Animated.View key="add" entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)} style={StyleSheet.absoluteFill}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Add ${label}`} onPress={() => change(1)} style={styles.add} hitSlop={8}>
            <AppText style={styles.addLabel}>ADD</AppText>
          </Pressable>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { width: 92, height: 36, borderRadius: Radius.md, borderWidth: 1, overflow: 'hidden' },
  row: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  add: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  addLabel: { fontFamily: Fonts.bold, fontSize: 13, letterSpacing: 0.6, color: Colors.brand },
  button: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 24, textAlign: 'center', fontFamily: Fonts.bold, fontSize: 15, color: Colors.white },
});
