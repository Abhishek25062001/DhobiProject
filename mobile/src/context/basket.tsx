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
  removeLine: (key: string) => void;
  replaceLines: (lines: BasketLine[]) => void;
  clear: () => void;
};

const BasketContext = createContext<BasketState | null>(null);

// Keeps only the stored fields, so nothing else (such as a full garment record) is saved or synced.
const cleanLine = (line: any): BasketLine | null => {
  if (typeof line?.garmentId !== 'string' || !Number.isInteger(line.quantity) || line.quantity <= 0 || typeof line.serviceType !== 'string') return null;
  const description = typeof line.customDescription === 'string' ? line.customDescription.trim().slice(0, 200) : '';
  return {
    key: typeof line.key === 'string' && line.key ? line.key : line.garmentId,
    garmentId: line.garmentId,
    quantity: Math.min(999, line.quantity),
    serviceType: line.serviceType,
    ironingType: typeof line.ironingType === 'string' && line.ironingType ? line.ironingType : 'NONE',
    ...(description ? { customDescription: description } : {}),
    // The price the customer last saw for this line, so a later rate change can be pointed out before booking.
    ...(typeof line.unitPrice === 'number' && Number.isFinite(line.unitPrice) ? { unitPrice: line.unitPrice } : {}),
  };
};
const cleanLines = (lines: unknown): BasketLine[] => (Array.isArray(lines) ? lines.map(cleanLine).filter((line): line is BasketLine => !!line) : []);

// One line per garment, like the website's bag. Kept on the device, and mirrored to the
// customer's saved bag on the server (PUT /bag) so it follows them between phone and website.
export function BasketProvider({ children }: { children: ReactNode }) {
  const { status: session, user } = useAuth();
  // The saved bag belongs to customers; a rider's session never reads or writes one.
  const status = user?.role === 'rider' ? 'signedOut' : session;
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [ready, setReady] = useState(false);
  const pulledFor = useRef<string | null>(null);
  const [pulls, setPulls] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        setLines(cleanLines(raw ? JSON.parse(raw) : []));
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
        const saved = cleanLines(
          (bag?.items ?? []).map(item => ({
            ...item,
            garmentId: String(item.garmentId),
            key: item.isCustomItem ? item.cartItemId || `custom_${item.garmentId}_${item.customDescription}` : String(item.garmentId),
            customDescription: item.isCustomItem ? item.customDescription : '',
          })),
        );
        setLines(current => (current.length === 0 ? saved : current));
      })
      .catch(() => {})
      .finally(() => {
        pulledFor.current = 'done';
        // Also starts the first upload, so a bag built before signing in reaches the server straight away.
        setPulls(count => count + 1);
      });
  }, [ready, status]);

  useEffect(() => {
    if (status !== 'signedIn' || pulledFor.current !== 'done') return;
    const timer = setTimeout(() => {
      void api('/bag', { method: 'PUT', body: {
          items: lines.map(line => ({
            cartItemId: line.key,
            garmentId: line.garmentId,
            quantity: line.quantity,
            serviceType: line.serviceType,
            ironingType: line.ironingType,
            isCustomItem: line.key !== line.garmentId,
            customDescription: line.customDescription ?? '',
          })),
        } }).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [lines, status, pulls]);

  const setLine = useCallback((input: BasketLine) => {
    setLines(current => {
      const next = cleanLine(input);
      if (!next) return current.filter(item => item.key !== input.key);
      return current.some(item => item.key === next.key) ? current.map(item => (item.key === next.key ? next : item)) : [...current, next];
    });
  }, []);
  const removeLine = useCallback((key: string) => setLines(current => current.filter(item => item.key !== key)), []);
  const replaceLines = useCallback((next: BasketLine[]) => setLines(cleanLines(next)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(() => ({ ready, lines, setLine, removeLine, replaceLines, clear }), [ready, lines, setLine, removeLine, replaceLines, clear]);
  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket() {
  const value = useContext(BasketContext);
  if (!value) throw new Error('useBasket must be used inside BasketProvider.');
  return value;
}

// `previousUnitPrice` is set when the rate changed since the customer last saw this line.
export type PricedLine = BasketLine & { garment: Garment; available: boolean; unitPrice: number; lineTotal: number; previousUnitPrice?: number };

// Basket lines priced against the current catalog with the shared pricing rules.
// Selections that are no longer offered, and garments removed from the catalog, are kept and flagged
// so the customer removes them knowingly instead of finding them gone.
export function usePricedBasket() {
  const { lines } = useBasket();
  const garments = useGarments();
  const config = usePublicConfig();
  return useMemo(() => {
    if (!garments.data || !config.data) return { ready: false, lines: [] as PricedLine[], subtotal: 0, pieces: 0 };
    const byId = new Map(garments.data.map(garment => [garment._id, garment]));
    const priced: PricedLine[] = lines.map(line => {
      const garment = byId.get(line.garmentId);
      if (!garment) {
        const gone = { _id: line.garmentId, name: 'Item no longer offered', categoryId: '', allowedServices: [], allowedIroningTiers: [], pricing: {}, isActive: false } as Garment;
        return { ...line, garment: gone, available: false, unitPrice: 0, lineTotal: 0 };
      }
      const available = selectionAvailable(garment, config.data, line.serviceType, line.ironingType);
      const unitPrice: number = available ? calculateItemUnitPrice(garment, line.serviceType, line.ironingType) : 0;
      const changed = available && typeof line.unitPrice === 'number' && line.unitPrice !== unitPrice;
      return { ...line, garment, available, unitPrice, lineTotal: Math.round(unitPrice * 100) * line.quantity / 100, ...(changed ? { previousUnitPrice: line.unitPrice } : {}) };
    });
    return {
      ready: true,
      lines: priced,
      subtotal: priced.reduce((sum, line) => sum + Math.round(line.lineTotal * 100), 0) / 100,
      pieces: priced.reduce((sum, line) => sum + (line.available ? line.quantity : 0), 0),
    };
  }, [lines, garments.data, config.data]);
}
