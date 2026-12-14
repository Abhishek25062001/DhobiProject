import { router } from 'expo-router';
import { ArrowRight, CalendarDays, Check, Droplets, LayoutGrid, Shirt, ShoppingBag, Sparkles, Wind, X, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { FreeDeliveryMeter } from '@/components/basket-bar';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { priceOf } from '@/components/garment-sheet';
import { ManagedImage } from '@/components/managed-image';
import { PressableScale, Reveal, Rise, RollingNumber, Skeleton } from '@/components/motion';
import { Stepper } from '@/components/stepper';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useBasket, usePricedBasket } from '@/context/basket';
import { useCategories, useGarments, usePublicConfig } from '@/hooks/queries';
import { rupees, visibleSorted } from '@/lib/content';
import { haptic } from '@/lib/haptics';
import { calculateTotals } from '@/lib/shared';
import type { PublicConfig, Totals } from '@/lib/types';

type Care = NonNullable<PublicConfig['homeCareOptions']>[number];
type Copy = (key: string, fallback?: string) => string;

const CARE_ICONS: Record<string, LucideIcon> = { wash: Droplets, steam: Wind, dry: Sparkles, starch: Shirt };

// The care choices an admin has switched on, in the same way the website filters them.
function useCareOptions() {
  const config = usePublicConfig();
  return useMemo(() => {
    const data = config.data;
    if (!data) return [] as Care[];
    return (data.homeCareOptions ?? [])
      .filter(option => option.isActive !== false && data.serviceTypes.some(service => service.code === option.service && service.isActive !== false) && (option.ironing === 'NONE' || data.ironingTiers.some(tier => tier.code === option.ironing && tier.isActive !== false)))
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [config.data]);
}

// Home's "choose your care" and quick basket: pick a kind of care, tap garments in, see the estimate, book.
export function HomeBasket({ copy }: { copy: Copy }) {
  const config = usePublicConfig();
  const garments = useGarments();
  const categories = useCategories();
  const basket = useBasket();
  const priced = usePricedBasket();
  const options = useCareOptions();
  const [careId, setCareId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);

  const first = basket.lines[0];
  const care = options.find(option => option.id === careId) ?? options.find(option => option.service === first?.serviceType && option.ironing === first?.ironingType) ?? options[0] ?? null;
  const catalog = useMemo(() => (garments.data ?? []).filter(garment => garment.isActive !== false && !garment.isCustom).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name)), [garments.data]);
  const tabs = useMemo(() => visibleSorted(categories.data).filter(item => catalog.some(garment => garment.categoryId === item._id)).map(item => ({ value: item._id, label: item.shortName || item.name })), [categories.data, catalog]);
  const activeCategory = tabs.some(tab => tab.value === category) ? category : tabs[0]?.value ?? null;
  const visible = catalog.filter(garment => garment.categoryId === activeCategory).slice(0, 5);

  const totals: Totals | null = useMemo(() => {
    if (!config.data || priced.lines.length === 0 || priced.lines.some(line => !line.available)) return null;
    try {
      const input: any = {
        items: priced.lines.map(line => ({ unitPrice: line.unitPrice, quantity: line.quantity })),
        config: config.data,
        preferences: { detergentType: visibleSorted(config.data.detergentOptions)[0]?.code, packagingType: visibleSorted(config.data.packagingOptions)[0]?.code },
        isExpress: false,
        discountAmount: 0,
        couponCode: null,
      };
      return calculateTotals(input) as Totals;
    } catch {
      return null;
    }
  }, [config.data, priced.lines]);

  if (!config.data || !care) return null;
  const data = config.data;

  // Choosing a kind of care also moves the garments already in the basket to it, where they offer it.
  const chooseCare = (option: Care) => {
    setCareId(option.id ?? null);
    basket.replaceLines(
      priced.lines.map(line => {
        const price = line.customDescription ? null : priceOf(line.garment, data, option.service!, option.ironing!);
        const base = { key: line.key, garmentId: line.garmentId, quantity: line.quantity, customDescription: line.customDescription };
        return price === null ? { ...base, serviceType: line.serviceType, ironingType: line.ironingType, unitPrice: line.unitPrice } : { ...base, serviceType: option.service!, ironingType: option.ironing!, unitPrice: price };
      }),
    );
  };

  const careLabel = (service: string, finish: string) => {
    const match = (data.homeCareOptions ?? []).find(option => option.service === service && option.ironing === finish);
    if (match?.shortLabel) return match.shortLabel;
    const name = (list: 'serviceTypes' | 'ironingTiers', code: string) => { const found = data[list].find(item => item.code === code); return found?.shortName || found?.name || ''; };
    return [name('serviceTypes', service), finish !== 'NONE' ? name('ironingTiers', finish) : ''].filter(Boolean).join(' · ');
  };

  return (
    <View style={{ gap: Spacing.lg }}>
      <Rise style={{ gap: Spacing.sm }}>
        <View style={styles.cares} accessibilityRole="radiogroup" accessibilityLabel={copy('chooseCare', 'Choose your care')}>
          {options.map(option => {
            const selected = option.id === care.id;
            const Icon = CARE_ICONS[option.icon ?? option.id ?? ''] ?? Sparkles;
            return (
              <PressableScale key={option.id} accessibilityRole="radio" accessibilityState={{ selected }} feedback="select" onPress={() => chooseCare(option)} style={[styles.care, selected && styles.careSelected]}>
                {selected && <View style={styles.careCheck}><Check size={10} color={Colors.white} strokeWidth={3.5} /></View>}
                <Icon size={24} color={selected ? Colors.brand : Colors.slate[500]} />
                <AppText style={[styles.careLabel, selected && { color: Colors.brand }]} numberOfLines={1}>{option.label}</AppText>
              </PressableScale>
            );
          })}
        </View>
        <AppText variant="bodyStrong" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{care.description}</AppText>
      </Rise>

      <Rise index={1} style={styles.card}>
        <View style={styles.head}>
          <AppText variant="heading" accessibilityRole="header">{copy('basketHeading', 'Build your basket')}</AppText>
          <ShoppingBag size={19} color={Colors.brand} />
        </View>
        {tabs.length > 0 && <Chips value={activeCategory} onChange={setCategory} options={tabs} />}

        {garments.isPending || categories.isPending ? (
          <View style={styles.grid}>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} width="31%" height={150} radius={Radius.md} />)}</View>
        ) : garments.error ? (
          <View style={{ alignItems: 'center', gap: Spacing.sm }}>
            <AppText variant="bodyStrong">{copy('loadPricesError', 'We couldn’t load prices')}</AppText>
            <AppText variant="small">{copy('basketPreserved', 'Your basket is safe.')}</AppText>
            <Button label={copy('retry', 'Try again')} variant="secondary" onPress={() => { void garments.refetch(); void categories.refetch(); }} />
          </View>
        ) : (
          <View style={styles.grid}>
            {visible.map(garment => {
              const line = basket.lines.find(item => item.key === garment._id);
              const service = line?.serviceType ?? care.service!;
              const finish = line?.ironingType ?? care.ironing!;
              const price = priceOf(garment, data, service, finish);
              return (
                <View key={garment._id} style={[styles.tile, !!line && styles.tileSelected]} accessibilityLabel={`${garment.name}, ${price === null ? 'Unavailable' : `${rupees(price)} per piece`}`}>
                  <ManagedImage image={garment.primaryImage} size={56} style={{ borderRadius: Radius.md }} />
                  <AppText style={styles.tileName} numberOfLines={2}>{garment.shortName || garment.name}</AppText>
                  <AppText style={styles.tilePrice}>{price === null ? 'Unavailable' : `${rupees(price)} / pc`}</AppText>
                  {price !== null && (
                    <Stepper label={garment.shortName || garment.name} quantity={line?.quantity ?? 0} onChange={quantity => basket.setLine({ key: garment._id, garmentId: garment._id, quantity, serviceType: service, ironingType: finish, unitPrice: price })} />
                  )}
                </View>
              );
            })}
            <PressableScale accessibilityRole="link" onPress={() => router.navigate('/book')} style={[styles.tile, styles.more]}>
              <LayoutGrid size={26} color={Colors.brand} strokeWidth={1.6} />
              <AppText style={[styles.tileName, { color: Colors.brand }]}>{copy('moreItems', 'More items')}</AppText>
              <ArrowRight size={15} color={Colors.brand} />
            </PressableScale>
          </View>
        )}

        <View style={styles.head}>
          <AppText variant="bodyStrong">{copy('yourBasket', 'Your basket')}</AppText>
          <View style={{ flexDirection: 'row' }}>
            <RollingNumber value={priced.pieces} style={styles.count} />
            <AppText style={styles.count}> {priced.pieces === 1 ? 'piece' : 'pieces'}</AppText>
          </View>
        </View>
        {priced.lines.length === 0 ? (
          <View style={styles.empty}>
            <ShoppingBag size={22} color={Colors.slate[300]} strokeWidth={1.5} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{copy('emptyBasket', 'Your basket is empty')}</AppText>
              <AppText variant="small">{copy('emptyBasketHelp', 'Tap + on a garment to start.')}</AppText>
            </View>
          </View>
        ) : (
          priced.lines.map(line => (
            <Reveal key={line.key} style={styles.line}>
              <ManagedImage image={line.garment.primaryImage} size={36} style={{ borderRadius: Radius.sm }} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong" numberOfLines={1}>{line.quantity} × {line.customDescription || line.garment.shortName || line.garment.name}</AppText>
                <AppText variant="small" color={line.available ? undefined : Colors.danger}>{line.available ? careLabel(line.serviceType, line.ironingType) : 'No longer available'}</AppText>
              </View>
              <AppText variant="bodyStrong">{line.available ? rupees(line.lineTotal) : '—'}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${line.customDescription || line.garment.name} from basket`} onPress={() => { haptic.tap(); basket.removeLine(line.key); }} hitSlop={10} style={styles.remove}>
                <X size={13} color={Colors.slate[600]} />
              </Pressable>
            </Reveal>
          ))
        )}

        {priced.pieces > 0 && <FreeDeliveryMeter subtotal={priced.subtotal} />}

        <View style={styles.estimate}>
          <View style={styles.row}><AppText variant="small">{copy('subtotal', 'Subtotal')}</AppText><AppText variant="small" color={Colors.slate[800]}>{rupees(priced.subtotal)}</AppText></View>
          <View style={styles.row}><AppText variant="small">{copy('deliveryFee', 'Pickup and delivery')}</AppText><AppText variant="small" color={totals && !totals.pickupDeliveryFee ? Colors.teal[700] : Colors.slate[800]}>{totals ? (totals.pickupDeliveryFee ? rupees(totals.pickupDeliveryFee) : copy('free', 'Free')) : '—'}</AppText></View>
          {!!totals?.extraPreferenceFee && <View style={styles.row}><AppText variant="small">{copy('careExtras', 'Care extras')}</AppText><AppText variant="small" color={Colors.slate[800]}>{rupees(totals.extraPreferenceFee)}</AppText></View>}
          <View style={styles.row}><AppText variant="small">{copy('gst', 'GST')} ({data.gstPercentage}%)</AppText><AppText variant="small" color={Colors.slate[800]}>{totals ? rupees(totals.taxAmount) : '—'}</AppText></View>
          <View style={[styles.row, styles.total]}>
            <AppText variant="heading">{copy('estimatedTotal', 'Estimated total')}</AppText>
            {totals ? <RollingNumber value={totals.grandTotal} format={rupees} style={styles.totalValue} /> : <AppText style={styles.totalValue}>—</AppText>}
          </View>
        </View>

        <Button label={copy('bookPickup', 'Book pickup')} disabled={priced.pieces === 0} onPress={() => router.push('/checkout')} />
        <View style={styles.note}>
          <CalendarDays size={15} color={Colors.slate[500]} />
          <AppText variant="small" style={{ flex: 1 }}>{copy('bookingNote', 'Choose your pickup and delivery time at the next step.')}</AppText>
        </View>
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  cares: { flexDirection: 'row', gap: Spacing.sm },
  care: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: Spacing.md, paddingHorizontal: 4, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  careSelected: { borderColor: Colors.brand, backgroundColor: Colors.primary[50] },
  careCheck: { position: 'absolute', top: 6, right: 6, width: 16, height: 16, borderRadius: 8, backgroundColor: Colors.brand, alignItems: 'center', justifyContent: 'center' },
  careLabel: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, color: Colors.slate[700] },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, borderWidth: 1, borderColor: Colors.border, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: '3.5%', rowGap: Spacing.md },
  tile: { width: '31%', alignItems: 'center', gap: 4, paddingVertical: Spacing.md, paddingHorizontal: 4, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.slate[50] },
  tileSelected: { borderColor: Colors.primary[300], backgroundColor: Colors.primary[50] },
  tileName: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 15, color: Colors.slate[900], textAlign: 'center', minHeight: 30 },
  tilePrice: { fontFamily: Fonts.medium, fontSize: 11, lineHeight: 15, color: Colors.textMuted, marginBottom: 2 },
  more: { justifyContent: 'center', borderStyle: 'dashed', borderColor: Colors.primary[300], backgroundColor: Colors.primary[50] },
  count: { fontFamily: Fonts.medium, fontSize: 13, lineHeight: 18, color: Colors.textMuted },
  empty: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.slate[50] },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  remove: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.slate[100], alignItems: 'center', justifyContent: 'center' },
  estimate: { gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  total: { marginTop: 4 },
  totalValue: { fontFamily: Fonts.bold, fontSize: 18, lineHeight: 24, color: Colors.brand },
  note: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
