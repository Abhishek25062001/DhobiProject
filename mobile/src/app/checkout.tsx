import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { BadgePercent, Check, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddressForm, CoverageLine } from '@/components/address-form';
import { AppText } from '@/components/app-text';
import { FreeDeliveryMeter } from '@/components/basket-bar';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Card, Field, Row } from '@/components/field';
import { ManagedImage } from '@/components/managed-image';
import { PressableScale, Reveal, Rise, RollingNumber } from '@/components/motion';
import { LoadingState, Screen, SkeletonCards } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useBasket, usePricedBasket } from '@/context/basket';
import { useCoupons, usePincodeCoverage, usePublicConfig, useSlotAvailability, useTimeSlots } from '@/hooks/queries';
import { api, ApiError } from '@/lib/api';
import { useCheckoutDraft, type DraftAddress } from '@/lib/checkout-draft';
import { rupees, visibleSorted } from '@/lib/content';
import { haptic } from '@/lib/haptics';
import { addDays, dateLabel, deliveryAllowed, upcomingDates } from '@/lib/schedule';
import { calculateTotals, couponQuote, pricingRulesSignature, validPreferences } from '@/lib/shared';
import type { Address, Coupon, Option, Order, Totals } from '@/lib/types';

type Quote = { quote: { pricingBreakdown: Totals }; fingerprint: string };

function OptionCard({ option, selected, onPress }: { option: Option; selected: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="radio" accessibilityState={{ selected }} feedback="select" scaleTo={0.98} onPress={onPress} style={[styles.option, selected && styles.optionSelected]}>
      <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <Check size={12} color={Colors.white} strokeWidth={3} />}</View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{option.name}</AppText>
        {!!option.description && <AppText variant="small">{option.description}</AppText>}
      </View>
      {!!option.extraPricePerOrder && <View style={styles.plus}><AppText variant="small" color={Colors.brand} style={{ fontFamily: Fonts.bold }}>+{rupees(option.extraPricePerOrder)}</AppText></View>}
    </PressableScale>
  );
}

