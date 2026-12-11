import { useQueryClient } from '@tanstack/react-query';
import * as Print from 'expo-print';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card, Row } from '@/components/field';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { Colors, Spacing } from '@/constants/theme';
import { useOrder } from '@/hooks/queries';
import { api } from '@/lib/api';
import { orderRef, rupees } from '@/lib/content';
import { invoiceHtml } from '@/lib/invoice';
import { dateLabel } from '@/lib/schedule';
import { orderStage, orderStatusLabel, TRACKING_STAGES } from '@/lib/shared';

// Statuses the server still allows a customer to cancel in (before the clothes are collected).
const CANCELLABLE = ['BOOKED', 'ORDER_PLACED', 'CONFIRMED', 'PICKUP_SCHEDULED', 'PICKUP_ASSIGNED', 'OUT_FOR_PICKUP'];
const PAYMENT_LABELS: Record<string, string> = { COD: 'Pay on delivery', ONLINE: 'Online payment' };

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const order = useOrder(id);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState<'status' | 'cod' | null>(null);

  // Both actions ask the server; it re-checks with Razorpay before changing anything.
  const paymentAction = async (kind: 'status' | 'cod') => {
    setBusy(kind);
    try {
      await api(`/orders/${id}/${kind === 'status' ? 'payment-status' : 'switch-to-cod'}`, { method: 'POST' });
      await Promise.all([order.refetch(), queryClient.invalidateQueries({ queryKey: ['my-orders'] })]);
    } catch (reason) {
      Alert.alert(kind === 'status' ? 'Could not check payment' : 'Could not switch payment', reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const cancel = () =>
    Alert.alert('Cancel this order?', 'Your pickup will be cancelled. This cannot be undone.', [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            await api(`/orders/${id}/cancel`, { method: 'POST', body: { reason: '' } });
            await Promise.all([order.refetch(), queryClient.invalidateQueries({ queryKey: ['my-orders'] })]);
          } catch (reason) {
            Alert.alert('Could not cancel', reason instanceof Error ? reason.message : 'Please try again.');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);

  if (order.isPending) return <Screen stack><LoadingState label="Loading your order" /></Screen>;
  if (order.error) return <Screen stack><ErrorState message={order.error.message} onRetry={() => void order.refetch()} /></Screen>;

  const data = order.data;
  const cancelled = data.orderStatus === 'CANCELLED';
  const current = TRACKING_STAGES.findIndex((stage: { id: string }) => stage.id === orderStage(data.orderStatus)?.id);
  const totals = data.pricingBreakdown ?? {};
  const beforePickup = CANCELLABLE.includes(data.orderStatus);
  const paymentStatus = data.payment?.status ?? 'PENDING';
  const awaitingPayment = !cancelled && data.payment?.method === 'ONLINE' && ['PENDING', 'FAILED'].includes(paymentStatus);
  const otp = beforePickup ? data.verificationCodes?.pickupOtp : data.verificationCodes?.deliveryOtp;

  return (
    <Screen stack refreshing={order.isRefetching} onRefresh={() => void order.refetch()}>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow" color={cancelled ? Colors.danger : undefined}>{orderStatusLabel(data.orderStatus)}</AppText>
        <AppText variant="title">Order {orderRef(data)}</AppText>
        <AppText variant="small">Placed {new Date(data.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</AppText>
      </View>

      {awaitingPayment && (
        <Card title="Payment pending">
          <AppText variant="small">
            {totals.grandTotal !== undefined ? `${rupees(totals.grandTotal)} is due online. ` : ''}If you have already paid, check the status before paying again.
          </AppText>
          <Button label="Pay now" onPress={() => router.push(`/pay/${id}`)} />
          <Button label="Check payment status" variant="secondary" loading={busy === 'status'} onPress={() => void paymentAction('status')} />
          {!data.payment?.razorpayOrderId && (
            <Button label="Switch to pay on delivery" variant="secondary" loading={busy === 'cod'} onPress={() => void paymentAction('cod')} />
          )}
        </Card>
      )}

      {!cancelled && !!otp && data.orderStatus !== 'DELIVERED' && (
        <Card title={beforePickup ? 'Pickup code' : 'Delivery code'}>
          <AppText variant="display" color={Colors.brand} style={{ letterSpacing: 6 }} selectable>{otp}</AppText>
          <AppText variant="small">Share this code with the rider at your door to confirm the {beforePickup ? 'pickup' : 'delivery'}.</AppText>
        </Card>
      )}

      {!cancelled && (
        <Card title="Progress">
          {TRACKING_STAGES.map((stage: { id: string; label: string }, index: number) => {
            const done = index <= current;
            return (
              <View key={stage.id} style={styles.stage} accessibilityLabel={`${stage.label}${done ? ', done' : ''}`}>
                <View style={styles.rail}>
                  <View style={[styles.dot, done && styles.dotDone, index === current && styles.dotCurrent]}>
                    {done && <Check size={12} color={Colors.white} strokeWidth={3} />}
                  </View>
                  {index < TRACKING_STAGES.length - 1 && <View style={[styles.connector, index < current && styles.connectorDone]} />}
                </View>
                <AppText variant={index === current ? 'heading' : 'body'} color={done ? Colors.slate[900] : Colors.slate[400]} style={{ paddingBottom: Spacing.md }}>
                  {stage.label}
                </AppText>
              </View>
            );
          })}
        </Card>
      )}

      <Card title="Schedule">
        {data.pickupSchedule && <Row label="Pickup" value={`${dateLabel(data.pickupSchedule.date)}\n${data.pickupSchedule.timeSlot}`} />}
        {data.deliverySchedule && <Row label="Delivery" value={`${dateLabel(data.deliverySchedule.date)}\n${data.deliverySchedule.timeSlot}`} />}
        {data.pickupAddress && (
          <AppText variant="small">
            {data.pickupAddress.flatAndBuilding}, {data.pickupAddress.streetAndLandmark}, {data.pickupAddress.city} {data.pickupAddress.pincode}
          </AppText>
        )}
      </Card>

      <Card title="Items">
        {data.items.map((item, index) => (
          <View key={index} style={{ flexDirection: 'row', gap: Spacing.md }}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{item.quantity} × {item.customDescription || item.garmentName || 'Garment'}</AppText>
              <AppText variant="small">{[item.serviceLabel, item.ironingLabel].filter(Boolean).join(' · ')}</AppText>
            </View>
            {item.lineTotal !== undefined && <AppText variant="bodyStrong">{rupees(item.lineTotal)}</AppText>}
          </View>
        ))}
      </Card>

      <Card title="Bill">
        {totals.subtotal !== undefined && <Row label="Subtotal" value={rupees(totals.subtotal)} />}
        <Row label="Pickup and delivery" value={totals.pickupDeliveryFee ? rupees(totals.pickupDeliveryFee) : 'Free'} />
        {!!totals.expressSurcharge && <Row label="Express service" value={rupees(totals.expressSurcharge)} />}
        {!!totals.extraPreferenceFee && <Row label="Care preferences" value={rupees(totals.extraPreferenceFee)} />}
        {!!totals.discountAmount && <Row label={`Coupon ${totals.couponCode ?? ''}`} value={`−${rupees(totals.discountAmount)}`} />}
        {!!totals.taxAmount && <Row label={`GST (${totals.gstPercentage ?? 0}%)`} value={rupees(totals.taxAmount)} />}
        {totals.grandTotal !== undefined && <Row strong label="Total" value={rupees(totals.grandTotal)} />}
        <AppText variant="small">
          {PAYMENT_LABELS[data.payment?.method ?? ''] ?? data.payment?.method ?? 'Payment'} · {paymentStatus.toLowerCase()}
        </AppText>
      </Card>

      <Button
        label="View or print invoice"
        variant="secondary"
        onPress={() => void Print.printAsync({ html: invoiceHtml(data) }).catch(() => {})}
      />
      {beforePickup && <Button label="Cancel order" variant="secondary" loading={cancelling} onPress={cancel} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { flexDirection: 'row', gap: Spacing.md },
  rail: { alignItems: 'center', width: 22 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.slate[200], backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: Colors.teal[500], borderColor: Colors.teal[500] },
  dotCurrent: { backgroundColor: Colors.brand, borderColor: Colors.brand },
  connector: { flex: 1, width: 2, backgroundColor: Colors.slate[200] },
  connectorDone: { backgroundColor: Colors.teal[500] },
});
