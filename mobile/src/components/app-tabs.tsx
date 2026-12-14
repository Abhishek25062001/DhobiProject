import { Tabs } from 'expo-router';
import { Bike, House, Package, ShoppingBasket, UserRound, type LucideIcon } from 'lucide-react-native';
import { useEffect, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Motion } from '@/components/motion';
import { Colors, Fonts } from '@/constants/theme';
import { usePricedBasket } from '@/context/basket';
import { useMyOrders, useNotifications, useRiderTasks } from '@/hooks/queries';
import { haptic } from '@/lib/haptics';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

type TabSet = Record<string, { label: string; icon: LucideIcon }>;
const CUSTOMER_TABS: TabSet = {
  index: { label: 'Home', icon: House },
  book: { label: 'Book', icon: ShoppingBasket },
  orders: { label: 'Orders', icon: Package },
  account: { label: 'Account', icon: UserRound },
};
const RIDER_TABS: TabSet = {
  index: { label: 'Tasks', icon: Bike },
  account: { label: 'Account', icon: UserRound },
};

function TabButton({ tab, focused, badge, onPress, onLongPress }: { tab: TabSet[string] | undefined; focused: boolean; badge: number; onPress: () => void; onLongPress: () => void }) {
  const active = useSharedValue(focused ? 1 : 0);
  const lift = useSharedValue(1);
  useEffect(() => {
    active.set(withSpring(focused ? 1 : 0, Motion.settle));
    if (focused) lift.set(withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, Motion.pop)));
  }, [focused, active, lift]);
  const pill = useAnimatedStyle(() => ({ opacity: active.get(), transform: [{ scaleX: interpolate(active.get(), [0, 1], [0.5, 1]) }] }));
  const icon = useAnimatedStyle(() => ({ transform: [{ scale: lift.get() }] }));
  if (!tab) return null;
  const tint = focused ? Colors.brand : Colors.slate[500];
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={`${tab.label}${badge > 0 ? `, ${badge}` : ''}`}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tab}>
      <View style={styles.iconWrap}>
        <Animated.View style={[styles.pill, pill]} />
        <Animated.View style={icon}>
          <tab.icon size={22} color={tint} strokeWidth={focused ? 2.4 : 2} />
        </Animated.View>
        {badge > 0 && (
          <View style={styles.badge}>
            <AppText style={styles.badgeText}>{badge > 9 ? '9+' : badge}</AppText>
          </View>
        )}
      </View>
      <AppText style={[styles.label, { color: tint, fontFamily: focused ? Fonts.bold : Fonts.medium }]}>{tab.label}</AppText>
    </Pressable>
  );
}

// The app's own tab bar: a solid surface that looks the same on every phone and system version,
// with a sliding highlight, a small bounce on the chosen icon, and live counts.
function TabBar({ state, emitter, navigateToTab, tabs, badges }: TabBarProps & { tabs: TabSet; badges: Record<string, number> }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        return (
          <TabButton
            key={route.key}
            tab={tabs[route.name]}
            focused={focused}
            badge={badges[route.name] ?? 0}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptic.select();
                navigateToTab(route.key);
              }
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          />
        );
      })}
    </View>
  );
}

function CustomerTabBar(props: TabBarProps) {
  const basket = usePricedBasket();
  const orders = useMyOrders();
  const notifications = useNotifications();
  return <TabBar {...props} tabs={CUSTOMER_TABS} badges={{ book: basket.pieces, orders: orders.active?.length ?? 0, account: notifications.data?.unread ?? 0 }} />;
}

function RiderTabBar(props: TabBarProps) {
  const tasks = useRiderTasks();
  const notifications = useNotifications();
  const open = (tasks.data?.tasks ?? []).filter(task => task.currentRiderLeg !== 'COMPLETED' && !['DELIVERED', 'CANCELLED'].includes(task.orderStatus)).length;
  return <TabBar {...props} tabs={RIDER_TABS} badges={{ index: open, account: notifications.data?.unread ?? 0 }} />;
}

export function RiderTabs() {
  return (
    <Tabs tabBar={props => <RiderTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Colors.background } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}

export default function AppTabs() {
  return (
    <Tabs tabBar={props => <CustomerTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Colors.background } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="book" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: Colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: 8, shadowColor: '#0f172a', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: -4 }, elevation: 12 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48 },
  iconWrap: { width: 60, height: 30, alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', width: 60, height: 30, borderRadius: 15, backgroundColor: Colors.primary[50] },
  label: { fontSize: 11, lineHeight: 14 },
  badge: { position: 'absolute', top: -3, right: 6, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.white },
  badgeText: { fontFamily: Fonts.bold, fontSize: 9, lineHeight: 12, color: Colors.white },
});
