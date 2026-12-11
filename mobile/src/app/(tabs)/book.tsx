import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Chips } from '@/components/chips';
import { ManagedImage } from '@/components/managed-image';
import { Button } from '@/components/button';
import { Card, Field } from '@/components/field';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useBasket, usePricedBasket } from '@/context/basket';
import { useCategories, useGarments, usePublicConfig } from '@/hooks/queries';
import { rupees, visibleSorted } from '@/lib/content';
import { availableFinishes, availableServices, calculateItemUnitPrice, preferredFinish, selectionAvailable } from '@/lib/shared';

const NEEDS_FINISH = ['WASH_AND_IRON', 'IRON_ONLY'];

export default function BookScreen() {
  const insets = useSafeAreaInsets();
  const config = usePublicConfig();
  const garments = useGarments();
  const categories = useCategories();
  const basket = useBasket();
  const priced = usePricedBasket();
  const [category, setCategory] = useState('all');
  const [service, setService] = useState<string | null>(null);
  const [finish, setFinish] = useState<string | null>(null);
  const [customText, setCustomText] = useState('');
  const queries = [config, garments, categories];
  const refetchAll = () => queries.forEach(query => void query.refetch());

  const services = useMemo(() => visibleSorted(config.data?.serviceTypes), [config.data]);
  const activeService = service ?? services[0]?.code ?? null;
  const finishes = useMemo(
    () => (activeService && NEEDS_FINISH.includes(activeService) ? visibleSorted(config.data?.ironingTiers) : []),
    [config.data, activeService],
  );

  const rows = useMemo(() => {
    if (!garments.data || !config.data || !activeService) return [];
    return garments.data
      .filter(garment => garment.isActive !== false && !garment.isCustom && (category === 'all' || garment.categoryId === category))
      .filter(garment => availableServices(garment, config.data).some((option: { code: string }) => option.code === activeService))
      .map(garment => {
        const garmentFinish: string = preferredFinish(garment, config.data, activeService, finish ?? undefined);
        const finishName = availableFinishes(garment, config.data).find((option: { code: string }) => option.code === garmentFinish);
        return { garment, finish: garmentFinish, finishLabel: finishName?.shortName || finishName?.name || '', price: calculateItemUnitPrice(garment, activeService, garmentFinish) as number };
      })
      .sort((a, b) => (a.garment.sortOrder ?? 0) - (b.garment.sortOrder ?? 0) || a.garment.name.localeCompare(b.garment.name));
  }, [garments.data, config.data, activeService, finish, category]);

  const inBasket = (garmentId: string) => basket.lines.find(line => line.key === garmentId);

  // "Something not listed": the admin-managed custom garment, priced like any other but described by the customer.
  const custom = useMemo(() => {
    const template = garments.data?.find(garment => garment.isCustom && garment.isActive !== false);
    if (!template || !config.data || !activeService) return null;
    const templateFinish: string = preferredFinish(template, config.data, activeService, finish ?? undefined);
    if (!selectionAvailable(template, config.data, activeService, templateFinish)) return null;
    return { template, finish: templateFinish, price: calculateItemUnitPrice(template, activeService, templateFinish) as number };
  }, [garments.data, config.data, activeService, finish]);
  const customCount = basket.lines.filter(line => line.key !== line.garmentId).length;
  const addCustom = () => {
    if (!custom || !customText.trim()) return;
    basket.setLine({
      key: `custom_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      garmentId: custom.template._id,
      quantity: 1,
      serviceType: activeService!,
      ironingType: custom.finish,
      customDescription: customText.trim(),
    });
    setCustomText('');
  };
  const pending = queries.some(query => query.isPending);
  const failed = queries.find(query => query.error)?.error;

  const basketBar = priced.pieces > 0 && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Checkout, ${priced.pieces} pieces, ${rupees(priced.subtotal)}`}
      onPress={() => router.push('/checkout')}
      style={({ pressed }) => [styles.basketBar, { bottom: insets.bottom + 72 }, pressed && { opacity: 0.9 }]}>
      <View>
        <AppText style={styles.basketCount}>{priced.pieces} {priced.pieces === 1 ? 'piece' : 'pieces'}</AppText>
        <AppText style={styles.basketTotal}>{rupees(priced.subtotal)}</AppText>
      </View>
      <AppText style={styles.basketAction}>Checkout  →</AppText>
    </Pressable>
  );

  return (
    <Screen refreshing={queries.some(query => query.isRefetching)} onRefresh={refetchAll} footer={basketBar || undefined}>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">Book laundry</AppText>
        <AppText variant="title">Build your basket</AppText>
        {config.data && (
          <AppText variant="small">
            Free pickup and delivery from {rupees(config.data.freeDeliveryThreshold)}. Below that, {rupees(config.data.deliveryFee)}.
          </AppText>
        )}
      </View>

      {pending ? (
        <LoadingState label="Loading current rates" />
      ) : failed ? (
        <ErrorState message={failed.message} onRetry={refetchAll} />
      ) : (
        <>
          <View style={{ gap: Spacing.sm }}>
            <Chips value={activeService} onChange={setService} options={services.map(option => ({ value: option.code, label: option.shortName || option.name }))} />
            {finishes.length > 0 && (
              <Chips value={finish ?? finishes[0].code} onChange={setFinish} options={finishes.map(option => ({ value: option.code, label: option.shortName || option.name }))} />
            )}
            <Chips
              value={category}
              onChange={setCategory}
              options={[{ value: 'all', label: 'All' }, ...visibleSorted(categories.data).map(item => ({ value: item._id, label: item.shortName || item.name }))]}
            />
          </View>

          <View style={styles.list}>
            {rows.length === 0 ? (
              <AppText variant="small" style={{ padding: Spacing.lg, textAlign: 'center' }}>Nothing is available for this selection right now.</AppText>
            ) : (
              rows.map(({ garment, finish: garmentFinish, finishLabel, price }, index) => {
                const line = inBasket(garment._id);
                const otherSelection = line && (line.serviceType !== activeService || line.ironingType !== garmentFinish);
                return (
                  <View key={garment._id} style={[styles.row, index > 0 && styles.rowDivider]}>
                    <ManagedImage image={garment.primaryImage} size={52} style={{ borderRadius: Radius.md }} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyStrong">{garment.name}</AppText>
                      <AppText variant="small">
                        {rupees(price)}{finishLabel ? ` · ${finishLabel}` : ''}{otherSelection ? ' · in basket with another service' : ''}
                      </AppText>
                    </View>
                    <Stepper
                      label={garment.shortName || garment.name}
                      quantity={line?.quantity ?? 0}
                      onChange={quantity => basket.setLine({ key: garment._id, garmentId: garment._id, quantity, serviceType: activeService!, ironingType: garmentFinish })}
                    />
                  </View>
                );
              })
            )}
          </View>

          {custom && (
            <Card title="Something not listed?">
              <AppText variant="small">
                Describe the item and we will handle it as a special item at {rupees(custom.price)} with the service selected above.
                {customCount > 0 ? ` ${customCount} special ${customCount === 1 ? 'item is' : 'items are'} in your basket.` : ''}
              </AppText>
              <Field label="Describe the item" value={customText} onChangeText={setCustomText} maxLength={200} placeholder="For example: embroidered table runner" />
              <Button label="Add special item" variant="secondary" disabled={!customText.trim()} onPress={addCustom} />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  basketBar: { position: 'absolute', left: Spacing.lg, right: Spacing.lg, height: 58, borderRadius: Radius.lg, backgroundColor: Colors.brand, paddingHorizontal: Spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: Colors.brand, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  basketCount: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.primary[100] },
  basketTotal: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.white },
  basketAction: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.white },
});
