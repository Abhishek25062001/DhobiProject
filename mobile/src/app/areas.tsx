import { router } from 'expo-router';
import { BadgeCheck, MapPin, Search, ShieldCheck, Truck, Wind } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card, Field } from '@/components/field';
import { Reveal, Rise } from '@/components/motion';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { usePageCopy, useServiceAreas } from '@/hooks/queries';
import { api } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import type { ServiceArea } from '@/lib/types';

type Result = { status: 'available'; hub: ServiceArea | null } | { status: 'unavailable' } | { status: 'error'; message: string };

export default function AreasScreen() {
  const copy = usePageCopy('areas');
  const areas = useServiceAreas();
  const [pincode, setPincode] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const ready = /^[1-9]\d{5}$/.test(pincode);

  const check = async () => {
    if (!ready) return;
    setChecking(true);
    setResult(null);
    try {
      const response = await api<{ serviceable: boolean; area: ServiceArea | null }>(`/service-areas/check?pincode=${pincode}`);
      if (response.serviceable) haptic.success();
      else haptic.warning();
      setResult(response.serviceable ? { status: 'available', hub: response.area } : { status: 'unavailable' });
    } catch (reason) {
      setResult({ status: 'error', message: reason instanceof Error ? reason.message : 'Coverage could not be checked. Please try again.' });
    } finally {
      setChecking(false);
    }
  };

  const assurances = [
    { icon: Truck, title: copy.t('free_doorstep_pickup_4ce6006', 'Free doorstep pickup'), detail: copy.t('complimentary_doorstep_collection_on_orders_above_399_across_all__f9a4ff2') },
    { icon: Wind, title: copy.t('german_steam_finishing_c354dd5', 'Steam finishing'), detail: copy.t('professional_boiler_steam_pressing_and_antiseptic_garment_sanitiz_031999c') },
    { icon: ShieldCheck, title: copy.t('digital_chain_of_custody_12ed623', 'Digital chain of custody'), detail: copy.t('physical_tamper_proof_bag_tags_and_4_digit_customer_otp_verificat_f7879f0') },
  ];

  return (
    <Screen stack refreshing={areas.isRefetching} onRefresh={() => void areas.refetch()}>
      <Rise style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">{copy.t('doorstep_pickup_48_hour_hub_delivery_42f5b6e', 'Doorstep pickup and delivery')}</AppText>
        <AppText variant="title" accessibilityRole="header">
          {copy.t('our_operational_hubs_b64da69', 'Our operational hubs')} <AppText variant="title" color={Colors.brand}>{copy.t('serviceable_cities_aaadc60', '')}</AppText>
        </AppText>
        <AppText variant="small">{copy.t('indodhobi_operates_commercial_temperature_controlled_laundry_and__ecd0ee0')}</AppText>
      </Rise>

      <Rise index={1}>
        <Card>
          <View style={styles.checkerTitle}>
            <Search size={16} color={Colors.brand} />
            <AppText variant="heading">{copy.t('instant_pincode_checker_38bc744', 'Instant pincode checker')}</AppText>
          </View>
          <Field
            label={copy.t('enter_your_6_digit_pincode_0a9af78', 'Enter your 6-digit pincode')}
            value={pincode}
            onChangeText={value => { setPincode(value.replace(/\D/g, '').slice(0, 6)); setResult(null); }}
            keyboardType="number-pad"
            placeholder={copy.t('e_g_110001_d1c3a44', 'e.g. 110001')}
            returnKeyType="search"
            onSubmitEditing={check}
          />
          <Button label={copy.t('check_serviceability_6c8dbe0', 'Check serviceability')} disabled={!ready} loading={checking} onPress={check} />
          {result?.status === 'available' && (
            <Reveal style={[styles.result, styles.resultGood]}>
              <View style={styles.checkerTitle}>
                <BadgeCheck size={18} color={Colors.teal[700]} />
                <AppText variant="bodyStrong" color={Colors.teal[800]} style={{ flex: 1 }}>Served by {result.hub?.name || 'our nearest hub'}</AppText>
              </View>
              {!!result.hub?.turnaround && <AppText variant="small" color={Colors.teal[800]}>{result.hub.turnaround}</AppText>}
              <Button label={`${copy.t('book_pickup_for_cd4d6a8', 'Book pickup for')} ${pincode}`} onPress={() => { router.dismissAll(); router.navigate('/book'); }} />
            </Reveal>
          )}
          {result?.status === 'unavailable' && (
            <Reveal style={[styles.result, styles.resultBad]}>
              <AppText variant="bodyStrong" color="#9f1239">{pincode} is outside our current coverage.</AppText>
              <AppText variant="small" color="#9f1239">We are adding new areas regularly. Please check back soon.</AppText>
            </Reveal>
          )}
          {result?.status === 'error' && <Reveal><AppText variant="small" color={Colors.danger}>{result.message}</AppText></Reveal>}
        </Card>
      </Rise>

      <View style={{ gap: Spacing.md }}>
        <AppText variant="heading">{copy.t('active_fleet_networks_plant_locations_7960bf4', 'Where we operate')}</AppText>
        {areas.isPending ? (
          <SkeletonCards label="Loading service areas" />
        ) : areas.error ? (
          <ErrorState message={copy.t('service_areas_could_not_be_loaded_e1539c6', 'Service areas could not be loaded.')} onRetry={() => void areas.refetch()} />
        ) : (
          areas.data.map((area, index) => (
            <Rise key={area._id} index={index}>
              <Card>
                <View style={styles.areaHead}>
                  <View style={styles.pin}><MapPin size={18} color={Colors.brand} /></View>
                  <View style={{ flex: 1 }}>
                    {!!area.badge && <AppText variant="eyebrow" color={Colors.teal[700]}>{area.badge}</AppText>}
                    <AppText variant="heading">{area.name}</AppText>
                  </View>
                </View>
                {!!area.summary && <AppText variant="small">{area.summary}</AppText>}
                {!!area.pincodeRange && <AppText variant="small" color={Colors.slate[700]}>{copy.t('pincode_zones_c22a4e6', 'Pincode zones')} {area.pincodeRange}</AppText>}
                {!!(area.turnaround || area.hours) && <AppText variant="small" color={Colors.slate[700]}>{[area.turnaround, area.hours].filter(Boolean).join('  ·  ')}</AppText>}
                {!!area.coverage?.length && (
                  <View style={{ gap: Spacing.sm }}>
                    <AppText variant="bodyStrong">{copy.t('prominent_service_neighborhoods_37bd0fa', 'Neighbourhoods served')}</AppText>
                    <View style={styles.tags}>
                      {area.coverage.map(place => <View key={place} style={styles.tag}><AppText variant="small" color={Colors.slate[700]}>{place}</AppText></View>)}
                    </View>
                  </View>
                )}
              </Card>
            </Rise>
          ))
        )}
      </View>

      <View style={{ gap: Spacing.md }}>
        {assurances.filter(item => item.detail).map((item, index) => (
          <Rise key={item.title} index={index} style={styles.assurance}>
            <View style={styles.pin}><item.icon size={18} color={Colors.brand} /></View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{item.title}</AppText>
              <AppText variant="small">{item.detail}</AppText>
            </View>
          </Rise>
        ))}
      </View>

      <Button label={copy.t('book_your_wash_now_00e01c2', 'Book your wash now')} onPress={() => { router.dismissAll(); router.navigate('/book'); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  checkerTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  result: { gap: Spacing.sm, borderRadius: Radius.md, borderWidth: 1, padding: Spacing.md },
  resultGood: { backgroundColor: Colors.teal[50], borderColor: Colors.teal[200] },
  resultBad: { backgroundColor: '#fff1f2', borderColor: '#fecdd3' },
  areaHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  pin: { width: 40, height: 40, borderRadius: Radius.md, backgroundColor: Colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tag: { backgroundColor: Colors.slate[100], borderRadius: Radius.pill, paddingHorizontal: Spacing.md, paddingVertical: 4 },
  assurance: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
});
