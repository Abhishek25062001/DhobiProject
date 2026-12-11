import { router } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BasketBar, FreeDeliveryMeter } from '@/components/basket-bar';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { defaultSelection, priceOf } from '@/components/garment-sheet';
import { ManagedImage } from '@/components/managed-image';
import { Rise } from '@/components/motion';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useBasket, usePricedBasket } from '@/context/basket';
import { useCategories, useGarments, usePageCopy, usePublicConfig } from '@/hooks/queries';
import { rupees, visibleSorted } from '@/lib/content';

// The website's rate card: every garment with its price for each service, side by side.
export default function PricingScreen() {
  const copy = usePageCopy('pricing');
  const config = usePublicConfig();
  const garments = useGarments();
  const categories = useCategories();
  const basket = useBasket();
  const priced = usePricedBasket();
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const queries = [config, garments, categories];
  const refetchAll = () => queries.forEach(query => void query.refetch());

  const columns = [
    { label: copy.t('wash_only_099fe0a', 'Wash only'), service: 'WASH_AND_FOLD', finish: 'NONE' },
    { label: copy.t('steam_iron_fe64aa5', 'Steam iron'), service: 'IRON_ONLY', finish: 'STANDARD_STEAM' },
    { label: copy.t('crisp_starch_98d69e3', 'Crisp starch'), service: 'IRON_ONLY', finish: 'CRISP_STARCH' },
    { label: copy.t('delicate_press_7ed6a93', 'Delicate press'), service: 'IRON_ONLY', finish: 'DELICATE_PRESS' },
    { label: copy.t('dry_clean_478a7ee', 'Dry clean'), service: 'DRY_CLEAN', finish: 'NONE' },
  ];

  const term = search.trim().toLowerCase();
  const rows = useMemo(
    () =>
      (garments.data ?? [])
        .filter(garment => garment.isActive !== false && !garment.isCustom)
        .filter(garment => (category === 'all' || garment.categoryId === category) && (!term || garment.name.toLowerCase().includes(term)))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name)),
    [garments.data, category, term],
  );
  const categoryName = (id: string) => categories.data?.find(item => item._id === id)?.name ?? '';
  const pending = queries.some(query => query.isPending);
  const failed = queries.find(query => query.error)?.error;

  return (
    <Screen stack refreshing={queries.some(query => query.isRefetching)} onRefresh={refetchAll} footer={<BasketBar />}>
      <Rise style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">{copy.t('100_transparent_dhobi_rate_card_fe60d40', 'Transparent rate card')}</AppText>
        <AppText variant="title" accessibilityRole="header">{copy.t('clear_per_garment_pricing_with_zero_hidden_fees_dc1155c', 'Clear per-garment pricing')}</AppText>
        <AppText variant="small">{copy.t('no_vague_per_kg_guesswork_where_wet_towels_inflate_your_bill_know_fef54c9')}</AppText>
      </Rise>

      <View style={{ gap: Spacing.md }}>
        <View style={styles.search}>
          <Search size={18} color={Colors.slate[400]} />
          <TextInput accessibilityLabel="Search prices" placeholder={copy.t('search_price_for_saree_shirt_jeans_2697981', 'Search price for saree, shirt, jeans…')} placeholderTextColor={Colors.slate[400]} value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" style={styles.searchInput} />
          {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')} hitSlop={10}><X size={18} color={Colors.slate[500]} /></Pressable>}
        </View>
        <Chips value={category} onChange={setCategory} options={[{ value: 'all', label: 'All' }, ...visibleSorted(categories.data).map(item => ({ value: item._id, label: item.shortName || item.name }))]} />
      </View>

      {pending ? (
        <SkeletonCards count={4} label="Loading the rate card" />
      ) : failed || !config.data ? (
        <ErrorState message={failed?.message ?? 'The rate card could not be loaded.'} onRetry={refetchAll} />
      ) : rows.length === 0 ? (
        <Rise style={{ alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xl }}>
          <AppText variant="heading">No garments found</AppText>
          <Button label="Reset filters" variant="secondary" onPress={() => { setSearch(''); setCategory('all'); }} />
        </Rise>
      ) : (
        rows.map((garment, index) => {
          const line = basket.lines.find(item => item.key === garment._id);
          const selection = defaultSelection(garment, config.data, line ? { service: line.serviceType, finish: line.ironingType } : undefined);
          const price = selection ? priceOf(garment, config.data, selection.service, selection.finish) : null;
          return (
            <Rise key={garment._id} index={index} style={styles.card}>
              <View style={styles.head}>
                <ManagedImage image={garment.primaryImage} size={48} style={{ borderRadius: Radius.md }} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong">{garment.name}</AppText>
                  <AppText variant="small">{categoryName(garment.categoryId)}</AppText>
                </View>
                {selection && price !== null && (
                  <Stepper
                    label={garment.shortName || garment.name}
                    quantity={line?.quantity ?? 0}
                    onChange={quantity => basket.setLine({ key: garment._id, garmentId: garment._id, quantity, serviceType: selection.service, ironingType: selection.finish, unitPrice: price })}
                  />
                )}
              </View>
              <View style={styles.grid}>
                {columns.map(column => {
                  const value = priceOf(garment, config.data, column.service, column.finish);
                  return (
                    <View key={column.label} style={styles.cell} accessibilityLabel={`${column.label}: ${value === null ? 'not offered' : rupees(value)}`}>
                      <AppText style={styles.cellLabel} numberOfLines={1}>{column.label}</AppText>
                      <AppText style={[styles.cellValue, value === null && { color: Colors.slate[300] }]}>{value === null ? '—' : rupees(value)}</AppText>
                    </View>
                  );
                })}
              </View>
            </Rise>
          );
        })
      )}

      {!pending && !failed && (
        <View style={styles.banner}>
          <FreeDeliveryMeter subtotal={priced.subtotal} />
          <Button label="Open booking bag" variant="secondary" onPress={() => router.push('/checkout')} disabled={priced.pieces === 0} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 48, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, paddingHorizontal: Spacing.md },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: 16, color: Colors.text, paddingVertical: 0 },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grid: { flexDirection: 'row', gap: 6 },
  cell: { flex: 1, backgroundColor: Colors.slate[50], borderRadius: Radius.sm, paddingVertical: 6, paddingHorizontal: 2, alignItems: 'center', gap: 2 },
  cellLabel: { fontFamily: Fonts.medium, fontSize: 9.5, lineHeight: 13, color: Colors.textMuted, textAlign: 'center' },
  cellValue: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 17, color: Colors.slate[900] },
  banner: { gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.lg },
});
