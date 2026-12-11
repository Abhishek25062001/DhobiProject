import { router } from 'expo-router';
import { ArrowRight, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chips } from '@/components/chips';
import { PressableScale, Pulse, Rise } from '@/components/motion';
import { CodeChip, PaymentBadge, ProgressBar } from '@/components/order-bits';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useMyOrders } from '@/hooks/queries';
import { orderRef, rupees } from '@/lib/content';
import { dateLabel } from '@/lib/schedule';
import { trackingState } from '@/lib/tracking';

// The booking in progress, kept current on the Home screen: status, schedule, rider and the doorstep code.
export function ActiveOrderTracker() {
  const { status } = useAuth();
  const feed = useMyOrders();
  const [selected, setSelected] = useState<string | null>(null);
  const orders = feed.active ?? [];
  if (status !== 'signedIn' || orders.length === 0) return null;
  // Status changes re-sort the list, so the chosen booking is kept by id.
  const order = orders.find(item => item._id === selected) ?? orders[0];
  const tracking = trackingState(order);
  const total = order.pricingBreakdown?.grandTotal;
  const leg = tracking.index >= 4 ? order.deliverySchedule : order.pickupSchedule;

  return (
    <Rise style={styles.card}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.live}>
            <View style={styles.liveDot}>
              {!feed.stale && <Pulse size={8} color={Colors.teal[500]} />}
              <View style={[styles.liveCore, feed.stale && { backgroundColor: Colors.slate[400] }]} />
            </View>
            <AppText variant="eyebrow" color={feed.stale ? Colors.slate[500] : Colors.teal[700]}>{feed.stale ? 'Updates paused · retrying' : 'Your booking · live'}</AppText>
          </View>
          <AppText variant="heading" style={{ fontSize: 18, lineHeight: 24 }}>Order {orderRef(order)}</AppText>
          <AppText variant="small">
            {tracking.totalItems} {tracking.totalItems === 1 ? 'garment' : 'garments'}{typeof total === 'number' ? `  ·  ${rupees(total)}` : ''}
          </AppText>
        </View>
        <CodeChip order={order} />
      </View>

      {orders.length > 1 && (
        <Chips value={order._id} onChange={setSelected} options={orders.map((item, index) => ({ value: item._id, label: `${index + 1} of ${orders.length} · ${orderRef(item)}` }))} />
      )}

      <ProgressBar order={order} />

      {!!leg && (
        <AppText variant="small" color={Colors.slate[700]}>
          {tracking.index >= 4 ? 'Delivery' : 'Pickup'}: {dateLabel(leg.date)}, {leg.timeSlot}
        </AppText>
      )}

      {!!tracking.rider && (
        <View style={styles.rider}>
          <View style={{ flex: 1 }}>
            <AppText variant="small">{tracking.pickup ? 'Pickup rider' : 'Delivery rider'}</AppText>
            <AppText variant="bodyStrong">{tracking.rider.name}</AppText>
          </View>
          {!!tracking.rider.phone && (
            <PressableScale accessibilityRole="button" accessibilityLabel={`Call ${tracking.rider.name}`} onPress={() => void Linking.openURL(`tel:${tracking.rider!.phone}`)} style={styles.call}>
              <Phone size={15} color={Colors.teal[700]} />
              <AppText variant="bodyStrong" color={Colors.teal[700]}>Call</AppText>
            </PressableScale>
          )}
        </View>
      )}

      <View style={styles.footer}>
        <PaymentBadge order={order} />
        <PressableScale accessibilityRole="button" onPress={() => router.push(`/order/${order._id}`)} style={styles.details}>
          <AppText variant="bodyStrong" color={Colors.brand}>View details</AppText>
          <ArrowRight size={16} color={Colors.brand} />
        </PressableScale>
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.lg, gap: Spacing.md, borderWidth: 1, borderColor: Colors.primary[100], ...Shadow.card },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  liveCore: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.teal[500] },
  rider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.slate[50], borderRadius: Radius.md, padding: Spacing.md },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.md, height: 36, borderRadius: Radius.pill, backgroundColor: Colors.teal[50], borderWidth: 1, borderColor: Colors.teal[200] },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: Spacing.md },
  details: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
