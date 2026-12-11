import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import type { AppNotification, Category, ContentPage, Garment, Order, PublicConfig, ServiceArea, SlotAvailability, TimeSlot } from '@/lib/types';

type PublicData = { config: PublicConfig; slots: TimeSlot[] };

const publicData = { queryKey: ['config'], queryFn: () => api<PublicData>('/config/public') };

export const usePublicConfig = () => useQuery({ ...publicData, select: (data: PublicData) => data.config });
export const useTimeSlots = () => useQuery({ ...publicData, select: (data: PublicData) => data.slots ?? [] });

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

export const useMyOrders = () => {
  const { status } = useAuth();
  return useQuery({
    queryKey: ['my-orders'],
    enabled: status === 'signedIn',
    staleTime: 0,
    queryFn: async () => (await api<{ orders: Order[] }>('/orders/my-orders')).orders,
  });
};

export const useOrder = (id: string) =>
  useQuery({
    queryKey: ['order', id],
    staleTime: 0,
    refetchInterval: 30_000,
    queryFn: async () => (await api<{ order: Order }>(`/orders/${id}`)).order,
  });

export const useNotifications = () => {
  const { status } = useAuth();
  return useQuery({
    queryKey: ['notifications'],
    enabled: status === 'signedIn',
    refetchInterval: 60_000,
    queryFn: async () => {
      const result = await api<{ data: AppNotification[]; unreadCount: number }>('/notifications');
      return { items: result.data, unread: result.unreadCount };
    },
  });
};
