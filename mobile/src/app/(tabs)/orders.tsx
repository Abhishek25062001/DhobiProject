import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useMyOrders } from '@/hooks/queries';
import { orderRef, rupees } from '@/lib/content';
import { isActiveOrder, orderStatusLabel } from '@/lib/shared';

const formatDate = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function OrdersScreen() {
  const { status } = useAuth();
  const orders = useMyOrders();

  return (
    <Screen refreshing={orders.isRefetching} onRefresh={status === 'signedIn' ? () => void orders.refetch() : undefined}>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">My orders</AppText>
        <AppText variant="title">Track every pickup</AppText>
      </View>

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'signedOut' ? (
        <View style={styles.card}>
          <AppText variant="heading">Sign in to see your orders</AppText>
          <AppText variant="small">Your bookings, live status and invoices appear here.</AppText>
          <Button label="Sign in" onPress={() => router.navigate('/account')} />
        </View>
      ) : orders.isPending ? (
        <LoadingState label="Loading your orders" />
      ) : orders.error ? (
        <ErrorState message={orders.error.message} onRetry={() => void orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <View style={styles.card}>
          <AppText variant="heading">No orders yet</AppText>
          <AppText variant="small">Your first pickup will show up here once it is booked.</AppText>
          <Button label="Book a pickup" onPress={() => router.navigate('/book')} />
        </View>
      ) : (
        orders.data.map(order => {
          const active = isActiveOrder(order);
          const pieces = order.items.reduce((total, item) => total + (item.quantity ?? 0), 0);
          return (
            <Pressable
              key={order._id}
              accessibilityRole="button"
              accessibilityLabel={`Order ${orderRef(order)}, ${orderStatusLabel(order.orderStatus)}`}
              onPress={() => router.push(`/order/${order._id}`)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
              <View style={styles.cardHeader}>
                <AppText variant="heading">Order {orderRef(order)}</AppText>
                <View style={[styles.badge, { backgroundColor: active ? Colors.primary[50] : Colors.slate[100] }]}>
                  <AppText variant="small" color={active ? Colors.brand : Colors.slate[600]} style={{ fontSize: 12 }}>
                    {orderStatusLabel(order.orderStatus)}
                  </AppText>
                </View>
              </View>
              <AppText variant="small">
                {formatDate(order.createdAt)}  ·  {pieces} {pieces === 1 ? 'piece' : 'pieces'}
              </AppText>
              {order.pricingBreakdown?.grandTotal !== undefined && (
                <AppText variant="bodyStrong">{rupees(order.pricingBreakdown.grandTotal)}</AppText>
              )}
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm, ...Shadow.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  badge: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.pill },
});
