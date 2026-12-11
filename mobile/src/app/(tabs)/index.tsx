import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/button';
import { ContentIcon } from '@/components/content-icon';
import { ManagedImage } from '@/components/managed-image';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useGarments, usePage, usePublicConfig, useServiceAreas } from '@/hooks/queries';
import { fillBindings, rupees, visibleSorted } from '@/lib/content';
import { calculateItemUnitPrice, selectionAvailable } from '@/lib/shared';
import type { Garment, PublicConfig } from '@/lib/types';

// "From" price for a service card: the lowest current rate among garments that offer it.
function fromPrice(garments: Garment[], config: PublicConfig, service: string, finish: string) {
  const prices = garments
    .filter(garment => selectionAvailable(garment, config, service, finish))
    .map(garment => calculateItemUnitPrice(garment, service, finish));
  return prices.length ? Math.min(...prices) : null;
}

export default function HomeScreen() {
  const home = usePage('home');
  const global = usePage('global');
  const config = usePublicConfig();
  const garments = useGarments();
  const areas = useServiceAreas();
  const queries = [home, global, config, garments, areas];
  const refetchAll = () => queries.forEach(query => void query.refetch());

  const section = (key: string) => {
    const found = home.data?.sections.find(item => item.key === key);
    return found && found.isVisible !== false ? found.content : null;
  };
  const hero = section('hero');
  const services = section('services');
  const areaHeading = section('areas');
  const branding = global.data?.sections.find(item => item.key === 'branding')?.content;
  const bind = (text: unknown) => fillBindings(text, { config: config.data, home: hero ?? undefined });
  const failed = home.error ?? config.error;

  return (
    <Screen refreshing={queries.some(query => query.isRefetching)} onRefresh={refetchAll}>
      <BrandLogo name={branding?.name} accent={branding?.accent} />

      {home.isPending || config.isPending ? (
        <LoadingState label="Preparing your fresh load" />
      ) : failed ? (
        <ErrorState message={failed.message} onRetry={refetchAll} />
      ) : (
        <>
          {hero && (
            <View style={{ gap: Spacing.md }}>
              <AppText variant="eyebrow">{bind(hero.eyebrow)}</AppText>
              <AppText variant="display">
                {bind(hero.plain)} <AppText variant="display" color={Colors.brand}>{bind(hero.accent)}</AppText>
              </AppText>
              <AppText color={Colors.slate[600]}>{bind(hero.description)}</AppText>
              <Button label={bind(hero.actionLabel) || 'Schedule Pickup'} onPress={() => router.navigate('/book')} />
              <View style={styles.benefits}>
                {visibleSorted<any>(hero.benefits).map(benefit => (
                  <View key={benefit.id} style={styles.benefit}>
                    <View style={styles.benefitIcon}>
                      <ContentIcon name={benefit.icon} />
                    </View>
                    <AppText variant="heading" style={{ fontSize: 14, lineHeight: 18 }}>{bind(benefit.title).replace(/\n/g, ' ')}</AppText>
                    <AppText variant="small">{bind(benefit.subtitle)}</AppText>
                  </View>
                ))}
              </View>
            </View>
          )}

          {services && (
            <View style={{ gap: Spacing.md }}>
              <View style={{ gap: Spacing.xs }}>
                <AppText variant="eyebrow">{bind(services.eyebrow)}</AppText>
                <AppText variant="title">
                  {bind(services.plain)} <AppText variant="title" color={Colors.brand}>{bind(services.accent)}</AppText>
                </AppText>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.bleedContent}>
                {visibleSorted<any>(services.items).map(item => {
                  const price = garments.data && config.data ? fromPrice(garments.data, config.data, item.service, item.ironing) : null;
                  return (
                    <View key={item.id} style={styles.serviceCard}>
                      <ManagedImage image={item.image} size={200} style={{ height: 130 }} />
                      <View style={{ padding: Spacing.md, gap: Spacing.xs }}>
                        <AppText variant="heading">{bind(item.title)}</AppText>
                        <AppText variant="small" numberOfLines={2}>{bind(item.description)}</AppText>
                        <AppText variant="bodyStrong" color={Colors.brand}>
                          {price === null ? bind(services.unavailableText) : `${bind(services.pricePrefix)} ${rupees(price)} ${bind(services.priceUnit)}`}
                        </AppText>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {areas.data && areas.data.length > 0 && (
            <View style={{ gap: Spacing.md }}>
              <View style={{ gap: Spacing.xs }}>
                <AppText variant="eyebrow">{bind(areaHeading?.eyebrow) || 'Service areas'}</AppText>
                <AppText variant="title">
                  {bind(areaHeading?.plain) || 'Where we'} <AppText variant="title" color={Colors.brand}>{bind(areaHeading?.accent) || 'pick up'}</AppText>
                </AppText>
              </View>
              {areas.data.map(area => (
                <View key={area._id} style={styles.areaCard}>
                  {!!area.badge && <AppText variant="eyebrow" color={Colors.teal[700]}>{area.badge}</AppText>}
                  <AppText variant="heading">{area.name}</AppText>
                  {!!area.summary && <AppText variant="small">{area.summary}</AppText>}
                  <AppText variant="small" color={Colors.slate[700]}>
                    {[area.pincodeRange, area.turnaround, area.hours].filter(Boolean).join('  ·  ')}
                  </AppText>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  benefits: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, marginTop: Spacing.sm },
  benefit: { flexBasis: '47%', flexGrow: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.xs, borderWidth: 1, borderColor: Colors.border },
  benefitIcon: { width: 40, height: 40, borderRadius: Radius.md, backgroundColor: Colors.primary[50], alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  bleed: { marginHorizontal: -Spacing.lg },
  bleedContent: { paddingHorizontal: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.sm },
  serviceCard: { width: 200, backgroundColor: Colors.surface, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border },
  areaCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.xs, ...Shadow.card },
});
