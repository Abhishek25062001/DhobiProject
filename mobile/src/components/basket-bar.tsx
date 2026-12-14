import { router } from 'expo-router';
import { ArrowRight, ShoppingBag, Truck } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Motion, PressableScale, RollingNumber } from '@/components/motion';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { usePricedBasket } from '@/context/basket';
import { usePublicConfig } from '@/hooks/queries';
import { rupees } from '@/lib/content';

// "Add ₹X more for free delivery" with a bar that fills as the basket grows; turns into a confirmation once unlocked.
export function FreeDeliveryMeter({ subtotal, onDark = false }: { subtotal: number; onDark?: boolean }) {
  const config = usePublicConfig();
  const threshold = config.data?.freeDeliveryThreshold ?? 0;
  const fee = config.data?.deliveryFee ?? 0;
  const progress = threshold > 0 ? Math.min(1, subtotal / threshold) : 1;
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withTiming(progress, { duration: 420, easing: Motion.ease }));
  }, [progress, fill]);
  const animated = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  if (!config.data || fee <= 0) return null;
  const unlocked = subtotal >= threshold;
  const tint = onDark ? Colors.white : unlocked ? Colors.teal[700] : Colors.slate[700];
  return (
    <View style={{ gap: 6 }} accessibilityLabel={unlocked ? 'Free doorstep delivery applied' : `Add ${rupees(Math.round((threshold - subtotal) * 100) / 100)} more for free delivery`}>
      <View style={styles.meterRow}>
        <Truck size={14} color={tint} />
        <AppText style={[styles.meterLabel, { color: tint }]}>
          {unlocked ? 'Free doorstep pickup and delivery applied' : `Add ${rupees(Math.round((threshold - subtotal) * 100) / 100)} more for free delivery`}
        </AppText>
      </View>
      <View style={[styles.meterTrack, onDark && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
        <Animated.View style={[styles.meterFill, { backgroundColor: onDark ? Colors.white : unlocked ? Colors.teal[500] : Colors.brand }, animated]} />
      </View>
    </View>
  );
}

// The floating "View basket" bar. It slides up when the first piece is added and nudges on every change.
// `inTabs`: the screen ends at the tab bar, so the bar only needs a small gap; elsewhere it clears the home indicator.
export function BasketBar({ inTabs = false }: { inTabs?: boolean }) {
  const insets = useSafeAreaInsets();
  const priced = usePricedBasket();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (priced.pieces > 0) scale.set(withSequence(withTiming(1.03, { duration: 90 }), withSpring(1, Motion.pop)));
  }, [priced.pieces, scale]);
  const bump = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  if (priced.pieces <= 0) return null;
  return (
    <Animated.View entering={SlideInDown.springify().mass(Motion.settle.mass).stiffness(Motion.settle.stiffness).damping(Motion.settle.damping)} exiting={SlideOutDown.duration(220)} style={[styles.wrap, { bottom: inTabs ? 12 : insets.bottom + 12 }]}>
      <Animated.View style={bump}>
        <PressableScale accessibilityRole="button" accessibilityLabel={`View basket, ${priced.pieces} pieces, ${rupees(priced.subtotal)}`} onPress={() => router.push('/checkout')} style={styles.bar}>
          <FreeDeliveryMeter subtotal={priced.subtotal} onDark />
          <View style={styles.row}>
            <View style={styles.icon}><ShoppingBag size={18} color={Colors.white} /></View>
            <View style={{ flex: 1 }}>
              <View style={styles.count}>
                <RollingNumber value={priced.pieces} style={styles.countText} />
                <AppText style={styles.countText}> {priced.pieces === 1 ? 'piece' : 'pieces'}</AppText>
              </View>
              <AppText style={styles.total}>{rupees(priced.subtotal)}</AppText>
            </View>
            <AppText style={styles.action}>View basket</AppText>
            <ArrowRight size={18} color={Colors.white} />
          </View>
        </PressableScale>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.lg, right: Spacing.lg },
  bar: { borderRadius: Radius.lg, backgroundColor: Colors.brand, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, gap: Spacing.sm, shadowColor: Colors.brand, shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 36, height: 36, borderRadius: Radius.md, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  count: { flexDirection: 'row', alignItems: 'center' },
  countText: { fontFamily: Fonts.medium, fontSize: 12, lineHeight: 16, color: Colors.primary[100] },
  total: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 22, color: Colors.white },
  action: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.white },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meterLabel: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, flex: 1 },
  meterTrack: { height: 4, borderRadius: 2, backgroundColor: Colors.slate[200], overflow: 'hidden' },
  meterFill: { height: 4, borderRadius: 2 },
});
