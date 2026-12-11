import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Bell, ChevronRight, FileText, Handshake, LogOut, Mail, MapPin, MapPinned, Phone, ReceiptText, Shield, UserRound, type LucideIcon } from 'lucide-react-native';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PressableScale, Rise, Skeleton } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useNotifications, usePage, usePublicConfig } from '@/hooks/queries';
import { safeContentLink } from '@/lib/shared';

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

export default function AccountScreen() {
  const { status, user, signOut } = useAuth();
  const config = usePublicConfig();
  const global = usePage('global');
  const notifications = useNotifications();
  const unread = notifications.data?.unread ?? 0;
  const go = (href: Href) => () => router.push(href);

  // The partner portal link is managed with the website's footer links.
  const footerLinks: { label?: string; href?: string }[] = global.data?.sections.find(section => section.key === 'footerLinks')?.content?.items ?? [];
  const external = footerLinks.filter(link => /^https:\/\//.test(link.href ?? '') && safeContentLink(link.href));

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your basket stays on this phone.', [
      { text: 'Stay signed in', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  const information: Item[] = [
    { icon: ReceiptText, label: 'Rate card', detail: 'Per-garment prices for every service', onPress: go('/pricing') },
    { icon: MapPinned, label: 'Service areas', detail: 'Check your pincode', onPress: go('/areas') },
    { icon: Shield, label: 'Privacy Policy', onPress: go('/legal/privacy') },
    { icon: FileText, label: 'Terms of Service', onPress: go('/legal/terms') },
    ...external.map(link => ({ icon: Handshake, label: link.label || 'Partner portal', detail: 'Opens in your browser', onPress: () => void Linking.openURL(link.href!) })),
  ];

  return (
    <Screen>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">Account</AppText>
        <AppText variant="title">{status === 'signedIn' ? `Hello, ${user?.name?.split(' ')[0] || 'there'}` : 'Welcome'}</AppText>
      </View>

      {status === 'loading' ? (
        <Skeleton height={96} radius={Radius.lg} />
      ) : status === 'signedOut' ? (
        <Rise style={styles.card}>
          <AppText variant="heading">Sign in to IndoDhobi</AppText>
          <AppText variant="small">Track pickups, reuse saved addresses and see your invoices.</AppText>
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
          <Button label="Create account" variant="secondary" onPress={() => router.push('/register')} />
        </Rise>
      ) : (
        <>
          <Rise>
            <PressableScale accessibilityRole="button" accessibilityLabel="Edit profile" scaleTo={0.98} onPress={go('/profile')} style={[styles.card, styles.profile]}>
              {user?.profileImage?.url ? (
                <Image source={user.profileImage.url} style={styles.avatar} contentFit="cover" transition={200} />
              ) : (
                <View style={[styles.avatar, styles.avatarEmpty]}><AppText style={styles.initials}>{(user?.name ?? 'I').trim().charAt(0).toUpperCase()}</AppText></View>
              )}
              <View style={{ flex: 1 }}>
                <AppText variant="heading">{user?.name || 'IndoDhobi customer'}</AppText>
                {!!user?.phone && <AppText variant="small">{user.phone}</AppText>}
                {!!user?.email && <AppText variant="small" numberOfLines={1}>{user.email}</AppText>}
              </View>
              <ChevronRight size={18} color={Colors.slate[400]} />
            </PressableScale>
          </Rise>
          <Menu
            index={1}
            title="Your account"
            items={[
              { icon: Bell, label: 'Notifications', detail: unread > 0 ? `${unread} unread` : 'Order updates and offers', badge: unread, onPress: go('/notifications') },
              { icon: UserRound, label: 'Profile', detail: 'Name, photo and alternate numbers', onPress: go('/profile') },
              { icon: MapPin, label: 'Saved addresses', detail: `${user?.addresses?.length ?? 0} saved`, onPress: go('/addresses') },
            ]}
          />
        </>
      )}

      <Menu index={2} title="Information" items={information} />

      {config.data && (
        <Menu
          index={3}
          title="Need help?"
          items={[
            { icon: Phone, label: `Call ${config.data.supportPhone}`, detail: config.data.supportHours, onPress: () => void Linking.openURL(`tel:${config.data.supportPhone.replace(/\s+/g, '')}`) },
            { icon: Mail, label: config.data.supportEmail, detail: 'Email customer care', onPress: () => void Linking.openURL(`mailto:${config.data.supportEmail}`) },
          ]}
        />
      )}

      {status === 'signedIn' && <Menu index={4} title="Session" items={[{ icon: LogOut, label: 'Sign out', tint: '#be123c', onPress: confirmSignOut }]} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, ...Shadow.card },
  profile: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.slate[100] },
  avatarEmpty: { backgroundColor: Colors.primary[100], alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: Fonts.display, fontSize: 22, lineHeight: 28, color: Colors.brand },
  menu: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  itemIcon: { width: 36, height: 36, borderRadius: Radius.md, backgroundColor: Colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: Fonts.bold, fontSize: 11, lineHeight: 14, color: Colors.white },
});
