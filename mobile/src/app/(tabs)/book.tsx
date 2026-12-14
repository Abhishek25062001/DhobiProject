import { router } from 'expo-router';
import { ChevronDown, PenLine, Search, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BasketBar } from '@/components/basket-bar';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Assurances } from '@/components/content-sections';
import { defaultSelection, GarmentSheet, priceOf, type SheetResult } from '@/components/garment-sheet';
import { ManagedImage } from '@/components/managed-image';
import { PressableScale, Rise } from '@/components/motion';
import { ErrorState, Screen, SkeletonRows } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useBasket } from '@/context/basket';
import { useCategories, useGarments, usePageCopy, usePublicConfig } from '@/hooks/queries';
import { rupees, visibleSorted } from '@/lib/content';
import { customTemplate } from '@/lib/shared';
import type { Garment } from '@/lib/types';

export default function BookScreen() {
  const config = usePublicConfig();
  const garments = useGarments();
  const categories = useCategories();
  const copy = usePageCopy('book');
  const basket = useBasket();
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  // The service and finish picked for a garment before it is in the basket.
  const [picked, setPicked] = useState<Record<string, { service: string; finish: string }>>({});
  const [editing, setEditing] = useState<Garment | null>(null);
  const [addingCustom, setAddingCustom] = useState(false);
  const queries = [config, garments, categories];
  const refetchAll = () => queries.forEach(query => void query.refetch());

  const catalog = useMemo(
    () =>
      (garments.data ?? [])
        .filter(garment => garment.isActive !== false && !garment.isCustom)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name)),
    [garments.data],
  );
  const term = search.trim().toLowerCase();
  const matching = useMemo(() => (term ? catalog.filter(garment => garment.name.toLowerCase().includes(term)) : catalog), [catalog, term]);
  const rows = category === 'all' ? matching : matching.filter(garment => garment.categoryId === category);
  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: `All · ${matching.length}` },
      ...visibleSorted(categories.data).map(item => ({ value: item._id, label: `${item.shortName || item.name} · ${matching.filter(garment => garment.categoryId === item._id).length}` })),
    ],
    [categories.data, matching],
  );

  const template = garments.data && config.data ? (customTemplate(garments.data) as Garment | null) : null;
  const customAvailable = !!template && !!config.data && !!defaultSelection(template, config.data);
  const customCount = basket.lines.filter(line => line.key !== line.garmentId).reduce((sum, line) => sum + line.quantity, 0);

  const optionName = (list: 'serviceTypes' | 'ironingTiers', code: string) => {
    const option = config.data?.[list].find(item => item.code === code);
    return option?.shortName || option?.name || '';
  };

  const applyChoice = (garment: Garment, result: SheetResult) => {
    setPicked(current => ({ ...current, [garment._id]: { service: result.service, finish: result.finish } }));
    const line = basket.lines.find(item => item.key === garment._id);
    const unitPrice = config.data ? priceOf(garment, config.data, result.service, result.finish) : null;
    if (line && unitPrice !== null) basket.setLine({ ...line, serviceType: result.service, ironingType: result.finish, unitPrice });
    setEditing(null);
  };

  const addCustom = (result: SheetResult) => {
    if (!template || !config.data) return;
    const unitPrice = priceOf(template, config.data, result.service, result.finish);
    if (unitPrice === null) return;
    basket.setLine({
      key: `custom_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      garmentId: template._id,
      quantity: result.quantity,
      serviceType: result.service,
      ironingType: result.finish,
      customDescription: result.description,
      unitPrice,
    });
    setAddingCustom(false);
  };

  const pending = queries.some(query => query.isPending);
  const failed = queries.find(query => query.error)?.error;

  return (
    <>
      <Screen refreshing={queries.some(query => query.isRefetching)} onRefresh={refetchAll} footer={<BasketBar inTabs />} sticky={pending || failed ? undefined : [1]}>
        <View style={{ gap: Spacing.xs }}>
          <AppText variant="eyebrow">Book laundry</AppText>
          <AppText variant="title">Build your basket</AppText>
          {config.data && (
            <AppText variant="small">
              Free pickup and delivery from {rupees(config.data.freeDeliveryThreshold)}. Below that, {rupees(config.data.deliveryFee)}.
            </AppText>
          )}
          <Pressable accessibilityRole="link" onPress={() => router.push('/pricing')} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
            <AppText variant="bodyStrong" color={Colors.brand}>See the full rate card →</AppText>
          </Pressable>
        </View>

        {pending ? (
          <SkeletonRows label="Loading current rates" />
        ) : failed || !config.data ? (
          <ErrorState message={failed?.message ?? 'Rates could not be loaded.'} onRetry={refetchAll} />
        ) : (
          <View style={styles.sticky}>
            <View style={styles.search}>
              <Search size={18} color={Colors.slate[400]} />
              <TextInput
                accessibilityLabel="Search garments"
                placeholder="Search shirt, saree, jeans…"
                placeholderTextColor={Colors.slate[400]}
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                returnKeyType="search"
                clearButtonMode="never"
                style={styles.searchInput}
              />
              {!!search && (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')} hitSlop={10}>
                  <X size={18} color={Colors.slate[500]} />
                </Pressable>
              )}
            </View>
            <Chips value={category} onChange={setCategory} options={categoryOptions} />
          </View>
        )}

        {!pending && !failed && config.data && (
          <>
            {rows.length === 0 ? (
              <Rise style={styles.empty}>
                <AppText variant="heading">No garments found</AppText>
                <AppText variant="small" style={{ textAlign: 'center' }}>Try another name or category, or add it as a custom garment below.</AppText>
                <Button label="Reset filters" variant="secondary" onPress={() => { setSearch(''); setCategory('all'); }} />
              </Rise>
            ) : (
              <View style={styles.list}>
                {rows.map((garment, index) => {
                  const line = basket.lines.find(item => item.key === garment._id);
                  const selection = defaultSelection(garment, config.data, line ? { service: line.serviceType, finish: line.ironingType } : picked[garment._id]);
                  const price = selection ? priceOf(garment, config.data, selection.service, selection.finish) : null;
                  const summary = selection ? [optionName('serviceTypes', selection.service), selection.finish !== 'NONE' ? optionName('ironingTiers', selection.finish) : ''].filter(Boolean).join(' · ') : '';
                  return (
                    <Rise key={garment._id} index={index} style={[styles.row, index > 0 && styles.rowDivider]}>
                      <PressableScale accessibilityRole="button" accessibilityLabel={`${garment.name}. ${summary}. Change service.`} feedback="none" scaleTo={0.98} disabled={!selection} onPress={() => setEditing(garment)} style={styles.rowBody}>
                        <ManagedImage image={garment.primaryImage} size={56} style={{ borderRadius: Radius.md }} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <AppText variant="bodyStrong" numberOfLines={2}>{garment.name}</AppText>
                          {selection ? (
                            <>
                              <AppText variant="bodyStrong" color={Colors.slate[900]}>{price === null ? '—' : `${rupees(price)}`}<AppText variant="small"> per piece</AppText></AppText>
                              <View style={styles.choice}>
                                <AppText style={styles.choiceText} numberOfLines={1}>{summary}</AppText>
                                <ChevronDown size={13} color={Colors.brand} />
                              </View>
                            </>
                          ) : (
                            <AppText variant="small" color={Colors.danger}>Unavailable right now</AppText>
                          )}
                        </View>
                      </PressableScale>
                      {selection && price !== null && (
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <Stepper
                            label={garment.shortName || garment.name}
                            quantity={line?.quantity ?? 0}
                            onChange={quantity => basket.setLine({ key: garment._id, garmentId: garment._id, quantity, serviceType: selection.service, ironingType: selection.finish, unitPrice: price })}
                          />
                          {!!line && <AppText variant="small" color={Colors.teal[700]}>{rupees(Math.round(price * 100) * line.quantity / 100)}</AppText>}
                        </View>
                      )}
                    </Rise>
                  );
                })}
              </View>
            )}

            <PressableScale accessibilityRole="button" disabled={!customAvailable} onPress={() => setAddingCustom(true)} style={[styles.custom, !customAvailable && { opacity: 0.6 }]}>
              <View style={styles.customIcon}><PenLine size={20} color={Colors.brand} /></View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">Add custom / unlisted garment</AppText>
                <AppText variant="small">
                  {customAvailable ? `Doorstep confirmed${customCount > 0 ? ` · ${customCount} in your basket` : ''}` : 'Custom booking is unavailable right now'}
                </AppText>
              </View>
            </PressableScale>

            <Assurances content={copy.section('assurances')} text={copy.text} />
          </>
        )}
      </Screen>

      {config.data && (
        <>
          <GarmentSheet
            garment={editing}
            config={config.data}
            initial={editing ? (() => { const line = basket.lines.find(item => item.key === editing._id); return line ? { service: line.serviceType, finish: line.ironingType } : picked[editing._id]; })() : undefined}
            confirmLabel={editing && basket.lines.some(item => item.key === editing._id) ? 'Update basket' : 'Use this service'}
            onClose={() => setEditing(null)}
            onConfirm={result => editing && applyChoice(editing, result)}
          />
          <GarmentSheet garment={addingCustom ? template : null} config={config.data} custom confirmLabel="Add to basket" onClose={() => setAddingCustom(false)} onConfirm={addCustom} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  sticky: { gap: Spacing.md, backgroundColor: Colors.background, marginHorizontal: -Spacing.lg, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 48, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, paddingHorizontal: Spacing.md },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: 16, color: Colors.text, paddingVertical: 0 },
  list: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', backgroundColor: Colors.primary[50], borderRadius: Radius.sm, paddingHorizontal: 6, paddingVertical: 2, maxWidth: '100%' },
  choiceText: { fontFamily: Fonts.semibold, fontSize: 11, lineHeight: 15, color: Colors.brand, flexShrink: 1 },
  empty: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xl },
  custom: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.primary[300], backgroundColor: Colors.primary[50] },
  customIcon: { width: 44, height: 44, borderRadius: Radius.md, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
});
