import { Ban, Calendar, CheckCircle2, CircleHelp, KeyRound, Package, PackageCheck, ShieldCheck, Sparkles, Truck, WashingMachine, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Motion } from '@/components/motion';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { usePageCopy } from '@/hooks/queries';
import { TRACKING_STAGES } from '@/lib/shared';
import { trackingState } from '@/lib/tracking';
import type { Order } from '@/lib/types';

const STAGE_ICONS: Record<string, LucideIcon> = { Package, PackageCheck, WashingMachine, Sparkles, ShieldCheck, Truck, Calendar, CheckCircle2 };
const STAGE_COUNT: number = TRACKING_STAGES.length;

// Stage names are admin-managed on the website (orders page copy); the shared label is the fallback.
export function useStageLabel() {
  const copy = usePageCopy('orders');
  return (stage: { id: string; label: string } | null, cancelled = false) =>
    stage ? copy.t(`tracker_step_${stage.id}`, stage.label) || stage.label : cancelled ? 'Cancelled' : 'Status unavailable';
}

export function StageIcon({ order, size = 16, color }: { order: Pick<Order, 'orderStatus' | 'items'>; size?: number; color?: string }) {
  const tracking = trackingState(order as Order);
  const Icon = tracking.cancelled ? Ban : STAGE_ICONS[tracking.stage?.icon ?? ''] ?? CircleHelp;
  return <Icon size={size} color={color ?? Colors.brand} strokeWidth={2} />;
}

export function StatusBadge({ order }: { order: Pick<Order, 'orderStatus' | 'items'> }) {
  const label = useStageLabel();
  const tracking = trackingState(order as Order);
  const tone = tracking.cancelled ? { bg: '#fff1f2', fg: '#be123c' } : tracking.delivered ? { bg: Colors.teal[50], fg: Colors.teal[700] } : { bg: Colors.primary[50], fg: Colors.brand };
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <StageIcon order={order} size={13} color={tone.fg} />
      <AppText style={[styles.badgeLabel, { color: tone.fg }]}>{label(tracking.stage, tracking.cancelled)}</AppText>
    </View>
  );
}

// The website's payment wording: refund states first, then cancelled, paid, or pending with the method.
export function paymentSummary(order: Order): { label: string; color: string; pending?: boolean } {
  const payment = order.payment ?? {};
  if (payment.refundRequired) return { label: 'Refund awaiting confirmation', color: '#92400e' };
  if (payment.status === 'REFUNDED') return { label: 'Refund confirmed', color: Colors.primary[700] };
  if (order.orderStatus === 'CANCELLED' || payment.status === 'CANCELLED') return { label: 'Cancelled', color: Colors.slate[500] };
  if (payment.status === 'PAID') return { label: 'Paid', color: Colors.teal[700] };
  return { label: payment.method === 'ONLINE' ? 'Online payment · Pending' : 'Pay on delivery · Pending', color: '#92400e', pending: true };
}

export function PaymentBadge({ order }: { order: Order }) {
  const summary = paymentSummary(order);
  return (
    <View style={styles.payment}>
      <View style={[styles.paymentDot, { backgroundColor: summary.color }]} />
      <AppText style={[styles.paymentLabel, { color: summary.color }]}>{summary.label}</AppText>
    </View>
  );
}

// Doorstep code chip, shown only while that code is the one the rider will ask for.
export function CodeChip({ order }: { order: Order }) {
  const tracking = trackingState(order);
  if (!tracking.otp || tracking.cancelled) return null;
  const pickup = tracking.otpType === 'pickup';
  return (
    <View style={[styles.code, pickup ? styles.codePickup : styles.codeDelivery]} accessibilityLabel={`${pickup ? 'Pickup' : 'Delivery'} code ${tracking.otp.split('').join(' ')}`}>
      {pickup ? <KeyRound size={13} color="#b45309" /> : <ShieldCheck size={13} color={Colors.teal[700]} />}
      <AppText style={[styles.codeLabel, { color: pickup ? '#78350f' : Colors.teal[900] }]}>{pickup ? 'Pickup' : 'Delivery'} code {tracking.otp}</AppText>
    </View>
  );
}

function Segment({ state, index }: { state: 'done' | 'current' | 'todo'; index: number }) {
  const fill = useSharedValue(0);
  const glow = useSharedValue(1);
  useEffect(() => {
    fill.set(withDelay(index * 45, withTiming(state === 'todo' ? 0 : 1, { duration: 320, easing: Motion.ease })));
    glow.set(state === 'current' ? withRepeat(withSequence(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 800, easing: Easing.inOut(Easing.quad) })), -1, false) : withTiming(1, { duration: 150 }));
  }, [state, index, fill, glow]);
  const animated = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%`, opacity: glow.get() }));
  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, { backgroundColor: state === 'current' ? Colors.brand : Colors.teal[500] }, animated]} />
    </View>
  );
}

// Compact progress: current stage, "Step N of 10", a segmented bar that fills in, and what comes next.
export function ProgressBar({ order }: { order: Order }) {
  const label = useStageLabel();
  const tracking = trackingState(order);
  const tint = tracking.cancelled ? '#be123c' : tracking.delivered ? Colors.teal[700] : Colors.brand;
  const caption = tracking.cancelled
    ? 'This booking was cancelled.'
    : tracking.delivered
      ? 'Your booking is complete.'
      : tracking.stage && tracking.next
        ? `Next: ${label(tracking.next)}`
        : 'We’ll update this as soon as the status is available.';
  return (
    <View style={{ gap: Spacing.sm }} accessibilityRole="progressbar" accessibilityLabel={`${label(tracking.stage, tracking.cancelled)}${tracking.stage ? `, step ${tracking.step} of ${STAGE_COUNT}` : ''}`}>
      <View style={styles.progressHeader}>
        <View style={styles.progressStatus}>
          <StageIcon order={order} size={16} color={tint} />
          <AppText variant="bodyStrong" color={tint}>{label(tracking.stage, tracking.cancelled)}</AppText>
        </View>
        {!!tracking.stage && <AppText variant="small">Step {tracking.step} of {STAGE_COUNT}</AppText>}
      </View>
      {!tracking.cancelled && (
        <View style={styles.track}>
          {TRACKING_STAGES.map((stage: { id: string }, index: number) => (
            <Segment key={stage.id} index={index} state={tracking.delivered || index < tracking.index ? 'done' : index === tracking.index ? 'current' : 'todo'} />
          ))}
        </View>
      )}
      <AppText variant="small">{caption}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: Spacing.sm + 2, paddingVertical: 4, borderRadius: Radius.pill, alignSelf: 'flex-start' },
  badgeLabel: { fontFamily: Fonts.semibold, fontSize: 12 },
  payment: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  paymentDot: { width: 7, height: 7, borderRadius: 4 },
  paymentLabel: { fontFamily: Fonts.semibold, fontSize: 12 },
  code: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.sm + 2, paddingVertical: 4, borderRadius: Radius.sm, borderWidth: 1, alignSelf: 'flex-start' },
  codePickup: { backgroundColor: '#fef3c7', borderColor: '#fcd34d' },
  codeDelivery: { backgroundColor: Colors.teal[100], borderColor: Colors.teal[300] },
  codeLabel: { fontFamily: Fonts.bold, fontSize: 12, letterSpacing: 0.3 },
  progressHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  progressStatus: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  track: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 5, borderRadius: 3, backgroundColor: Colors.slate[200], overflow: 'hidden' },
  segmentFill: { height: 5, borderRadius: 3 },
});
