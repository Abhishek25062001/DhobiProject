import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Field } from '@/components/field';
import { Colors } from '@/constants/theme';
import { usePincodeCoverage } from '@/hooks/queries';
import { cleanAddress } from '@/lib/shared';
import type { Address, AddressFields } from '@/lib/types';

export type AddressDraft = AddressFields & { label: Address['label'] };

type Props = { initialPhone?: string; submitLabel: string; onSubmit: (address: AddressDraft) => Promise<void> | void };

// Validates with the same shared rules as the website and server, and checks pickup coverage live.
export function AddressForm({ initialPhone = '', submitLabel, onSubmit }: Props) {
  const [draft, setDraft] = useState<AddressDraft>({ label: 'Home', flatAndBuilding: '', streetAndLandmark: '', city: 'New Delhi', pincode: '', contactPhone: initialPhone });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const coverage = usePincodeCoverage(draft.pincode);
  const set = (key: keyof AddressDraft) => (value: string) => setDraft(current => ({ ...current, [key]: value }));

  const submit = async () => {
    setError(null);
    let cleaned: AddressFields;
    try {
      cleaned = cleanAddress(draft) as AddressFields;
      if (!cleaned.contactPhone) throw new Error('Enter a valid ten-digit contact phone.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Check the address and try again.');
      return;
    }
    if (coverage.data && !coverage.data.serviceable) {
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
      <Chips wrap value={draft.label} onChange={set('label')} options={[{ value: 'Home', label: 'Home' }, { value: 'Work', label: 'Work' }, { value: 'Other', label: 'Other' }]} />
      <Field label="Flat, house and building" value={draft.flatAndBuilding} onChangeText={set('flatAndBuilding')} autoComplete="address-line1" />
      <Field label="Street and landmark" value={draft.streetAndLandmark} onChangeText={set('streetAndLandmark')} autoComplete="address-line2" />
      <Field label="City" value={draft.city} onChangeText={set('city')} />
      <Field label="Pincode" value={draft.pincode} onChangeText={value => set('pincode')(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="postal-code" />
      {coverage.data && (
        <AppText variant="small" color={coverage.data.serviceable ? Colors.teal[700] : Colors.danger}>
          {coverage.data.serviceable ? `Pickup available · ${coverage.data.area?.shortName || coverage.data.area?.name}` : 'Pickup is not available for this pincode yet.'}
        </AppText>
      )}
      <Field label="Contact phone" value={draft.contactPhone} onChangeText={set('contactPhone')} keyboardType="phone-pad" autoComplete="tel" />
      {!!error && <AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText>}
      <Button label={submitLabel} loading={saving} onPress={submit} />
    </>
  );
}
