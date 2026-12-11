import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AddressForm, type AddressDraft } from '@/components/address-form';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Card, Field, Row } from '@/components/field';
import { LoadingState, Screen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useBasket, usePricedBasket } from '@/context/basket';
import { usePincodeCoverage, usePublicConfig, useSlotAvailability, useTimeSlots } from '@/hooks/queries';
import { api, ApiError } from '@/lib/api';
import { rupees, visibleSorted } from '@/lib/content';
import { dateLabel, deliveryAllowed, upcomingDates } from '@/lib/schedule';
import { calculateTotals } from '@/lib/shared';
import type { Order, Totals } from '@/lib/types';

type Quote = { quote: { pricingBreakdown: Totals }; fingerprint: string };

export default function CheckoutScreen() {
  const queryClient = useQueryClient();
  const { status, user, refreshUser } = useAuth();
  const basket = useBasket();
  const priced = usePricedBasket();
  const config = usePublicConfig();
  const slotTemplates = useTimeSlots();

  const [detergent, setDetergent] = useState<string | null>(null);
  const [packaging, setPackaging] = useState<string | null>(null);
  const [instructions, setInstructions] = useState('');
  const [isExpress, setIsExpress] = useState(false);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [newAddress, setNewAddress] = useState<AddressDraft | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [pickupDate, setPickupDate] = useState<string | null>(null);
  const [pickupSlot, setPickupSlot] = useState<string | null>(null);
  const [deliveryDate, setDeliveryDate] = useState<string | null>(null);
  const [deliverySlot, setDeliverySlot] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discountAmount: number; subtotal: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'COD'>('ONLINE');
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const attempt = useRef<{ intent: string; key: string } | null>(null);

  const dates = useMemo(() => upcomingDates(8), []);
  const detergents = useMemo(() => visibleSorted(config.data?.detergentOptions), [config.data]);
  const packagings = useMemo(() => visibleSorted(config.data?.packagingOptions), [config.data]);
  const detergentCode = detergent ?? detergents[0]?.code ?? null;
  const packagingCode = packaging ?? packagings[0]?.code ?? null;

  const addresses = user?.addresses ?? [];
  const savedAddress = addresses.find(item => item._id === addressId) ?? (newAddress ? null : addresses.find(item => item.isDefault) ?? addresses[0] ?? null);
  const pickupAddress = newAddress ?? savedAddress;
  const coverage = usePincodeCoverage(pickupAddress?.pincode ?? '');

  const pickupAvailability = useSlotAvailability(pickupDate, 'pickup');
  const deliveryAvailability = useSlotAvailability(deliveryDate, 'delivery');
  const template = (label: string | null) => slotTemplates.data?.find(slot => slot.label === label);
  const minimumHours = config.data ? (isExpress ? config.data.expressTurnaroundHours : config.data.minStandardTurnaroundHours) : 24;
  const pickupTemplate = template(pickupSlot);
  const deliveryFits = (date: string, label: string) => {
    const slot = template(label);
    return !!pickupDate && !!pickupTemplate && !!slot && deliveryAllowed({ date: pickupDate, slot: pickupTemplate }, { date, slot }, minimumHours);
  };

  // A changed pickup can make the chosen delivery too early; it then counts as not chosen.
  const chosenDeliverySlot = deliveryDate && deliverySlot && deliveryFits(deliveryDate, deliverySlot) ? deliverySlot : null;

  const unavailable = priced.lines.filter(line => !line.available);
  const discount = coupon && coupon.subtotal === priced.subtotal ? coupon.discountAmount : 0;
  const totals: Totals | null = useMemo(() => {
    if (!config.data || priced.lines.length === 0 || unavailable.length > 0) return null;
    try {
      const input: any = {
        items: priced.lines.map(line => ({ unitPrice: line.unitPrice, quantity: line.quantity })),
        config: config.data,
        preferences: { detergentType: detergentCode, packagingType: packagingCode },
        isExpress,
        discountAmount: discount,
        couponCode: discount ? coupon!.code : null,
      };
      return calculateTotals(input) as Totals;
    } catch {
      return null;
    }
  }, [config.data, priced.lines, unavailable.length, detergentCode, packagingCode, isExpress, discount, coupon]);

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setApplyingCoupon(true);
    setCouponError(null);
    try {
      const result = await api<{ code: string; discountAmount: number }>('/orders/validate-coupon', { method: 'POST', body: { code, subtotal: priced.subtotal } });
      setCoupon({ code: result.code, discountAmount: result.discountAmount, subtotal: priced.subtotal });
    } catch (reason) {
      setCoupon(null);
      setCouponError(reason instanceof Error ? reason.message : 'This coupon could not be applied.');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const missing = !pickupAddress
    ? 'Add a pickup address.'
    : coverage.data && !coverage.data.serviceable
      ? 'Pickup is not available for this pincode yet.'
      : !pickupDate || !pickupSlot
        ? 'Choose a pickup date and time.'
        : !deliveryDate || !chosenDeliverySlot
          ? 'Choose a delivery date and time.'
          : unavailable.length > 0
            ? 'Remove the unavailable items from your basket.'
            : null;

  const submit = async (payload: Record<string, unknown>, fingerprint: string) => {
    // The same booking keeps the same retry key, so a repeated tap or a retry after a
    // dropped connection can never create a second order.
    const intent = JSON.stringify(payload);
    if (attempt.current?.intent !== intent) attempt.current = { intent, key: Crypto.randomUUID() };
    const result = await api<{ order: Order; razorpay: unknown }>('/orders', { method: 'POST', body: { ...payload, quoteFingerprint: fingerprint, idempotencyKey: attempt.current.key } });
    basket.clear();
    void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    void refreshUser().catch(() => {});
    // Online orders continue to Razorpay. If the session could not be prepared, the saved order offers "Pay now".
    router.replace(paymentMethod === 'ONLINE' && result.razorpay ? `/pay/${result.order._id}` : `/order/${result.order._id}`);
  };

  const placeOrder = async () => {
    if (missing || !totals || !pickupAddress || placing) return;
    setPlacing(true);
    setError(null);
    const addressFields = pickupAddress;
    const payload = {
      items: priced.lines.map(line => ({ garmentId: line.garmentId, quantity: line.quantity, serviceType: line.serviceType, ironingType: line.ironingType, customDescription: line.customDescription ?? '', isCustomItem: !!line.garment.isCustom })),
      preferences: { detergentType: detergentCode, packagingType: packagingCode, specialInstructions: instructions.trim() },
      isExpress,
      couponCode: discount ? coupon!.code : null,
      pickupSchedule: { date: pickupDate, timeSlot: pickupSlot },
      deliverySchedule: { date: deliveryDate, timeSlot: chosenDeliverySlot },
      pickupAddress: {
        flatAndBuilding: addressFields.flatAndBuilding,
        streetAndLandmark: addressFields.streetAndLandmark,
        city: addressFields.city,
        pincode: addressFields.pincode,
        contactPhone: addressFields.contactPhone || user?.phone || '',
      },
      paymentMethod,
      ...(paymentMethod === 'ONLINE' ? { onlineSubMethod: 'RAZORPAY_CHECKOUT' } : {}),
      addressBook: newAddress
        ? { save: true, label: newAddress.label, isDefault: addresses.length === 0 }
        : { save: false, label: savedAddress?.label ?? 'Home', isDefault: false, addressId: savedAddress?._id },
    };
    try {
      const { addressBook, ...quoted } = payload;
      const preview = await api<Quote>('/orders/quote', { method: 'POST', body: quoted });
      const serverTotal = preview.quote.pricingBreakdown.grandTotal;
      if (serverTotal !== totals.grandTotal) {
        // Rates changed since the basket was built: the customer confirms the server's figure first.
        setPlacing(false);
        Alert.alert('Total updated', `Current rates make this order ${rupees(serverTotal)} instead of ${rupees(totals.grandTotal)}.`, [
          { text: 'Review basket', style: 'cancel', onPress: () => void queryClient.invalidateQueries() },
          {
            text: `Place order for ${rupees(serverTotal)}`,
            onPress: () => {
              setPlacing(true);
              submit(payload, preview.fingerprint)
                .catch(reason => setError(reason instanceof Error ? reason.message : 'The order could not be placed.'))
                .finally(() => setPlacing(false));
            },
          },
        ]);
        return;
      }
      await submit(payload, preview.fingerprint);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The order could not be placed.');
      if (reason instanceof ApiError && reason.status === 400) {
        void pickupAvailability.refetch();
        void deliveryAvailability.refetch();
      }
    } finally {
      setPlacing(false);
    }
  };

  if (status === 'loading' || !priced.ready || !config.data) return <Screen stack><LoadingState label="Preparing checkout" /></Screen>;

  if (priced.lines.length === 0) {
    return (
      <Screen stack>
        <Card title="Your basket is empty">
          <AppText variant="small">Add garments to book a pickup.</AppText>
          <Button label="Browse services" onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  if (status === 'signedOut') {
    return (
      <Screen stack>
        <Card title="Sign in to book">
          <AppText variant="small">Your basket is saved. Sign in or create an account to schedule the pickup.</AppText>
          <Button label="Sign in" onPress={() => router.navigate('/account')} />
          <Button label="Create account" variant="secondary" onPress={() => router.push('/register')} />
        </Card>
      </Screen>
    );
  }

  const paymentConfig = config.data.companyPaymentConfig;
  const codAllowed = !(paymentConfig?.allowCashOnDelivery === false && paymentConfig?.allowCompanyQrOnDelivery === false);

  const paymentOptions: { value: 'ONLINE' | 'COD'; title: string; detail: string }[] = [
    { value: 'ONLINE', title: 'Pay online now', detail: 'UPI, cards, net banking and wallets through Razorpay.' },
    ...(codAllowed ? [{ value: 'COD' as const, title: 'Pay on delivery', detail: 'Cash or UPI when your clothes are delivered.' }] : []),
  ];

  const serviceLabel = (code: string) => {
    const option = config.data.serviceTypes.find(item => item.code === code);
    return option?.shortName || option?.name || code;
  };

  const slotOptions = (availability: typeof pickupAvailability, allowed: (label: string) => boolean) =>
    (availability.data ?? []).map(slot => ({
      value: slot.slot,
      label: slot.slot,
      hint: slot.isPast ? 'Passed' : slot.remainingCapacity <= 0 ? 'Full' : !allowed(slot.slot) ? 'Too soon' : undefined,
      disabled: !slot.isAvailable || !allowed(slot.slot),
    }));

  return (
    <Screen stack>
      <Card title="Your basket">
        {priced.lines.map(line => (
          <View key={line.key} style={styles.line}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{line.customDescription || line.garment.name}</AppText>
              <AppText variant="small" color={line.available ? undefined : Colors.danger}>
                {line.available
                  ? `${line.customDescription ? 'Special item · ' : ''}${serviceLabel(line.serviceType)} · ${rupees(line.unitPrice)} each`
                  : 'No longer available with this service'}
              </AppText>
            </View>
            <Stepper label={line.garment.shortName || line.garment.name} quantity={line.quantity} onChange={quantity => basket.setLine({ ...line, quantity })} />
            <AppText variant="bodyStrong" style={{ minWidth: 56, textAlign: 'right' }}>{line.available ? rupees(line.lineTotal) : '—'}</AppText>
          </View>
        ))}
      </Card>

      <Card title="Care preferences">
        <AppText variant="small">Detergent</AppText>
        <Chips wrap value={detergentCode} onChange={setDetergent} options={detergents.map(option => ({ value: option.code, label: option.name, hint: option.extraPricePerOrder ? `+${rupees(option.extraPricePerOrder)}` : undefined }))} />
        <AppText variant="small">Packaging</AppText>
        <Chips wrap value={packagingCode} onChange={setPackaging} options={packagings.map(option => ({ value: option.code, label: option.name, hint: option.extraPricePerOrder ? `+${rupees(option.extraPricePerOrder)}` : undefined }))} />
        <Field label="Special instructions (optional)" value={instructions} onChangeText={setInstructions} multiline maxLength={2000} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong">Express service</AppText>
            <AppText variant="small">Ready in {config.data.expressTurnaroundHours} hours · +{rupees(config.data.expressSurcharge)}</AppText>
          </View>
          <Switch value={isExpress} onValueChange={setIsExpress} trackColor={{ true: Colors.brand }} accessibilityLabel="Express service" />
        </View>
      </Card>

      <Card title="Pickup address">
        {addresses.map(address => {
          const selected = !newAddress && savedAddress?._id === address._id;
          return (
            <Pressable
              key={address._id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => { setNewAddress(null); setAddingAddress(false); setAddressId(address._id); }}
              style={[styles.address, selected && styles.addressSelected]}>
              <AppText variant="bodyStrong">{address.label}</AppText>
              <AppText variant="small">{address.flatAndBuilding}, {address.streetAndLandmark}, {address.city} {address.pincode}</AppText>
            </Pressable>
          );
        })}
        {newAddress && (
          <View style={[styles.address, styles.addressSelected]}>
            <AppText variant="bodyStrong">{newAddress.label} · new</AppText>
            <AppText variant="small">{newAddress.flatAndBuilding}, {newAddress.streetAndLandmark}, {newAddress.city} {newAddress.pincode}</AppText>
          </View>
        )}
        {coverage.data && pickupAddress && (
          <AppText variant="small" color={coverage.data.serviceable ? Colors.teal[700] : Colors.danger}>
            {coverage.data.serviceable ? `Pickup available · ${coverage.data.area?.shortName || coverage.data.area?.name}` : 'Pickup is not available for this pincode yet.'}
          </AppText>
        )}
        {addingAddress || (addresses.length === 0 && !newAddress) ? (
          <AddressForm initialPhone={user?.phone} submitLabel="Use this address" onSubmit={address => { setNewAddress(address); setAddingAddress(false); }} />
        ) : (
          <Button label="Use a different address" variant="secondary" onPress={() => setAddingAddress(true)} />
        )}
      </Card>

      <Card title="Pickup">
        <Chips value={pickupDate} onChange={date => { setPickupDate(date); setPickupSlot(null); }} options={dates.slice(0, 7).map(date => ({ value: date, label: dateLabel(date) }))} />
        {pickupDate && (pickupAvailability.isPending ? <LoadingState label="Checking slots" /> : <Chips wrap value={pickupSlot} onChange={setPickupSlot} options={slotOptions(pickupAvailability, () => true)} />)}
      </Card>

      <Card title="Delivery">
        {!pickupSlot ? (
          <AppText variant="small">Choose a pickup time first.</AppText>
        ) : (
          <>
            <AppText variant="small">At least {minimumHours} hours after pickup.</AppText>
            <Chips value={deliveryDate} onChange={date => { setDeliveryDate(date); setDeliverySlot(null); }} options={dates.filter(date => date >= pickupDate!).map(date => ({ value: date, label: dateLabel(date) }))} />
            {deliveryDate && (deliveryAvailability.isPending ? <LoadingState label="Checking slots" /> : <Chips wrap value={chosenDeliverySlot} onChange={setDeliverySlot} options={slotOptions(deliveryAvailability, label => deliveryFits(deliveryDate, label))} />)}
          </>
        )}
      </Card>

      <Card title="Coupon">
        <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field label="Coupon code" value={couponInput} onChangeText={setCouponInput} autoCapitalize="characters" autoCorrect={false} />
          </View>
          <Button label="Apply" variant="secondary" loading={applyingCoupon} onPress={applyCoupon} />
        </View>
        {discount > 0 && <AppText variant="small" color={Colors.teal[700]}>{coupon!.code} applied · you save {rupees(discount)}</AppText>}
        {!!couponError && <AppText variant="small" color={Colors.danger}>{couponError}</AppText>}
      </Card>

      <Card title="Payment">
        {paymentOptions.map(option => {
          const selected = paymentMethod === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setPaymentMethod(option.value)}
              style={[styles.address, selected && styles.addressSelected]}>
              <AppText variant="bodyStrong">{option.title}</AppText>
              <AppText variant="small">{option.detail}</AppText>
            </Pressable>
          );
        })}
      </Card>

      {totals && (
        <Card title="Bill summary">
          <Row label={`Subtotal (${totals.itemCount} ${totals.itemCount === 1 ? 'piece' : 'pieces'})`} value={rupees(totals.subtotal)} />
          <Row label="Pickup and delivery" value={totals.pickupDeliveryFee ? rupees(totals.pickupDeliveryFee) : 'Free'} />
          {totals.expressSurcharge > 0 && <Row label="Express service" value={rupees(totals.expressSurcharge)} />}
          {totals.extraPreferenceFee > 0 && <Row label="Care preferences" value={rupees(totals.extraPreferenceFee)} />}
          {totals.discountAmount > 0 && <Row label={`Coupon ${totals.couponCode ?? ''}`} value={`−${rupees(totals.discountAmount)}`} />}
          {totals.taxAmount > 0 && <Row label={`GST (${config.data.gstPercentage}%)`} value={rupees(totals.taxAmount)} />}
          <View style={styles.divider} />
          <Row strong label="Total" value={rupees(totals.grandTotal)} />
          {totals.amountNeededForFreeDelivery > 0 && <AppText variant="small">Add {rupees(totals.amountNeededForFreeDelivery)} more for free pickup and delivery.</AppText>}
        </Card>
      )}

      <View style={{ gap: Spacing.sm }}>
        {!!(error || missing) && <AppText variant="small" color={error ? Colors.danger : Colors.textMuted} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{error || missing}</AppText>}
        <Button label={totals ? `${paymentMethod === 'ONLINE' ? 'Pay' : 'Place order ·'} ${rupees(totals.grandTotal)}` : 'Place order'} disabled={!!missing || !totals} loading={placing} onPress={placeOrder} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  address: { borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, gap: 2 },
  addressSelected: { borderColor: Colors.brand, backgroundColor: Colors.primary[50] },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.border },
});
