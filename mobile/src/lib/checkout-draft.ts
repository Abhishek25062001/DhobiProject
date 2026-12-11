import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { AddressDraft } from '@/components/address-form';

const STORAGE_KEY = 'indodhobi_checkout';

// An address typed at checkout. `sourceId` is the saved address it was edited from, if any;
// `ownerId` is who typed it (null for a guest), so it never follows a different customer's sign-in.
export type DraftAddress = AddressDraft & { save: boolean; makeDefault: boolean; sourceId?: string; ownerId: string | null };

export type CheckoutDraft = {
  detergent: string | null;
  packaging: string | null;
  instructions: string;
  isExpress: boolean;
  addressId: string | null;
  customAddress: DraftAddress | null;
  pickupDate: string | null;
  pickupSlot: string | null;
  deliveryDate: string | null;
  deliverySlot: string | null;
  coupon: { code: string; discountAmount: number; subtotal: number; description?: string } | null;
  paymentMethod: 'ONLINE' | 'COD' | null;
  // The delivery, tax and option prices the customer last saw; a change is pointed out before booking.
  rulesSignature: string | null;
};

const EMPTY: CheckoutDraft = {
  detergent: null, packaging: null, instructions: '', isExpress: false, addressId: null, customAddress: null,
  pickupDate: null, pickupSlot: null, deliveryDate: null, deliverySlot: null, coupon: null, paymentMethod: null, rulesSignature: null,
};

// Checkout choices survive leaving the screen, signing in, or closing the app, like the website's booking draft.
export function useCheckoutDraft() {
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        const saved = raw ? JSON.parse(raw) : null;
        if (saved && typeof saved === 'object') setDraft({ ...EMPTY, ...saved });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(draft)).catch(() => {});
  }, [draft, ready]);

  const update = useCallback((changes: Partial<CheckoutDraft>) => setDraft(current => ({ ...current, ...changes })), []);
  const clear = useCallback(() => {
    setDraft(EMPTY);
    void AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);
  return { draft, update, clear, ready };
}
