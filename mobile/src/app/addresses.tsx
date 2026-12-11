import { useState } from 'react';
import { Alert, View } from 'react-native';

import { AddressForm } from '@/components/address-form';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/field';
import { Screen } from '@/components/screen';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import type { Address } from '@/lib/types';

export default function AddressesScreen() {
  const { user, refreshUser } = useAuth();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const addresses = user?.addresses ?? [];

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await action();
      await refreshUser();
    } catch (reason) {
      Alert.alert('Something went wrong', reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const remove = (address: Address) =>
    Alert.alert('Delete this address?', `${address.flatAndBuilding}, ${address.streetAndLandmark}`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void run(address._id, () => api(`/auth/addresses/${address._id}`, { method: 'DELETE' })) },
    ]);

  return (
    <Screen stack>
      {addresses.length === 0 && !adding && (
        <Card title="No saved addresses">
          <AppText variant="small">Save an address to book pickups faster.</AppText>
        </Card>
      )}

      {addresses.map(address => (
        <Card key={address._id}>
          <View style={{ gap: 2 }}>
            <AppText variant="heading">
              {address.label}{address.isDefault ? <AppText variant="small" color={Colors.teal[700]}>  Default</AppText> : null}
            </AppText>
            <AppText variant="small">{address.flatAndBuilding}, {address.streetAndLandmark}</AppText>
            <AppText variant="small">{address.city} {address.pincode}{address.contactPhone ? ` · ${address.contactPhone}` : ''}</AppText>
          </View>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            {!address.isDefault && (
              <Button style={{ flex: 1 }} label="Make default" variant="secondary" loading={busy === address._id} onPress={() => void run(address._id, () => api(`/auth/addresses/${address._id}`, { method: 'PUT', body: { isDefault: true } }))} />
            )}
            <Button style={{ flex: 1 }} label="Delete" variant="secondary" disabled={busy === address._id} onPress={() => remove(address)} />
          </View>
        </Card>
      ))}

      {adding ? (
        <Card title="New address">
          <AddressForm
            initialPhone={user?.phone}
            submitLabel="Save address"
            onSubmit={async address => {
              await api('/auth/addresses', { method: 'POST', body: { ...address, isDefault: addresses.length === 0 } });
              await refreshUser();
              setAdding(false);
            }}
          />
          <Button label="Cancel" variant="secondary" onPress={() => setAdding(false)} />
        </Card>
      ) : (
        <Button label="Add an address" onPress={() => setAdding(true)} />
      )}
    </Screen>
  );
}
