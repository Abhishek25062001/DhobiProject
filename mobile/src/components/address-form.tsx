import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Field } from '@/components/field';
import { Reveal } from '@/components/motion';
import { Colors, Spacing } from '@/constants/theme';
import { usePincodeCoverage } from '@/hooks/queries';
import { cleanAddress } from '@/lib/shared';
import type { Address, AddressFields } from '@/lib/types';

export type AddressDraft = AddressFields & { label: Address['label'] };

type Props = {
  initial?: Partial<AddressDraft>;
  submitLabel: string;
  onSubmit: (address: AddressDraft) => Promise<void> | void;
  // Checkout needs a pincode we serve; the address book accepts any valid address, as on the website.
  requireCoverage?: boolean;
  showLabel?: boolean;
};

// Shows whether we pick up at a pincode: checking, served by a hub, not served, or could not check (with retry).
export function CoverageLine({ pincode }: { pincode: string }) {
  const coverage = usePincodeCoverage(pincode);
  if (!/^[1-9]\d{5}$/.test(pincode)) return null;
  if (coverage.isFetching && !coverage.data) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
        <ActivityIndicator size="small" color={Colors.brand} />
        <AppText variant="small">Checking coverage…</AppText>
      </View>
    );
  }
  if (coverage.error) {
    return (
      <Pressable accessibilityRole="button" onPress={() => void coverage.refetch()} hitSlop={8}>
        <AppText variant="small" color={Colors.danger}>Coverage could not be checked. <AppText variant="small" color={Colors.brand} style={{ fontFamily: 'Inter_700Bold' }}>Retry</AppText></AppText>
      </Pressable>
    );
  }
  if (!coverage.data) return null;
  return (
    <Reveal>
      <AppText variant="small" color={coverage.data.serviceable ? Colors.teal[700] : Colors.danger}>
        {coverage.data.serviceable ? `Served by ${coverage.data.area?.shortName || coverage.data.area?.name || 'our nearest hub'}` : 'Pickup is not available for this pincode yet.'}
      </AppText>
    </Reveal>
  );
}

// Validates with the same shared rules as the website and server, and checks pickup coverage live.
export function AddressForm({ initial, submitLabel, onSubmit, requireCoverage = false, showLabel = true }: Props) {
  const [draft, setDraft] = useState<AddressDraft>({ label: 'Home', flatAndBuilding: '', streetAndLandmark: '', city: 'New Delhi', pincode: '', contactPhone: '', ...initial });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const coverage = usePincodeCoverage(draft.pincode);
  const set = (key: keyof AddressDraft) => (value: string) => setDraft(current => ({ ...current, [key]: value }));

  const submit = async () => {
    setError(null);
    let cleaned: AddressFields;
    try {
      cleaned = cleanAddress(draft) as AddressFields;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Check the address and try again.');
      return;
    }
    if (requireCoverage && coverage.data && !coverage.data.serviceable) {
      setError('Pickup is not available for this pincode yet.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ ...cleaned, label: draft.label });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The address could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {showLabel && <Chips wrap value={draft.label} onChange={set('label')} options={[{ value: 'Home', label: 'Home' }, { value: 'Work', label: 'Work' }, { value: 'Other', label: 'Other' }]} />}
      <Field label="Flat, house and building" value={draft.flatAndBuilding} onChangeText={set('flatAndBuilding')} autoComplete="address-line1" />
      <Field label="Street and landmark" value={draft.streetAndLandmark} onChangeText={set('streetAndLandmark')} autoComplete="address-line2" />
      <Field label="City" value={draft.city} onChangeText={set('city')} />
      <Field label="Pincode" value={draft.pincode} onChangeText={value => set('pincode')(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="postal-code" />
      <CoverageLine pincode={draft.pincode} />
      {!requireCoverage && <AppText variant="small">Pickup availability for this address is confirmed when you book.</AppText>}
      <Field label="Rider contact phone (optional)" value={draft.contactPhone} onChangeText={set('contactPhone')} keyboardType="phone-pad" autoComplete="tel" />
      {!!error && <Reveal><AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText></Reveal>}
      <Button label={submitLabel} loading={saving} onPress={submit} />
    </>
  );
}