function Checkbox({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value, disabled }} disabled={disabled} onPress={() => { haptic.select(); onChange(!value); }} style={[styles.checkRow, disabled && { opacity: 0.5 }]} hitSlop={6}>
      <View style={[styles.checkbox, value && styles.checkboxOn]}>{value && <Check size={13} color={Colors.white} strokeWidth={3} />}</View>
      <AppText variant="body" style={{ flex: 1 }}>{label}</AppText>
    </Pressable>
  );
}

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { status, user, refreshUser } = useAuth();
  const basket = useBasket();
  const priced = usePricedBasket();
  const config = usePublicConfig();
  const slotTemplates = useTimeSlots();
  const offers = useCoupons();
  const { draft, update, clear: clearDraft, ready: draftReady } = useCheckoutDraft();

  const [editingAddress, setEditingAddress] = useState<'new' | 'edit' | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState<string | null>(null);
  const [offersOpen, setOffersOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const attempt = useRef<{ intent: string; key: string } | null>(null);
  const signedIn = status === 'signedIn';

  const dates = useMemo(() => upcomingDates(14), []);
  const detergents = useMemo(() => visibleSorted(config.data?.detergentOptions), [config.data]);
  const packagings = useMemo(() => visibleSorted(config.data?.packagingOptions), [config.data]);
  const detergentCode = detergents.find(option => option.code === draft.detergent)?.code ?? detergents[0]?.code ?? null;
  const packagingCode = packagings.find(option => option.code === draft.packaging)?.code ?? packagings[0]?.code ?? null;
  const isExpress = draft.isExpress;

  // Address: a typed address (guest, new, or a saved one edited for this order) wins; otherwise the chosen or default saved address.
  const addresses: Address[] = useMemo(() => user?.addresses ?? [], [user]);
  const typed: DraftAddress | null = draft.customAddress && (draft.customAddress.ownerId === null || draft.customAddress.ownerId === (user?._id ?? null)) ? draft.customAddress : null;
  const savedAddress = typed ? null : addresses.find(item => item._id === draft.addressId) ?? addresses.find(item => item.isDefault) ?? addresses[0] ?? null;
  const pickupAddress = typed ?? savedAddress;
  const coverage = usePincodeCoverage(pickupAddress?.pincode ?? '');

  // Schedule. Dates default like the website: pickup tomorrow, delivery two days later.
  const pickupDate = draft.pickupDate && dates.includes(draft.pickupDate) ? draft.pickupDate : dates[1];
  const deliveryDates = useMemo(() => Array.from({ length: 14 }, (_, offset) => addDays(pickupDate, offset + 1)), [pickupDate]);
  const deliveryDate = draft.deliveryDate && deliveryDates.includes(draft.deliveryDate) ? draft.deliveryDate : deliveryDates[1];
  const pickupAvailability = useSlotAvailability(pickupDate, 'pickup');
  const deliveryAvailability = useSlotAvailability(deliveryDate, 'delivery');
  const template = (label: string | null) => slotTemplates.data?.find(slot => slot.label === label);
  const minimumHours = config.data ? (isExpress ? config.data.expressTurnaroundHours : config.data.minStandardTurnaroundHours) : 24;
  const pickupOpen = (label: string) => pickupAvailability.data?.find(slot => slot.slot === label)?.isAvailable ?? false;
  const pickupSlot = draft.pickupSlot && template(draft.pickupSlot) && (pickupAvailability.data ? pickupOpen(draft.pickupSlot) : true) ? draft.pickupSlot : null;
  const pickupTemplate = template(pickupSlot);
  const deliveryFits = (date: string, label: string) => {
    const slot = template(label);
    return !!pickupTemplate && !!slot && deliveryAllowed({ date: pickupDate, slot: pickupTemplate }, { date, slot }, minimumHours);
  };
  // A changed pickup or express choice can make the chosen delivery too early; it then counts as not chosen.
  const deliverySlot = draft.deliverySlot && deliveryFits(deliveryDate, draft.deliverySlot) ? draft.deliverySlot : null;

  // Basket review: lines that are no longer offered, and rates or rules that changed since the customer last saw them.
  const unavailable = priced.lines.filter(line => !line.available);
  const repriced = priced.lines.filter(line => line.previousUnitPrice !== undefined);
  const rules: string = config.data ? pricingRulesSignature(config.data) : '';
  const rulesChanged = !!draft.rulesSignature && !!rules && draft.rulesSignature !== rules;
  const needsReview = repriced.length > 0 || rulesChanged;
  useEffect(() => {
    if (draftReady && rules && !draft.rulesSignature) update({ rulesSignature: rules });
  }, [draftReady, rules, draft.rulesSignature, update]);

  // Coupon. A public offer is re-priced as the basket changes; a private code is checked again by the server.
  const offer = draft.coupon ? (offers.data ?? []).find(item => item.code === draft.coupon!.code) : undefined;
  const offerQuote: { valid: boolean; discountAmount: number; message?: string } | null = offer ? couponQuote(offer, priced.subtotal) : null;
  const couponStale = !!draft.coupon && !offer && draft.coupon.subtotal !== priced.subtotal;
  const couponInvalid = !!draft.coupon && ((offerQuote && !offerQuote.valid) || couponStale);
  const discount = !draft.coupon || couponInvalid ? 0 : offerQuote ? offerQuote.discountAmount : draft.coupon.discountAmount;

  const totals: Totals | null = useMemo(() => {
    if (!config.data || priced.lines.length === 0 || unavailable.length > 0) return null;
    try {
      const input: any = {
        items: priced.lines.map(line => ({ unitPrice: line.unitPrice, quantity: line.quantity })),
        config: config.data,
        preferences: { detergentType: detergentCode, packagingType: packagingCode },
        isExpress,
        discountAmount: discount,
        couponCode: discount ? draft.coupon!.code : null,
      };
      return calculateTotals(input) as Totals;
    } catch {
      return null;
    }
  }, [config.data, priced.lines, unavailable.length, detergentCode, packagingCode, isExpress, discount, draft.coupon]);

  const applyCoupon = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    if (!signedIn) {
      setCouponError('Sign in to use a coupon.');
      return;
    }
    setApplyingCoupon(code);
    setCouponError(null);
    try {
      const result = await api<{ code: string; discountAmount: number; description?: string }>('/orders/validate-coupon', { method: 'POST', body: { code, subtotal: priced.subtotal } });
      update({ coupon: { code: result.code, discountAmount: result.discountAmount, subtotal: priced.subtotal, description: result.description } });
      setCouponInput('');
      setOffersOpen(false);
      haptic.success();
    } catch (reason) {
      haptic.warning();
      setCouponError(reason instanceof Error ? reason.message : 'This coupon could not be applied.');
    } finally {
      setApplyingCoupon(null);
    }
  };

  const preferencesValid = !!config.data && validPreferences({ detergentType: detergentCode, packagingType: packagingCode }, config.data);
  const paymentConfig = config.data?.companyPaymentConfig;
  const codAllowed = !(paymentConfig?.allowCashOnDelivery === false && paymentConfig?.allowCompanyQrOnDelivery === false);
  // Pay on delivery is the default, as on the website, whenever it is offered.
  const paymentMethod: 'ONLINE' | 'COD' = draft.paymentMethod === 'ONLINE' || !codAllowed ? 'ONLINE' : draft.paymentMethod ?? 'COD';

  const missing = unavailable.length > 0
    ? 'Remove the unavailable items from your basket.'
    : needsReview
      ? 'Review the updated prices in your basket.'
      : couponInvalid
        ? 'Remove the coupon that no longer applies.'
        : !preferencesValid
          ? 'Care options are unavailable right now. Please try again shortly.'
          : !pickupAddress
            ? 'Add a pickup address.'
            : coverage.isFetching && !coverage.data
              ? 'Checking pickup coverage…'
              : coverage.error || !coverage.data
                ? 'Pickup coverage could not be checked. Retry in the address section.'
                : !coverage.data.serviceable
                  ? 'Pickup is not available for this pincode yet.'
                  : !pickupSlot
                    ? 'Choose a pickup time.'
                    : !deliverySlot
                      ? 'Choose a delivery time.'
                      : null;

  const submit = async (payload: Record<string, unknown>, fingerprint: string) => {
    // The same booking keeps the same retry key, so a repeated tap or a retry after a
    // dropped connection can never create a second order.
    const intent = JSON.stringify(payload);
    if (attempt.current?.intent !== intent) attempt.current = { intent, key: Crypto.randomUUID() };
    const result = await api<{ order: Order; razorpay: unknown }>('/orders', { method: 'POST', body: { ...payload, quoteFingerprint: fingerprint, idempotencyKey: attempt.current.key } });
    basket.clear();
    clearDraft();
    haptic.success();
    void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    void refreshUser().catch(() => {});
    // Online orders continue to Razorpay. If the session could not be prepared, the saved order offers "Pay now".
    router.replace(paymentMethod === 'ONLINE' && result.razorpay ? `/pay/${result.order._id}?placed=1` : `/order/${result.order._id}?placed=1`);
  };

  const placeOrder = async () => {
    if (!signedIn) {
      router.push('/sign-in');
      return;
    }
    if (missing || !totals || !pickupAddress || placing) return;
    setPlacing(true);
    setError(null);
    const payload = {
      items: priced.lines.map(line => ({ garmentId: line.garmentId, quantity: line.quantity, serviceType: line.serviceType, ironingType: line.ironingType, customDescription: line.customDescription ?? '', isCustomItem: !!line.garment.isCustom })),
      preferences: { detergentType: detergentCode, packagingType: packagingCode, specialInstructions: draft.instructions.trim() },
      isExpress,
      couponCode: discount ? draft.coupon!.code : null,
      pickupSchedule: { date: pickupDate, timeSlot: pickupSlot },
      deliverySchedule: { date: deliveryDate, timeSlot: deliverySlot },
      pickupAddress: {
        flatAndBuilding: pickupAddress.flatAndBuilding,
        streetAndLandmark: pickupAddress.streetAndLandmark,
        city: pickupAddress.city,
        pincode: pickupAddress.pincode,
        contactPhone: pickupAddress.contactPhone || user?.phone || '',
      },
      paymentMethod,
      ...(paymentMethod === 'ONLINE' ? { onlineSubMethod: 'RAZORPAY_CHECKOUT' } : {}),
      // The address is stored in the address book only when the customer asked for that.
      addressBook: typed
        ? { save: typed.save, label: typed.label, isDefault: typed.save && (typed.makeDefault || addresses.length === 0), ...(typed.sourceId ? { addressId: typed.sourceId } : {}) }
        : { save: false, label: savedAddress?.label ?? 'Home', isDefault: false, addressId: savedAddress?._id },
    };
    try {
      // Slots fill up while the customer is choosing, so both are confirmed again just before booking.
      const [pickupNow, coverageNow] = await Promise.all([pickupAvailability.refetch(), coverage.refetch()]);
      if (pickupNow.data && !pickupNow.data.find(slot => slot.slot === pickupSlot)?.isAvailable) throw new Error('That pickup time has just filled up. Please choose another.');
      if (!coverageNow.data?.serviceable) throw new Error('Pickup is not available for this pincode yet.');
      const { addressBook, ...quoted } = payload;
      const preview = await api<Quote>('/orders/quote', { method: 'POST', body: quoted });
      const serverTotal = preview.quote.pricingBreakdown.grandTotal;
      if (serverTotal !== totals.grandTotal) {
        // Rates changed since the basket was built: the customer confirms the server's figure first.
        setPlacing(false);
        haptic.warning();
        Alert.alert('Updated booking quote', `Current rates make this order ${rupees(serverTotal)} instead of ${rupees(totals.grandTotal)}.`, [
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
      haptic.warning();
      setError(reason instanceof Error ? reason.message : 'The order could not be placed.');
      if (reason instanceof ApiError && [400, 409].includes(reason.status)) {
        void pickupAvailability.refetch();
        void deliveryAvailability.refetch();
        void queryClient.invalidateQueries({ queryKey: ['config'] });
        void queryClient.invalidateQueries({ queryKey: ['garments'] });
      }
    } finally {
      setPlacing(false);
    }
  };

  if (status === 'loading' || !priced.ready || !config.data || !draftReady) return <Screen stack><SkeletonCards count={4} label="Preparing checkout" /></Screen>;

  if (priced.lines.length === 0) {
    return (
      <Screen stack>
        <Rise>
          <Card title="Your basket is empty">
            <AppText variant="small">Add garments to book a pickup.</AppText>
            <Button label="Browse services" onPress={() => router.back()} />
          </Card>
        </Rise>
      </Screen>
    );
  }

  const optionName = (list: 'serviceTypes' | 'ironingTiers', code: string) => {
    const option = config.data[list].find(item => item.code === code);
    return option?.shortName || option?.name || '';
  };

  const slotOptions = (availability: typeof pickupAvailability, allowed: (label: string) => boolean) =>
    (availability.data ?? []).map(slot => ({
      value: slot.slot,
      label: slot.slot,
      hint: slot.isPast ? 'Passed' : slot.remainingCapacity <= 0 ? 'Slot full' : !allowed(slot.slot) ? 'Too soon' : `${slot.remainingCapacity} ${slot.remainingCapacity === 1 ? 'slot' : 'slots'} left`,
      disabled: !slot.isAvailable || !allowed(slot.slot),
    }));

  const slotPicker = (availability: typeof pickupAvailability, value: string | null, onChange: (label: string) => void, allowed: (label: string) => boolean) =>
    availability.isPending ? (
      <LoadingState label="Checking slots" />
    ) : availability.error ? (
      <View style={{ gap: Spacing.sm }}>
        <AppText variant="small" color={Colors.danger}>Time slots could not be loaded.</AppText>
        <Button label="Try again" variant="secondary" onPress={() => void availability.refetch()} />
      </View>
    ) : availability.data.length === 0 ? (
      <AppText variant="small">No time slots are available for this day. Please choose another date.</AppText>
    ) : (
      <Chips wrap value={value} onChange={onChange} options={slotOptions(availability, allowed)} />
    );

  const acknowledge = () => {
    haptic.select();
    basket.replaceLines(priced.lines.filter(line => line.available).map(line => ({ key: line.key, garmentId: line.garmentId, quantity: line.quantity, serviceType: line.serviceType, ironingType: line.ironingType, customDescription: line.customDescription, unitPrice: line.unitPrice })));
    update({ rulesSignature: rules });
  };

  const clearBasket = () =>
    Alert.alert('Clear your basket?', 'Every item will be removed.', [
      { text: 'Keep items', style: 'cancel' },
      { text: 'Clear basket', style: 'destructive', onPress: () => basket.clear() },
    ]);

  const offerList: Coupon[] = offers.data ?? [];
  const buttonLabel = !signedIn
    ? `Sign in to confirm order${totals ? ` (${rupees(totals.grandTotal)})` : ''}`
    : totals
      ? `${paymentMethod === 'ONLINE' ? 'Pay' : 'Place order ·'} ${rupees(totals.grandTotal)}`
      : 'Place order';

  const footer = (
    <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
      {!!(error || (signedIn && missing)) && (
        <AppText variant="small" color={error ? Colors.danger : Colors.textMuted} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{error || missing}</AppText>
      )}
      <View style={styles.footerRow}>
        {totals && (
          <View>
            <AppText variant="small">Total</AppText>
            <RollingNumber value={totals.grandTotal} format={rupees} style={styles.footerTotal} />
          </View>
        )}
        <Button style={{ flex: 1 }} label={buttonLabel} disabled={signedIn && (!!missing || !totals)} loading={placing} onPress={placeOrder} />
      </View>
    </View>
  );

  return (
    <Screen stack footer={footer}>
      {(needsReview || unavailable.length > 0) && (
        <Reveal style={styles.review}>
          <AppText variant="heading" color="#78350f">Review your updated laundry bag</AppText>
          {repriced.map(line => (
            <AppText key={line.key} variant="small" color="#78350f">
              {line.customDescription || line.garment.name}: {rupees(line.previousUnitPrice!)} → {rupees(line.unitPrice)} per piece
            </AppText>
          ))}
          {rulesChanged && <AppText variant="small" color="#78350f">Delivery, tax or care-option charges have changed since you last looked.</AppText>}
          {unavailable.map(line => (
            <View key={line.key} style={styles.reviewRow}>
              <AppText variant="small" color="#78350f" style={{ flex: 1 }}>{line.customDescription || line.garment.name}: this garment, service or finish is no longer available.</AppText>
              <Pressable accessibilityRole="button" onPress={() => basket.removeLine(line.key)} hitSlop={8}><AppText variant="bodyStrong" color={Colors.danger}>Remove</AppText></Pressable>
            </View>
          ))}
          {needsReview && totals && <Button label={`I’ve reviewed the updated total: ${rupees(totals.grandTotal)}`} variant="secondary" onPress={acknowledge} />}
        </Reveal>
      )}

      <Rise>
        <Card>
          <View style={styles.cardHead}>
            <AppText variant="heading">Your basket · {priced.pieces} {priced.pieces === 1 ? 'piece' : 'pieces'}</AppText>
            <Pressable accessibilityRole="button" onPress={clearBasket} hitSlop={8}><AppText variant="bodyStrong" color={Colors.danger}>Clear</AppText></Pressable>
          </View>
          {priced.lines.map(line => (
            <View key={line.key} style={styles.line}>
              <ManagedImage image={line.garment.primaryImage} size={44} style={{ borderRadius: Radius.sm }} />
              <View style={{ flex: 1, gap: 1 }}>
                <AppText variant="bodyStrong" numberOfLines={2}>{line.customDescription || line.garment.name}</AppText>
                <AppText variant="small" color={line.available ? undefined : Colors.danger}>
                  {line.available
                    ? `${[optionName('serviceTypes', line.serviceType), line.ironingType !== 'NONE' ? optionName('ironingTiers', line.ironingType) : ''].filter(Boolean).join(' · ')} · ${rupees(line.unitPrice)} each`
                    : 'No longer available'}
                </AppText>
                {!!line.customDescription && <AppText variant="small" color="#92400e">Estimated rate, confirmed at doorstep</AppText>}
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${line.customDescription || line.garment.name}`} onPress={() => { haptic.tap(); basket.removeLine(line.key); }} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
                  <AppText variant="small" color={Colors.danger}>Remove</AppText>
                </Pressable>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                {line.available && <Stepper label={line.garment.shortName || line.garment.name} quantity={line.quantity} onChange={quantity => basket.setLine({ key: line.key, garmentId: line.garmentId, quantity, serviceType: line.serviceType, ironingType: line.ironingType, customDescription: line.customDescription, unitPrice: line.previousUnitPrice ?? line.unitPrice })} />}
                <AppText variant="bodyStrong">{line.available ? rupees(line.lineTotal) : '—'}</AppText>
              </View>
            </View>
          ))}
          <FreeDeliveryMeter subtotal={priced.subtotal} />
        </Card>
      </Rise>

      <Rise index={1}>
        <Card title="Care preferences">
          <AppText variant="eyebrow">Detergent</AppText>
          {detergents.length === 0 ? <AppText variant="small">No detergent options are currently available.</AppText> : detergents.map(option => <OptionCard key={option.code} option={option} selected={detergentCode === option.code} onPress={() => update({ detergent: option.code })} />)}
          <AppText variant="eyebrow">Packaging</AppText>
          {packagings.length === 0 ? <AppText variant="small">No packaging options are currently available.</AppText> : packagings.map(option => <OptionCard key={option.code} option={option} selected={packagingCode === option.code} onPress={() => update({ packaging: option.code })} />)}
          <Field label="Special instructions (optional)" value={draft.instructions} onChangeText={value => update({ instructions: value })} multiline maxLength={2000} placeholder="For example: gentle wash for the silk saree, no starch on shirts" />
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">Express service</AppText>
              <AppText variant="small">Ready in {config.data.expressTurnaroundHours} hours · +{rupees(config.data.expressSurcharge)}</AppText>
            </View>
            <Switch value={isExpress} onValueChange={value => { haptic.select(); update({ isExpress: value }); }} trackColor={{ true: Colors.brand }} accessibilityLabel="Express service" />
          </View>
        </Card>
      </Rise>

      <Rise index={2}>
        <Card title="Pickup address">
          {addresses.map(address => {
            const selected = !typed && savedAddress?._id === address._id;
            return (
              <PressableScale key={address._id} accessibilityRole="radio" accessibilityState={{ selected }} feedback="select" scaleTo={0.98} onPress={() => { update({ customAddress: null, addressId: address._id }); setEditingAddress(null); }} style={[styles.option, selected && styles.optionSelected]}>
                <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <Check size={12} color={Colors.white} strokeWidth={3} />}</View>
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="bodyStrong">{address.label}{address.isDefault ? <AppText variant="small" color={Colors.teal[700]}>  Default</AppText> : null}</AppText>
                  <AppText variant="small">{address.flatAndBuilding}, {address.streetAndLandmark}, {address.city} {address.pincode}</AppText>
                  {!!address.contactPhone && <AppText variant="small">Contact: {address.contactPhone}</AppText>}
                </View>
              </PressableScale>
            );
          })}
          {typed && !editingAddress && (
            <View style={[styles.option, styles.optionSelected]}>
              <View style={[styles.radio, styles.radioSelected]}><Check size={12} color={Colors.white} strokeWidth={3} /></View>
              <View style={{ flex: 1, gap: 1 }}>
                <AppText variant="bodyStrong">{typed.label} · {typed.sourceId ? 'edited for this order' : 'new'}</AppText>
                <AppText variant="small">{typed.flatAndBuilding}, {typed.streetAndLandmark}, {typed.city} {typed.pincode}</AppText>
                {!!typed.contactPhone && <AppText variant="small">Contact: {typed.contactPhone}</AppText>}
              </View>
            </View>
          )}
          {!!pickupAddress && !editingAddress && <CoverageLine pincode={pickupAddress.pincode} />}

          {typed && !editingAddress && signedIn && (
            <View style={{ gap: Spacing.sm }}>
              <Checkbox label={typed.sourceId ? `Update my saved ${typed.label} address` : 'Save this address for future orders'} value={typed.save} onChange={save => update({ customAddress: { ...typed, save } })} />
              {typed.save && <Checkbox label="Use as my default address" value={typed.makeDefault || addresses.length === 0} disabled={addresses.length === 0} onChange={makeDefault => update({ customAddress: { ...typed, makeDefault } })} />}
              <AppText variant="small">{typed.save ? 'This address will be kept in your address book.' : 'This address will be used for this order only.'}</AppText>
            </View>
          )}

          {editingAddress || !pickupAddress ? (
            <Reveal style={{ gap: Spacing.md }}>
              <AddressForm
                key={editingAddress ?? 'first'}
                requireCoverage
                initial={editingAddress === 'edit' && pickupAddress ? { ...pickupAddress, label: (pickupAddress as Address).label ?? 'Home' } : { contactPhone: user?.phone ?? '' }}
                submitLabel="Use this address"
                onSubmit={address => {
                  const sourceId = editingAddress === 'edit' ? typed?.sourceId ?? savedAddress?._id : undefined;
                  update({ customAddress: { ...address, save: false, makeDefault: false, sourceId, ownerId: user?._id ?? null } });
                  setEditingAddress(null);
                }}
              />
              {!!pickupAddress && <Button label="Cancel" variant="secondary" onPress={() => setEditingAddress(null)} />}
            </Reveal>
          ) : (
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <Button style={{ flex: 1 }} label="Edit for this order" variant="secondary" onPress={() => setEditingAddress('edit')} />
              <Button style={{ flex: 1 }} label="Different address" variant="secondary" onPress={() => setEditingAddress('new')} />
            </View>
          )}
          {signedIn && addresses.length > 0 && (
            <Pressable accessibilityRole="link" onPress={() => router.push('/addresses')} hitSlop={8}><AppText variant="bodyStrong" color={Colors.brand}>Manage addresses →</AppText></Pressable>
          )}
        </Card>
      </Rise>

      <Rise index={3}>
        <Card title="Pickup">
          <Chips value={pickupDate} onChange={date => update({ pickupDate: date, pickupSlot: null, deliveryDate: null, deliverySlot: null })} options={dates.map(date => ({ value: date, label: dateLabel(date) }))} />
          {slotPicker(pickupAvailability, pickupSlot, label => update({ pickupSlot: label }), () => true)}
        </Card>
      </Rise>

      <Rise index={4}>
        <Card title="Delivery">
          {!pickupSlot ? (
            <AppText variant="small">Choose a pickup time first.</AppText>
          ) : (
            <>
              <AppText variant="small">At least {minimumHours} hours after pickup.</AppText>
              <Chips value={deliveryDate} onChange={date => update({ deliveryDate: date, deliverySlot: null })} options={deliveryDates.map(date => ({ value: date, label: dateLabel(date) }))} />
              {slotPicker(deliveryAvailability, deliverySlot, label => update({ deliverySlot: label }), label => deliveryFits(deliveryDate, label))}
            </>
          )}
        </Card>
      </Rise>

      <Rise index={5}>
        <Card title="Offers and coupons">
          {draft.coupon && (
            <Reveal style={[styles.applied, couponInvalid && styles.appliedBad]}>
              <BadgePercent size={20} color={couponInvalid ? Colors.danger : Colors.teal[700]} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong" color={couponInvalid ? '#9f1239' : Colors.teal[800]}>{draft.coupon.code}{couponInvalid ? ' no longer applies' : ` applied · you save ${rupees(discount)}`}</AppText>
                <AppText variant="small" color={couponInvalid ? '#9f1239' : Colors.teal[800]}>
                  {couponInvalid ? offerQuote?.message ?? 'Your basket changed. Apply the code again to check it.' : offer?.description ?? draft.coupon.description ?? ''}
                </AppText>
              </View>
              <Pressable accessibilityRole="button" onPress={() => { update({ coupon: null }); setCouponError(null); }} hitSlop={8}><AppText variant="bodyStrong" color={Colors.danger}>Remove</AppText></Pressable>
            </Reveal>
          )}
          {!signedIn ? (
            <AppText variant="small">Sign in to apply a coupon. Offers currently running are listed below.</AppText>
          ) : (
            <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Field label="Coupon code" value={couponInput} onChangeText={setCouponInput} autoCapitalize="characters" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => void applyCoupon(couponInput)} />
              </View>
              <Button label="Apply" variant="secondary" loading={!!applyingCoupon && applyingCoupon === couponInput.trim().toUpperCase()} onPress={() => void applyCoupon(couponInput)} />
            </View>
          )}
          {!!couponError && <Reveal><AppText variant="small" color={Colors.danger}>{couponError}</AppText></Reveal>}
          {offerList.length > 0 && (
            <>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: offersOpen }} onPress={() => { haptic.select(); setOffersOpen(open => !open); }} style={styles.offersToggle} hitSlop={6}>
                <AppText variant="bodyStrong" color={Colors.brand} style={{ flex: 1 }}>Available offers ({offerList.length})</AppText>
                {offersOpen ? <ChevronUp size={18} color={Colors.brand} /> : <ChevronDown size={18} color={Colors.brand} />}
              </Pressable>
              {offersOpen && offerList.map(item => {
                const unlocked = priced.subtotal >= item.minOrderSubtotal;
                return (
                  <Reveal key={item.code} style={styles.offer}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                        <View style={styles.offerCode}><AppText style={styles.offerCodeText}>{item.code}</AppText></View>
                        <AppText variant="bodyStrong" color={Colors.teal[700]}>{item.discountType === 'PERCENTAGE' ? `${item.discountValue}% OFF` : `${rupees(item.discountValue)} FLAT OFF`}</AppText>
                      </View>
                      {!!item.description && <AppText variant="small">{item.description}</AppText>}
                      <AppText variant="small">
                        Min order {rupees(item.minOrderSubtotal)}{item.maxDiscountAmount ? ` · up to ${rupees(item.maxDiscountAmount)} off` : ''}
                      </AppText>
                      <AppText variant="small" color={unlocked ? Colors.teal[700] : '#92400e'}>{unlocked ? 'Unlocked' : `Add ${rupees(Math.round((item.minOrderSubtotal - priced.subtotal) * 100) / 100)} more to unlock`}</AppText>
                    </View>
                    {signedIn && <Button label={draft.coupon?.code === item.code && !couponInvalid ? 'Applied' : 'Apply'} variant="secondary" disabled={!unlocked || (draft.coupon?.code === item.code && !couponInvalid)} loading={applyingCoupon === item.code} onPress={() => void applyCoupon(item.code)} />}
                  </Reveal>
                );
              })}
            </>
          )}
        </Card>
      </Rise>

      <Rise index={6}>
        <Card title="Payment">
          {codAllowed && (
            <PressableScale accessibilityRole="radio" accessibilityState={{ selected: paymentMethod === 'COD' }} feedback="select" scaleTo={0.98} onPress={() => update({ paymentMethod: 'COD' })} style={[styles.option, paymentMethod === 'COD' && styles.optionSelected]}>
              <View style={[styles.radio, paymentMethod === 'COD' && styles.radioSelected]}>{paymentMethod === 'COD' && <Check size={12} color={Colors.white} strokeWidth={3} />}</View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">Pay on delivery</AppText>
                <AppText variant="small">No upfront payment needed. Pay the rider in cash or scan our company QR when your clothes arrive.</AppText>
              </View>
            </PressableScale>
          )}
          <PressableScale accessibilityRole="radio" accessibilityState={{ selected: paymentMethod === 'ONLINE' }} feedback="select" scaleTo={0.98} onPress={() => update({ paymentMethod: 'ONLINE' })} style={[styles.option, paymentMethod === 'ONLINE' && styles.optionSelected]}>
            <View style={[styles.radio, paymentMethod === 'ONLINE' && styles.radioSelected]}>{paymentMethod === 'ONLINE' && <Check size={12} color={Colors.white} strokeWidth={3} />}</View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">Pay online now</AppText>
              <AppText variant="small">UPI, cards, net banking and wallets through Razorpay. Instant tax invoice, contactless delivery.</AppText>
            </View>
          </PressableScale>
          <View style={styles.assure}>
            <ShieldCheck size={16} color={Colors.teal[700]} />
            <AppText variant="small" style={{ flex: 1 }}>Nothing is charged until you confirm the order below.</AppText>
          </View>
        </Card>
      </Rise>

      {totals && (
        <Rise index={7}>
          <Card title="Bill summary">
            <Row label={`Subtotal (${totals.itemCount} ${totals.itemCount === 1 ? 'piece' : 'pieces'})`} value={rupees(totals.subtotal)} />
            <Row label="Pickup and delivery" value={totals.pickupDeliveryFee ? rupees(totals.pickupDeliveryFee) : 'Free'} />
            {totals.expressSurcharge > 0 && <Row label="Express service" value={rupees(totals.expressSurcharge)} />}
            {totals.extraPreferenceFee > 0 && <Row label="Care preferences" value={rupees(totals.extraPreferenceFee)} />}
            {totals.discountAmount > 0 && <Row label={`Coupon ${totals.couponCode ?? ''}`} value={`−${rupees(totals.discountAmount)}`} />}
            <Row label={`GST (${config.data.gstPercentage}%)`} value={rupees(totals.taxAmount)} />
            <View style={styles.divider} />
            <Row strong label="Total" value={rupees(totals.grandTotal)} />
          </Card>
        </Rise>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, backgroundColor: Colors.surface },
  optionSelected: { borderColor: Colors.brand, backgroundColor: Colors.primary[50] },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.slate[300], alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: Colors.brand, backgroundColor: Colors.brand },
  plus: { backgroundColor: Colors.white, borderRadius: Radius.pill, paddingHorizontal: Spacing.sm, paddingVertical: 2, borderWidth: 1, borderColor: Colors.primary[200] },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: Colors.slate[300], alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { borderColor: Colors.brand, backgroundColor: Colors.brand },
  review: { gap: Spacing.sm, backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.lg },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  applied: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.teal[50], borderColor: Colors.teal[200], borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  appliedBad: { backgroundColor: '#fff1f2', borderColor: '#fecdd3' },
  offersToggle: { flexDirection: 'row', alignItems: 'center' },
  offer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.teal[300], borderRadius: Radius.md, padding: Spacing.md },
  offerCode: { backgroundColor: Colors.slate[900], borderRadius: Radius.sm, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  offerCodeText: { fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16, color: Colors.white, letterSpacing: 0.6 },
  assure: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.border },
  footer: { backgroundColor: Colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, gap: Spacing.sm },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  footerTotal: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26, color: Colors.slate[900] },
});
