import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { AddressForm, type AddressDraft } from '@/components/address-form';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/field';
import { Reveal, Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import type { Address } from '@/lib/types';
import { Check } from 'lucide-react-native';

function DefaultToggle({ value, onChange, locked }: { value: boolean; onChange: (value: boolean) => void; locked: boolean }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value, disabled: locked }} disabled={locked} onPress={() => { haptic.select(); onChange(!value); }} style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, opacity: locked ? 0.6 : 1 }} hitSlop={6}>
      <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: value ? Colors.brand : Colors.slate[300], backgroundColor: value ? Colors.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {value && <Check size={13} color={Colors.white} strokeWidth={3} />}
      </View>
      <AppText style={{ flex: 1 }}>Set as my default address</AppText>
    </Pressable>
  );
}

export default function AddressesScreen() {
  const { user, refreshUser } = useAuth();
  // 'new' while adding, an address id while editing that address.
  const [editing, setEditing] = useState<string | null>(null);
  const [makeDefault, setMakeDefault] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const addresses = user?.addresses ?? [];
  const first = addresses.length === 0;

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await action();
      await refreshUser();
      haptic.success();
    } catch (reason) {
      Alert.alert('Something went wrong', reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const remove = (address: Address) =>
    Alert.alert('Delete this address?', `${address.flatAndBuilding}, ${address.streetAndLandmark}\n\nOrders already placed keep the address they were booked with.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void run(address._id, () => api(`/auth/addresses/${address._id}`, { method: 'DELETE' })) },
    ]);

  const open = (id: string, isDefault: boolean) => {
    setMakeDefault(isDefault);
    setEditing(id);
  };

  const save = async (address: AddressDraft, current?: Address) => {
    const body = { ...address, isDefault: first || current?.isDefault || makeDefault };
    await api(current ? `/auth/addresses/${current._id}` : '/auth/addresses', { method: current ? 'PUT' : 'POST', body });
    await refreshUser();
    haptic.success();
    setEditing(null);
  };

  return (
    <Screen stack>
      {first && editing !== 'new' && (
        <Rise>
          <Card title="No saved addresses">
            <AppText variant="small">Save an address to book pickups faster.</AppText>
          </Card>
        </Rise>
      )}

      {addresses.map((address, index) => (
        <Rise key={address._id} index={index}>
          <Card>
            {editing === address._id ? (
              <Reveal style={{ gap: Spacing.md }}>
                <AppText variant="heading">Edit address</AppText>
                <AddressForm initial={address} submitLabel="Save changes" onSubmit={draft => save(draft, address)} />
                <DefaultToggle value={!!address.isDefault || makeDefault} locked={!!address.isDefault} onChange={setMakeDefault} />
                <Button label="Cancel" variant="secondary" onPress={() => setEditing(null)} />
              </Reveal>
            ) : (
              <>
                <View style={{ gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                    <AppText variant="heading">{address.label}</AppText>
                    {address.isDefault && <View style={{ backgroundColor: Colors.teal[50], borderRadius: Radius.pill, paddingHorizontal: Spacing.sm, paddingVertical: 2 }}><AppText variant="small" color={Colors.teal[700]}>Default</AppText></View>}
                  </View>
                  <AppText variant="small">{address.flatAndBuilding}, {address.streetAndLandmark}</AppText>
                  <AppText variant="small">{address.city} {address.pincode}{address.contactPhone ? ` · ${address.contactPhone}` : ''}</AppText>
                </View>
                <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                  <Button style={{ flex: 1, paddingHorizontal: Spacing.sm }} label="Edit" variant="secondary" disabled={busy === address._id} onPress={() => open(address._id, !!address.isDefault)} />
                  {!address.isDefault && (
                    <Button style={{ flex: 1.4, paddingHorizontal: Spacing.sm }} label="Make default" variant="secondary" loading={busy === address._id} onPress={() => void run(address._id, () => api(`/auth/addresses/${address._id}`, { method: 'PUT', body: { isDefault: true } }))} />
                  )}
                  <Button style={{ flex: 1, paddingHorizontal: Spacing.sm }} label="Delete" variant="danger" disabled={busy === address._id} onPress={() => remove(address)} />
                </View>
              </>
            )}
          </Card>
        </Rise>
      ))}

      {editing === 'new' ? (
        <Reveal>
          <Card title="New address">
            <AddressForm initial={{ contactPhone: user?.phone ?? '' }} submitLabel="Save address" onSubmit={draft => save(draft)} />
            <DefaultToggle value={first || makeDefault} locked={first} onChange={setMakeDefault} />
            <Button label="Cancel" variant="secondary" onPress={() => setEditing(null)} />
          </Card>
        </Reveal>
      ) : (
        <Button label="Add an address" onPress={() => open('new', false)} />
      )}
    </Screen>
  );
}
