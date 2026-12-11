import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/field';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useNotifications } from '@/hooks/queries';
import { api } from '@/lib/api';
import type { AppNotification } from '@/lib/types';

const when = (value: string) => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const notifications = useNotifications();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });

  const open = async (item: AppNotification) => {
    if (!item.isRead) void api(`/notifications/${item._id}/read`, { method: 'PATCH' }).then(refresh).catch(() => {});
    if (item.orderId) router.push(`/order/${item.orderId}`);
  };
  const readAll = () => void api('/notifications/read-all', { method: 'PATCH' }).then(refresh).catch(() => {});

  return (
    <Screen stack refreshing={notifications.isRefetching} onRefresh={() => void notifications.refetch()}>
      {notifications.isPending ? (
        <LoadingState label="Loading notifications" />
      ) : notifications.error ? (
        <ErrorState message={notifications.error.message} onRetry={() => void notifications.refetch()} />
      ) : notifications.data.items.length === 0 ? (
        <Card title="Nothing yet">
          <AppText variant="small">Order updates and offers will appear here.</AppText>
        </Card>
      ) : (
        <>
          {notifications.data.unread > 0 && <Button label={`Mark all ${notifications.data.unread} as read`} variant="secondary" onPress={readAll} />}
          {notifications.data.items.map(item => (
            <Pressable
              key={item._id}
              accessibilityRole="button"
              accessibilityLabel={`${item.isRead ? '' : 'Unread. '}${item.title}. ${item.message}`}
              onPress={() => void open(item)}
              style={({ pressed }) => [styles.item, !item.isRead && styles.unread, pressed && { opacity: 0.85 }]}>
              <View style={styles.header}>
                {!item.isRead && <View style={styles.dot} />}
                <AppText variant="heading" style={{ flex: 1 }}>{item.title}</AppText>
              </View>
              <AppText variant="body" color={Colors.slate[600]}>{item.message}</AppText>
              <AppText variant="small">{when(item.createdAt)}{item.orderId ? '  ·  View order' : ''}</AppText>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.xs, borderWidth: 1, borderColor: 'transparent', ...Shadow.card },
  unread: { borderColor: Colors.primary[200], backgroundColor: Colors.primary[50] },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.brand },
});
