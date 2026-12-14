import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Bell, Bike, ChevronRight, FileText, LogOut, Mail, MapPinned, Phone, Shield, type LucideIcon } from 'lucide-react-native';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PressableScale, Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useNotifications, usePublicConfig } from '@/hooks/queries';

type Item = { icon: LucideIcon; label: string; detail?: string; badge?: number; onPress: () => void; tint?: string };

function Menu({ title, items, index }: { title: string; items: Item[]; index: number }) {
  return (
    <Rise index={index} style={{ gap: Spacing.sm }}>
      <AppText variant="eyebrow" color={Colors.slate[500]}>{title}</AppText>
      <View style={styles.menu}>
        {items.map((item, row) => (
          <PressableScale key={item.label} accessibilityRole="button" accessibilityLabel={`${item.label}${item.badge ? `, ${item.badge} new` : ''}`} scaleTo={0.98} onPress={item.onPress} style={[styles.item, row > 0 && styles.divider]}>
            <View style={[styles.itemIcon, item.tint ? { backgroundColor: '#fff1f2' } : null]}><item.icon size={18} color={item.tint ?? Colors.brand} /></View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong" color={item.tint}>{item.label}</AppText>
              {!!item.detail && <AppText variant="small" numberOfLines={1}>{item.detail}</AppText>}
            </View>
            {!!item.badge && <View style={styles.badge}><AppText style={styles.badgeText}>{item.badge > 9 ? '9+' : item.badge}</AppText></View>}
            <ChevronRight size={18} color={Colors.slate[400]} />
          </PressableScale>
        ))}
      </View>
    </Rise>
  );
}

export default function RiderAccountScreen() {
  const { user, signOut } = useAuth();
  const config = usePublicConfig();
  const notifications = useNotifications();
  const unread = notifications.data?.unread ?? 0;
  const rider = user?.riderDetails;

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You will stop receiving your tasks on this phone until you sign in again.', [
      { text: 'Stay signed in', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <Screen>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">Rider account</AppText>
        <AppText variant="title">{user?.name || 'IndoDhobi rider'}</AppText>
      </View>

      <Rise style={styles.card}>
        {user?.profileImage?.url ? (
          <Image source={user.profileImage.url} style={styles.avatar} contentFit="cover" transition={200} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}><Bike size={26} color={Colors.brand} /></View>
        )}
        <View style={{ flex: 1, gap: 1 }}>
          {!!user?.phone && <AppText variant="bodyStrong">{user.phone}</AppText>}
          {!!user?.email && <AppText variant="small" numberOfLines={1}>{user.email}</AppText>}
          <AppText variant="small">{[rider?.vehicleType, rider?.vehicleNumber].filter(Boolean).join(' · ') || 'Vehicle not recorded'}</AppText>
          <AppText variant="small">Zone: {rider?.assignedZone || 'All zones'}</AppText>
        </View>
      </Rise>
      <AppText variant="small">Your vehicle and zone are managed by the hub. Ask the hub manager to change them.</AppText>

      <Menu index={1} title="Updates" items={[{ icon: Bell, label: 'Notifications', detail: unread > 0 ? `${unread} unread` : 'Messages from the hub', badge: unread, onPress: () => router.push('/notifications') }]} />

      {config.data && (
        <Menu
          index={2}
          title="Hub support"
          items={[
            { icon: Phone, label: `Call ${config.data.supportPhone}`, detail: config.data.supportHours, onPress: () => void Linking.openURL(`tel:${config.data.supportPhone.replace(/\s+/g, '')}`) },
            { icon: Mail, label: config.data.supportEmail, detail: 'Email the hub', onPress: () => void Linking.openURL(`mailto:${config.data.supportEmail}`) },
          ]}
        />
      )}

      <Menu
        index={3}
        title="Information"
        items={[
          { icon: MapPinned, label: 'Service areas', onPress: () => router.push('/areas') },
          { icon: Shield, label: 'Privacy Policy', onPress: () => router.push('/legal/privacy') },
          { icon: FileText, label: 'Terms of Service', onPress: () => router.push('/legal/terms') },
        ]}
      />

      <Menu index={4} title="Session" items={[{ icon: LogOut, label: 'Sign out', tint: '#be123c', onPress: confirmSignOut }]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, ...Shadow.card },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.slate[100] },
  avatarEmpty: { backgroundColor: Colors.primary[100], alignItems: 'center', justifyContent: 'center' },
  menu: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  itemIcon: { width: 36, height: 36, borderRadius: Radius.md, backgroundColor: Colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: Fonts.bold, fontSize: 11, lineHeight: 14, color: Colors.white },
});
