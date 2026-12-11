import { router } from 'expo-router';
import { ChevronRight, WifiOff } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PressableScale, Rise } from '@/components/motion';
import { CodeChip, PaymentBadge, ProgressBar, StatusBadge } from '@/components/order-bits';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useMyOrders } from '@/hooks/queries';
import { orderRef, rupees } from '@/lib/content';
import { isActiveOrder } from '@/lib/shared';
import { trackingState } from '@/lib/tracking';

const formatDate = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function OrdersScreen() {
  const { status } = useAuth();
  const feed = useMyOrders();

  return (
    <Screen refreshing={feed.isRefetching} onRefresh={status === 'signedIn' ? () => void feed.refetch() : undefined}>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">My orders</AppText>
        <AppText variant="title">Track every pickup</AppText>
      </View>

      {status === 'loading' ? (
        <SkeletonCards />
      ) : status === 'signedOut' ? (
        <Rise style={styles.card}>
          <AppText variant="heading">Sign in to see your orders</AppText>
          <AppText variant="small">Your bookings, live status and invoices appear here.</AppText>
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </Rise>
      ) : feed.isPending ? (
        <SkeletonCards label="Loading your orders" />
      ) : feed.error || !feed.orders ? (
        <ErrorState message={feed.error?.message ?? 'Your orders could not be loaded.'} onRetry={() => void feed.refetch()} />
      ) : feed.orders.length === 0 ? (
        <Rise style={styles.card}>
          <AppText variant="heading">No orders yet</AppText>
          <AppText variant="small">Your first pickup will show up here once it is booked.</AppText>
          <Button label="Book a pickup" onPress={() => router.navigate('/book')} />
        </Rise>
      ) : (
        <>
          {feed.stale && (
            <View style={styles.notice} accessibilityLiveRegion="polite">
              <WifiOff size={14} color="#92400e" />
              <AppText variant="small" color="#92400e" style={{ flex: 1 }}>We couldn’t get the latest status. Your last update is shown.</AppText>
            </View>
          )}
          {feed.orders.map((order, index) => {
            const tracking = trackingState(order);
            return (
              <Rise key={order._id} index={index}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Order ${orderRef(order)}. Open details.`}
                  onPress={() => router.push(`/order/${order._id}`)}
                  style={styles.card}>
                  <View style={styles.cardHeader}>
                    <AppText variant="heading">Order {orderRef(order)}</AppText>
                    <StatusBadge order={order} />
                  </View>
                  <AppText variant="small">
                    Placed {formatDate(order.createdAt)}  ·  {tracking.totalItems} {tracking.totalItems === 1 ? 'garment' : 'garments'}
                  </AppText>
                  <CodeChip order={order} />
                  {isActiveOrder(order) && <ProgressBar order={order} />}
                  <View style={styles.cardFooter}>
                    <PaymentBadge order={order} />
                    <View style={styles.total}>
                      {order.pricingBreakdown?.grandTotal !== undefined && <AppText variant="heading">{rupees(order.pricingBreakdown.grandTotal)}</AppText>}
                      <ChevronRight size={18} color={Colors.slate[400]} />
                    </View>
                  </View>
                </PressableScale>
              </Rise>
            );
          })}
          {feed.hasMore && <Button label="Load older orders" variant="secondary" loading={feed.loadingMore} onPress={feed.loadMore} />}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, ...Shadow.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: Spacing.md },
  total: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
});
