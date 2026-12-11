import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/auth';
import { useGarments, usePublicConfig } from '@/hooks/queries';
import { api } from '@/lib/api';
import { calculateItemUnitPrice, selectionAvailable } from '@/lib/shared';
import type { BasketLine, Garment } from '@/lib/types';

const STORAGE_KEY = 'indodhobi_bag';

type BasketState = {
  ready: boolean;
  lines: BasketLine[];
  setLine: (line: BasketLine) => void;
  removeLine: (garmentId: string) => void;
  clear: () => void;
};

const BasketContext = createContext<BasketState | null>(null);

const validLine = (line: any): line is BasketLine =>
  typeof line?.garmentId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0 && typeof line.serviceType === 'string';

// One line per garment, like the website's bag. Kept on the device, and mirrored to the
// customer's saved bag on the server (PUT /bag) so it follows them between phone and website.
export function BasketProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [ready, setReady] = useState(false);
  const pulledFor = useRef<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        const saved = raw ? JSON.parse(raw) : [];
        if (Array.isArray(saved)) setLines(saved.filter(validLine));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(lines)).catch(() => {});
  }, [lines, ready]);

  // After sign-in, an empty phone bag adopts the bag saved from another device.
  useEffect(() => {
    if (!ready || status !== 'signedIn') {
      if (status === 'signedOut') pulledFor.current = null;
      return;
    }
    if (pulledFor.current) return;
    pulledFor.current = 'pending';
    api<{ bag: { items?: any[] } }>('/bag')
      .then(({ bag }) => {
        const saved = (bag?.items ?? [])
          .filter(item => !item.isCustomItem)
          .map(item => ({ garmentId: String(item.garmentId), quantity: item.quantity, serviceType: item.serviceType, ironingType: item.ironingType || 'NONE' }))
          .filter(validLine);
        setLines(current => (current.length === 0 ? saved : current));
      })
      .catch(() => {})
      .finally(() => {
        pulledFor.current = 'done';
      });
  }, [ready, status]);

  useEffect(() => {
    if (status !== 'signedIn' || pulledFor.current !== 'done') return;
    const timer = setTimeout(() => {
      void api('/bag', { method: 'PUT', body: { items: lines.map(line => ({ ...line, cartItemId: line.garmentId, isCustomItem: false, customDescription: '' })) } }).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [lines, status]);

  const setLine = useCallback((line: BasketLine) => {
    setLines(current => {
      const rest = current.filter(item => item.garmentId !== line.garmentId);
      if (line.quantity <= 0) return rest;
      const index = current.findIndex(item => item.garmentId === line.garmentId);
      const next = { ...line, quantity: Math.min(999, line.quantity) };
      if (index === -1) return [...current, next];
      return current.map(item => (item.garmentId === line.garmentId ? next : item));
    });
  }, []);
  const removeLine = useCallback((garmentId: string) => setLines(current => current.filter(item => item.garmentId !== garmentId)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(() => ({ ready, lines, setLine, removeLine, clear }), [ready, lines, setLine, removeLine, clear]);
  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket() {
  const value = useContext(BasketContext);
  if (!value) throw new Error('useBasket must be used inside BasketProvider.');
  return value;
}

export type PricedLine = BasketLine & { garment: Garment; available: boolean; unitPrice: number; lineTotal: number };

// Basket lines priced against the current catalog with the shared pricing rules.
// Garments that were removed from the catalog are dropped; unavailable selections are flagged.
export function usePricedBasket() {
  const { lines } = useBasket();
  const garments = useGarments();
  const config = usePublicConfig();
  return useMemo(() => {
    if (!garments.data || !config.data) return { ready: false, lines: [] as PricedLine[], subtotal: 0, pieces: 0 };
    const byId = new Map(garments.data.map(garment => [garment._id, garment]));
    const priced: PricedLine[] = [];
    for (const line of lines) {
      const garment = byId.get(line.garmentId);
      if (!garment) continue;
      const available = selectionAvailable(garment, config.data, line.serviceType, line.ironingType);
      const unitPrice = available ? calculateItemUnitPrice(garment, line.serviceType, line.ironingType) : 0;
      priced.push({ ...line, garment, available, unitPrice, lineTotal: Math.round(unitPrice * 100) * line.quantity / 100 });
    }
    return {
      ready: true,
      lines: priced,
      subtotal: priced.reduce((sum, line) => sum + Math.round(line.lineTotal * 100), 0) / 100,
      pieces: priced.reduce((sum, line) => sum + line.quantity, 0),
    };
  }, [lines, garments.data, config.data]);
}
