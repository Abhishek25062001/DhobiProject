import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { bindContentText } from '@/lib/shared';
import type { AppNotification, Category, ContentPage, Coupon, Garment, Order, ProfileStats, PublicConfig, RiderTasks, ServiceArea, SlotAvailability, TimeSlot, User } from '@/lib/types';

type PublicData = { config: PublicConfig; slots: TimeSlot[]; coupons?: Coupon[] };

const publicData = { queryKey: ['config'], queryFn: () => api<PublicData>('/config/public') };

export const usePublicConfig = () => useQuery({ ...publicData, select: (data: PublicData) => data.config });
export const useTimeSlots = () => useQuery({ ...publicData, select: (data: PublicData) => data.slots ?? [] });
// Offers currently running, the same list the website shows under "Available offers".
export const useCoupons = () => useQuery({ ...publicData, select: (data: PublicData) => data.coupons ?? [] });

export const useGarments = () =>
  useQuery({
    queryKey: ['garments'],
    queryFn: async () => (await api<{ data: Garment[] }>('/catalog/garments')).data,
  });

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api<{ data: Category[] }>('/catalog/categories')).data,
  });

export const usePage = (pageKey: string) =>
  useQuery({
    queryKey: ['content', pageKey],
    queryFn: async () => (await api<{ page: ContentPage }>(`/content/${pageKey}`)).page,
  });

export const useServiceAreas = () =>
  useQuery({
    queryKey: ['service-areas'],
    queryFn: async () => (await api<{ areas: ServiceArea[] }>('/service-areas')).areas,
  });

// Live capacity for one day. Never cached: slots fill up while the customer is choosing.
export const useSlotAvailability = (date: string | null, leg: 'pickup' | 'delivery') =>
  useQuery({
    queryKey: ['slots', leg, date],
    enabled: !!date,
    staleTime: 0,
    queryFn: async () => (await api<{ slots: SlotAvailability[] }>(`/orders/slots?date=${date}&leg=${leg}`)).slots,
  });

export const usePincodeCoverage = (pincode: string) =>
  useQuery({
    queryKey: ['coverage', pincode],
    enabled: /^[1-9]\d{5}$/.test(pincode),
    staleTime: 0,
    queryFn: () => api<{ serviceable: boolean; area: ServiceArea | null }>(`/service-areas/check?pincode=${pincode}`),
  });

type OrderPage = { orders: Order[]; hasMore: boolean; nextCursor: string | null };

// The customer's bookings, the same way the website's shared feed works: paged history plus a live
// list of active bookings, merged so a booking in progress is always visible and always current.
export const useMyOrders = () => {
  const { status, user } = useAuth();
  const enabled = status === 'signedIn' && user?.role !== 'rider';
  const history = useInfiniteQuery({
    queryKey: ['my-orders', 'history'],
    enabled,
    staleTime: 0,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api<OrderPage>(`/orders/my-orders${pageParam ? `?cursor=${pageParam}` : ''}`),
    getNextPageParam: last => (last.hasMore ? last.nextCursor : undefined),
  });
  const active = useQuery({
    queryKey: ['my-orders', 'active'],
    enabled,
    staleTime: 0,
    refetchInterval: 10_000,
    queryFn: async () => (await api<{ activeOrders: Order[] }>('/orders/my-active')).activeOrders,
  });
  const orders = useMemo(() => {
    if (!history.data) return undefined;
    const live = new Map((active.data ?? []).map(order => [order._id, order]));
    const listed = history.data.pages.flatMap(page => page.orders);
    const seen = new Set(listed.map(order => order._id));
    return [...(active.data ?? []).filter(order => !seen.has(order._id)), ...listed.map(order => live.get(order._id) ?? order)];
  }, [history.data, active.data]);
  return {
    orders,
    active: active.data,
    isPending: enabled && history.isPending,
    error: history.error,
    // True when the last live check failed, so screens can say the status shown may be out of date.
    stale: !!active.error,
    isRefetching: history.isRefetching && !history.isFetchingNextPage,
    refetch: () => Promise.all([history.refetch(), active.refetch()]),
    hasMore: !!history.hasNextPage,
    loadingMore: history.isFetchingNextPage,
    loadMore: () => void history.fetchNextPage(),
  };
};

export const useOrder = (id: string) =>
  useQuery({
    queryKey: ['order', id],
    staleTime: 0,
    refetchInterval: 10_000,
    queryFn: async () => (await api<{ order: Order }>(`/orders/${id}`)).order,
  });

export const useNotifications = () => {
  const { status } = useAuth();
  return useQuery({
    queryKey: ['notifications'],
    enabled: status === 'signedIn',
    refetchInterval: 30_000,
    queryFn: async () => {
      const result = await api<{ data: AppNotification[]; unreadCount: number }>('/notifications');
      return { items: result.data, unread: result.unreadCount };
    },
  });
};

export const useProfile = () => {
  const { status } = useAuth();
  return useQuery({
    queryKey: ['profile'],
    enabled: status === 'signedIn',
    staleTime: 0,
    queryFn: () => api<{ user: User; stats: ProfileStats }>('/auth/profile'),
  });
};

// Admin-managed wording for a page, resolved exactly like the website: `t(key)` reads the page's copy
// entries and fills live values such as {{config.supportPhone}}. `fallback` covers a missing entry.
export function usePageCopy(pageKey: string) {
  const page = usePage(pageKey);
  const config = usePublicConfig();
  const home = usePage('home');
  return useMemo(() => {
    const sections = page.data?.sections ?? [];
    const section = (key: string) => {
      const found = sections.find(item => item.key === key);
      return found && found.isVisible !== false ? found.content : null;
    };
    const bindings = { 'home.turnaroundHours': home.data?.sections.find(item => item.key === 'hero')?.content?.turnaroundHours };
    const text = (value: unknown): string => (value === undefined || value === null ? '' : bindContentText(value, config.data, bindings));
    const entries: { id: string; value: string }[] = section('copy')?.entries ?? [];
    const byId = new Map(entries.map(entry => [entry.id, entry.value]));
    const t = (key: string, fallback = '') => (byId.has(key) ? text(byId.get(key)) : fallback);
    return { t, text, section, ready: !!page.data && !!config.data, isPending: page.isPending || config.isPending, error: page.error ?? config.error, refetch: () => Promise.all([page.refetch(), config.refetch()]) };
  }, [page, config, home.data]);
}

// A rider's assigned pickups and deliveries, with the cash they are carrying. Kept fresh while the app is open.
export const useRiderTasks = () => {
  const { status, user } = useAuth();
  return useQuery({
    queryKey: ['rider-tasks'],
    enabled: status === 'signedIn' && user?.role === 'rider',
    staleTime: 0,
    refetchInterval: 30_000,
    queryFn: async () => {
      const result = await api<RiderTasks>('/orders/rider-tasks');
      return { tasks: result.tasks ?? [], cashInHand: result.cashInHand ?? 0, pendingHandoversCount: result.pendingHandoversCount ?? 0 };
    },
  });
};
