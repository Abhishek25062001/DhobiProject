import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Bell, Bike, Megaphone, PackageCheck, ShoppingBag, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/field';
import { PressableScale, Rise } from '@/components/motion';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useNotifications } from '@/hooks/queries';
import { api } from '@/lib/api';
import type { AppNotification } from '@/lib/types';

const ICONS: Record<string, { icon: LucideIcon; color: string; tint: string }> = {
  ORDER_UPDATE: { icon: PackageCheck, color: Colors.brand, tint: Colors.primary[50] },
  RIDER_ASSIGNED: { icon: Bike, color: Colors.teal[700], tint: Colors.teal[50] },
  BAG_REMINDER: { icon: ShoppingBag, color: '#b45309', tint: '#fffbeb' },
  PROMO: { icon: Megaphone, color: '#be185d', tint: '#fdf2f8' },
  SYSTEM_ALERT: { icon: TriangleAlert, color: '#be123c', tint: '#fff1f2' },
};

function ago(value: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  if (minutes < 10080) return `${Math.round(minutes / 1440)}d ago`;
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const notifications = useNotifications();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });

  // Same destinations as the website: a link inside the site (such as a bag reminder) opens that place in the app.
  const open = (item: AppNotification) => {
    if (!item.isRead) void api(`/notifications/${item._id}/read`, { method: 'PATCH' }).then(refresh).catch(() => {});
    // A rider's notification about an order opens that task; the customer screens are not theirs.
    if (user?.role === 'rider') {
      if (item.orderId) router.push(`/rider-task/${item.orderId}`);
      return;
    }
    const path = typeof item.link === 'string' && item.link.startsWith('/') ? item.link.split(/[?#]/)[0] : '';
    if (path === '/book') {
      router.dismissAll();
      router.navigate('/book');
    } else if (path === '/pricing') router.push('/pricing');
    else if (path === '/operational-areas' || path === '/service-areas') router.push('/areas');
    else if (item.orderId) router.push(`/order/${item.orderId}`);
    else if (path === '/my-orders' || item.orderNumber) {
      router.dismissAll();
      router.navigate('/orders');
    }
  };
  const readAll = () => void api('/notifications/read-all', { method: 'PATCH' }).then(refresh).catch(() => {});

  return (
    <Screen stack refreshing={notifications.isRefetching} onRefresh={() => void notifications.refetch()}>
      {notifications.isPending ? (
        <SkeletonCards count={4} label="Loading notifications" />
      ) : notifications.error ? (
        <ErrorState message={notifications.error.message} onRetry={() => void notifications.refetch()} />
      ) : notifications.data.items.length === 0 ? (
        <Rise>
          <Card>
            <View style={{ alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.lg }}>
              <Bell size={28} color={Colors.slate[300]} />
              <AppText variant="heading">Nothing yet</AppText>
              <AppText variant="small">Order updates and offers will appear here.</AppText>
            </View>
          </Card>
        </Rise>
      ) : (
        <>
          {notifications.data.unread > 0 && <Button label={`Mark all ${notifications.data.unread} as read`} variant="secondary" onPress={readAll} />}
          {notifications.data.items.map((item, index) => {
            const look = ICONS[item.type] ?? { icon: Bell, color: Colors.slate[600], tint: Colors.slate[100] };
            return (
              <Rise key={item._id} index={index}>
                <PressableScale accessibilityRole="button" accessibilityLabel={`${item.isRead ? '' : 'Unread. '}${item.title}. ${item.message}`} scaleTo={0.98} onPress={() => open(item)} style={[styles.item, !item.isRead && styles.unread]}>
                  <View style={[styles.icon, { backgroundColor: look.tint }]}><look.icon size={18} color={look.color} /></View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.header}>
                      <AppText variant="heading" style={{ flex: 1, fontSize: 15 }}>{item.title}</AppText>
                      {!item.isRead && <View style={styles.dot} />}
                    </View>
                    <AppText variant="body" color={Colors.slate[600]}>{item.message}</AppText>
                    <View style={styles.meta}>
                      <AppText variant="small">{ago(item.createdAt)}</AppText>
                      {!!item.orderNumber && <View style={styles.chip}><AppText variant="small" color={Colors.slate[700]} style={{ fontSize: 11 }}>#{item.orderNumber.slice(-6)}</AppText></View>}
                    </View>
                  </View>
                </PressableScale>
              </Rise>
            );
          })}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, borderWidth: 1, borderColor: 'transparent', ...Shadow.card },
  unread: { borderColor: Colors.primary[200], backgroundColor: Colors.primary[50] },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.brand },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: 2 },
  chip: { backgroundColor: Colors.slate[100], borderRadius: Radius.sm, paddingHorizontal: 6, paddingVertical: 1 },
});
