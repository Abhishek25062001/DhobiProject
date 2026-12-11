import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Print from 'expo-print';
import { router, useLocalSearchParams } from 'expo-router';
import { Bike, Check, Phone, QrCode, Tag } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card, Row } from '@/components/field';
import { PressableScale, Pulse, Rise, SuccessBadge } from '@/components/motion';
import { PaymentBadge, ProgressBar, StatusBadge, useStageLabel } from '@/components/order-bits';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useOrder } from '@/hooks/queries';
import { api } from '@/lib/api';
import { orderRef, rupees } from '@/lib/content';
import { haptic } from '@/lib/haptics';
import { invoiceHtml } from '@/lib/invoice';
import { dateLabel } from '@/lib/schedule';
import { orderFinishLabel, orderServiceLabel, orderStage, TRACKING_STAGES } from '@/lib/shared';
import { trackingState } from '@/lib/tracking';

// Statuses the server still allows a customer to cancel in (before the clothes are collected).
const CANCELLABLE = ['BOOKED', 'ORDER_PLACED', 'CONFIRMED', 'PICKUP_SCHEDULED', 'PICKUP_ASSIGNED', 'OUT_FOR_PICKUP'];
const clock = (value: string) => new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const stamp = (value: string) => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function OrderScreen() {
  const { id, placed } = useLocalSearchParams<{ id: string; placed?: string }>();
  const queryClient = useQueryClient();
  const order = useOrder(id);
  const stageLabel = useStageLabel();
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState<'status' | 'cod' | null>(null);

  // Both actions ask the server; it re-checks with Razorpay before changing anything.
  const paymentAction = async (kind: 'status' | 'cod') => {
    setBusy(kind);
    try {
      const result = await api<{ order?: { payment?: { status?: string; refundRequired?: boolean } } }>(`/orders/${id}/${kind === 'status' ? 'payment-status' : 'switch-to-cod'}`, { method: 'POST' });
      await Promise.all([order.refetch(), queryClient.invalidateQueries({ queryKey: ['my-orders'] })]);
      if (kind === 'status') {
        const payment = result.order?.payment;
        Alert.alert(
          'Payment status',
          payment?.refundRequired ? 'Your refund is awaiting confirmation from the payment provider.' : payment?.status === 'PAID' ? 'Payment confirmed.' : 'Status checked. If money was debited, wait for verification before paying again.',
        );
      }
    } catch (reason) {
      Alert.alert(kind === 'status' ? 'Could not check payment' : 'Could not switch payment', reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const cancel = () => {
    haptic.warning();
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
  };

  if (order.isPending) return <Screen stack><SkeletonCards count={4} label="Loading your order" /></Screen>;
  if (order.error) return <Screen stack><ErrorState message={order.error.message} onRetry={() => void order.refetch()} /></Screen>;

  const data = order.data;
  const tracking = trackingState(data);
  const totals = data.pricingBreakdown ?? {};
  const payment = data.payment ?? {};
  const paymentStatus = payment.status ?? 'PENDING';
  const online = payment.method === 'ONLINE';
  const awaitingPayment = !tracking.cancelled && online && ['PENDING', 'FAILED'].includes(paymentStatus);
  // The website's rule: an online payment can be re-checked until it is settled, including a refund that is still due.
  const canCheckPayment = online && paymentStatus !== 'REFUNDED' && (paymentStatus !== 'PAID' || !!payment.refundRequired);
  const codDue = !tracking.cancelled && payment.method === 'COD' && !['PAID', 'CANCELLED'].includes(paymentStatus);
  const celebrate = placed === '1' && !tracking.cancelled && (!online || paymentStatus === 'PAID');
  const photos = (data.logistics?.inspectionPhotos ?? []).map(photo => (typeof photo === 'string' ? photo : photo?.url || photo?.imageUrl || '')).filter(Boolean);
  const address = data.pickupAddress;
  const gstRate = totals.gstPercentage ?? data.billingSnapshot?.gstPercentage;

  return (
    <Screen stack refreshing={order.isRefetching} onRefresh={() => void order.refetch()}>
      {celebrate ? (
        <Rise style={styles.celebration}>
          <SuccessBadge />
          <View style={styles.pill}><AppText variant="small" color={Colors.teal[800]} style={{ fontFamily: 'Inter_700Bold' }}>Pickup booking confirmed</AppText></View>
          <AppText variant="title" style={{ textAlign: 'center' }}>Order {orderRef(data)}</AppText>
          <AppText variant="small" style={{ textAlign: 'center' }}>Our rider has been scheduled for doorstep collection. You will receive updates as your order moves along.</AppText>
          <View style={styles.pills}>
            <StatusBadge order={data} />
            <PaymentBadge order={data} />
          </View>
        </Rise>
      ) : (
        <Rise style={{ gap: Spacing.sm }}>
          <StatusBadge order={data} />
          <AppText variant="title">Order {orderRef(data)}</AppText>
          <AppText variant="small">Placed {stamp(data.createdAt)}</AppText>
        </Rise>
      )}

      {awaitingPayment && (
        <Rise index={1}>
          <Card title="Payment pending">
            <AppText variant="small">
              {totals.grandTotal !== undefined ? `${rupees(totals.grandTotal)} is due online. ` : ''}If you have already paid, check the status before paying again.
            </AppText>
            {!!data.holdExpiresAt && (
              <AppText variant="small" color="#92400e">
                Payment reservation expires at {clock(data.holdExpiresAt)}. Any payment captured after cancellation will be refunded.
              </AppText>
            )}
            <Button label="Pay now" onPress={() => router.push(`/pay/${id}`)} />
            <Button label="Check payment status" variant="secondary" loading={busy === 'status'} onPress={() => void paymentAction('status')} />
            {!payment.razorpayOrderId && <Button label="Switch to pay on delivery" variant="secondary" loading={busy === 'cod'} onPress={() => void paymentAction('cod')} />}
          </Card>
        </Rise>
      )}

      {!awaitingPayment && canCheckPayment && (
        <Rise index={1}>
          <Card title={payment.refundRequired ? 'Refund awaiting confirmation' : 'Payment'}>
            <AppText variant="small">
              {payment.refundRequired ? 'Your payment is being returned. Refunds are confirmed by the payment provider and can take a few working days.' : 'You can ask us to re-check this payment with the provider.'}
            </AppText>
            <Button label="Check payment status" variant="secondary" loading={busy === 'status'} onPress={() => void paymentAction('status')} />
          </Card>
        </Rise>
      )}

      {!!tracking.otp && !tracking.cancelled && (
        <Rise index={1}>
          <Card title={tracking.otpType === 'pickup' ? 'Pickup code' : 'Delivery code'}>
            <AppText variant="display" color={Colors.brand} style={{ letterSpacing: 8 }} selectable>{tracking.otp}</AppText>
            <AppText variant="small">Share this code with the rider at your door to confirm the {tracking.otpType}.</AppText>
          </Card>
        </Rise>
      )}

      <Rise index={2}>
        <Card title="Progress">
          <ProgressBar order={data} />
          {!tracking.cancelled && !!tracking.stage && (
            <View style={{ marginTop: Spacing.sm }}>
              {TRACKING_STAGES.map((stage: { id: string; label: string }, index: number) => {
                const done = tracking.delivered || index < tracking.index;
                const current = !tracking.delivered && index === tracking.index;
                return (
                  <View key={stage.id} style={styles.stage} accessibilityLabel={`${stageLabel(stage)}${done ? ', completed' : current ? ', current step' : ''}`}>
                    <View style={styles.rail}>
                      <View style={styles.dotWrap}>
                        {current && <Pulse size={22} />}
                        <View style={[styles.dot, done && styles.dotDone, current && styles.dotCurrent]}>
                          {done ? <Check size={12} color={Colors.white} strokeWidth={3} /> : <AppText style={[styles.dotNumber, current && { color: Colors.white }]}>{index + 1}</AppText>}
                        </View>
                      </View>
                      {index < TRACKING_STAGES.length - 1 && <View style={[styles.connector, done && styles.connectorDone]} />}
                    </View>
                    <AppText variant={current ? 'heading' : 'body'} color={done || current ? Colors.slate[900] : Colors.slate[400]} style={{ paddingBottom: Spacing.md, paddingTop: 1 }}>
                      {stageLabel(stage)}
                    </AppText>
                  </View>
                );
              })}
            </View>
          )}
        </Card>
      </Rise>

      {!!tracking.rider && !tracking.cancelled && (
        <Rise index={3}>
          <Card title={tracking.pickup ? 'Pickup rider' : 'Delivery rider'}>
            <View style={styles.rider}>
              <View style={styles.riderIcon}><Bike size={20} color={Colors.teal[700]} /></View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{tracking.rider.name}</AppText>
                <AppText variant="small">{tracking.rider.phone || 'Contact through IndoDhobi support'}</AppText>
              </View>
              {!!tracking.rider.phone && (
                <PressableScale accessibilityRole="button" accessibilityLabel={`Call ${tracking.rider.name}`} onPress={() => void Linking.openURL(`tel:${tracking.rider!.phone}`)} style={styles.call}>
                  <Phone size={16} color={Colors.white} />
                  <AppText variant="bodyStrong" color={Colors.white}>Call</AppText>
                </PressableScale>
              )}
            </View>
          </Card>
        </Rise>
      )}

      <Rise index={3}>
        <Card title="Schedule">
          {data.pickupSchedule && <Row label="Pickup" value={`${dateLabel(data.pickupSchedule.date)}\n${data.pickupSchedule.timeSlot}`} />}
          {data.deliverySchedule && <Row label="Delivery" value={`${dateLabel(data.deliverySchedule.date)}\n${data.deliverySchedule.timeSlot}`} />}
          {address && (
            <View style={{ gap: 2 }}>
              <AppText variant="bodyStrong">Doorstep address</AppText>
              <AppText variant="small">{address.flatAndBuilding}, {address.streetAndLandmark}, {address.city} {address.pincode}</AppText>
              {!!address.contactPhone && <AppText variant="small">Contact: {address.contactPhone}</AppText>}
            </View>
          )}
          {codDue && (
            <View style={styles.hint}>
              <QrCode size={16} color="#b45309" />
              <AppText variant="small" color="#78350f" style={{ flex: 1 }}>Doorstep payment: pay our rider the exact amount in cash, or scan our official company QR code.</AppText>
            </View>
          )}
          {!!data.logistics?.bagTagId && (
            <View style={styles.tagRow}>
              <Tag size={15} color={Colors.teal[700]} />
              <AppText variant="small">Bag tag</AppText>
              <AppText variant="bodyStrong" selectable>{data.logistics.bagTagId}</AppText>
            </View>
          )}
          {!!data.logistics?.inspectionNotes && (
            <View style={styles.hint}>
              <AppText variant="small" color="#78350f" style={{ flex: 1 }}>Doorstep inspection notes: {data.logistics.inspectionNotes}</AppText>
            </View>
          )}
          {photos.length > 0 && (
            <View style={{ gap: Spacing.sm }}>
              <AppText variant="bodyStrong">Inspection photos ({photos.length})</AppText>
              <View style={styles.photos}>
                {photos.map((uri, index) => (
                  <Pressable key={index} accessibilityRole="imagebutton" accessibilityLabel={`Open inspection photo ${index + 1}`} onPress={() => void Linking.openURL(uri)} style={styles.photo}>
                    <Image source={uri} style={{ flex: 1 }} contentFit="cover" transition={200} />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {!!data.preferences?.specialInstructions && <AppText variant="small">Special notes: {data.preferences.specialInstructions}</AppText>}
        </Card>
      </Rise>

      <Rise index={4}>
        <Card title="Items">
          {data.items.map((item, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: Spacing.md }}>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{item.quantity} × {item.customDescription || item.garmentName || 'Garment'}</AppText>
                <AppText variant="small">{[orderServiceLabel(item), orderFinishLabel(item)].filter(Boolean).join(' · ')}</AppText>
              </View>
              {item.lineTotal !== undefined && <AppText variant="bodyStrong">{rupees(item.lineTotal)}</AppText>}
            </View>
          ))}
        </Card>
      </Rise>

      <Rise index={5}>
        <Card title="Bill">
          {totals.subtotal !== undefined && <Row label="Subtotal" value={rupees(totals.subtotal)} />}
          <Row label="Pickup and delivery" value={totals.pickupDeliveryFee ? rupees(totals.pickupDeliveryFee) : 'Free'} />
          {!!totals.expressSurcharge && <Row label="Express service" value={rupees(totals.expressSurcharge)} />}
          {!!totals.extraPreferenceFee && <Row label="Care preferences" value={rupees(totals.extraPreferenceFee)} />}
          {!!totals.discountAmount && <Row label={`Coupon ${totals.couponCode ?? ''}`} value={`−${rupees(totals.discountAmount)}`} />}
          <Row label={`GST${typeof gstRate === 'number' ? ` (${gstRate}%)` : ''}`} value={rupees(totals.taxAmount ?? 0)} />
          {totals.grandTotal !== undefined && <Row strong label="Total" value={rupees(totals.grandTotal)} />}
          <PaymentBadge order={data} />
        </Card>
      </Rise>

      {!!data.statusHistory?.length && (
        <Rise index={6}>
          <Card title="Status timeline">
            {data.statusHistory.map((entry, index) => (
              <View key={index} style={styles.history}>
                <View style={styles.historyDot} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.historyHead}>
                    <AppText variant="bodyStrong">{stageLabel(orderStage(entry.status), entry.status === 'CANCELLED')}</AppText>
                    <AppText variant="small">{stamp(entry.timestamp)}</AppText>
                  </View>
                  {!!entry.note && <AppText variant="small">{entry.note}</AppText>}
                </View>
              </View>
            ))}
          </Card>
        </Rise>
      )}

      <View style={{ gap: Spacing.md }}>
        <Button label="View or share invoice" variant="secondary" onPress={() => void Print.printAsync({ html: invoiceHtml(data) }).catch(() => {})} />
        <Button label="Book another wash" variant="secondary" onPress={() => { router.dismissAll(); router.navigate('/book'); }} />
        {CANCELLABLE.includes(data.orderStatus) && <Button label="Cancel order" variant="danger" loading={cancelling} onPress={cancel} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  celebration: { alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.xl, borderWidth: 1, borderColor: Colors.border },
  pill: { backgroundColor: Colors.teal[50], borderColor: Colors.teal[200], borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.md, paddingVertical: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  stage: { flexDirection: 'row', gap: Spacing.md },
  rail: { alignItems: 'center', width: 22 },
  dotWrap: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.slate[200], backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  dotNumber: { fontFamily: 'Inter_700Bold', fontSize: 10, lineHeight: 12, color: Colors.slate[400] },
  dotDone: { backgroundColor: Colors.teal[500], borderColor: Colors.teal[500] },
  dotCurrent: { backgroundColor: Colors.brand, borderColor: Colors.brand },
  connector: { flex: 1, width: 2, backgroundColor: Colors.slate[200] },
  connectorDone: { backgroundColor: Colors.teal[500] },
  rider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  riderIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.teal[50], alignItems: 'center', justifyContent: 'center' },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.teal[600], paddingHorizontal: Spacing.lg, height: 40, borderRadius: Radius.pill },
  hint: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start', backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  photo: { width: '31%', aspectRatio: 1, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Colors.slate[100] },
  history: { flexDirection: 'row', gap: Spacing.md },
  historyDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.teal[600], marginTop: 6, borderWidth: 2, borderColor: Colors.teal[100] },
  historyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
});
