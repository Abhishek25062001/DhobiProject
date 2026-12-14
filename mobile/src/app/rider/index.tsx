import { router } from 'expo-router';
import { Banknote, Building2, ChevronRight, MapPin, Phone, RefreshCw, Search, Truck, X, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chips } from '@/components/chips';
import { PressableScale, Rise, RollingNumber } from '@/components/motion';
import { StatusBadge } from '@/components/order-bits';
import { ErrorState, Screen, SkeletonCards } from '@/components/screen';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useRiderTasks } from '@/hooks/queries';
import { orderRef, rupees } from '@/lib/content';
import { amountDue, codDue, inTab, isPickupStage, pieces, type RiderTab } from '@/lib/rider';
import { dateLabel } from '@/lib/schedule';
import type { RiderTask } from '@/lib/types';

const TABS: { value: RiderTab; label: string }[] = [
  { value: 'pickups', label: 'Pickups' },
  { value: 'plant', label: 'At hub' },
  { value: 'deliveries', label: 'Deliveries' },
  { value: 'completed', label: 'Completed' },
  { value: 'all', label: 'All' },
];

function Stat({ icon: Icon, label, value, tint, onPress }: { icon: LucideIcon; label: string; value: number; tint: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} feedback="select" onPress={onPress} style={styles.stat}>
      <Icon size={18} color={tint} />
      <RollingNumber value={value} style={styles.statValue} />
      <AppText variant="small" style={{ fontSize: 11, lineHeight: 14, textAlign: 'center' }}>{label}</AppText>
    </PressableScale>
  );
}

function TaskCard({ task, index }: { task: RiderTask; index: number }) {
  const address = task.pickupAddress;
  const schedule = isPickupStage(task) ? task.pickupSchedule : task.deliverySchedule;
  const phone = address?.contactPhone || task.customer?.phone;
  const paid = task.payment?.status === 'PAID';
  return (
    <Rise index={index}>
      <PressableScale accessibilityRole="button" accessibilityLabel={`Order ${orderRef(task)}, ${task.customer?.name ?? 'customer'}. Open task.`} scaleTo={0.98} onPress={() => router.push(`/rider-task/${task._id}`)} style={styles.card}>
        <View style={styles.cardHead}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.inline}>
              <AppText variant="heading">Order {orderRef(task)}</AppText>
              {task.currentRiderLeg && task.currentRiderLeg !== 'COMPLETED' && (
                <View style={[styles.leg, task.currentRiderLeg === 'DELIVERY' && { backgroundColor: Colors.teal[50] }]}>
                  <AppText style={[styles.legText, task.currentRiderLeg === 'DELIVERY' && { color: Colors.teal[700] }]}>{task.currentRiderLeg === 'PICKUP' ? 'Pickup leg' : 'Delivery leg'}</AppText>
                </View>
              )}
            </View>
            <StatusBadge order={task} />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="heading">{rupees(task.pricingBreakdown?.grandTotal ?? 0)}</AppText>
            <AppText variant="small" color={paid ? Colors.teal[700] : '#92400e'} style={{ fontFamily: Fonts.bold, fontSize: 11 }}>{paid ? 'PAID' : codDue(task) ? `COLLECT ${rupees(amountDue(task))}` : 'PAYMENT PENDING'}</AppText>
          </View>
        </View>

        <View style={{ gap: 2 }}>
          <AppText variant="bodyStrong">{task.customer?.name || 'Customer'}</AppText>
          {address && (
            <View style={styles.inline}>
              <MapPin size={14} color={Colors.slate[400]} />
              <AppText variant="small" style={{ flex: 1 }} numberOfLines={2}>{address.flatAndBuilding}, {address.streetAndLandmark}, {address.city} {address.pincode}</AppText>
            </View>
          )}
          {schedule && <AppText variant="small" color={Colors.slate[700]}>{isPickupStage(task) ? 'Pickup' : 'Delivery'}: {dateLabel(schedule.date)}, {schedule.timeSlot}</AppText>}
          <AppText variant="small">{pieces(task)} {pieces(task) === 1 ? 'garment' : 'garments'}{task.logistics?.bagTagId ? `  ·  ${task.logistics.bagTagId}` : ''}</AppText>
        </View>

        <View style={styles.cardFoot}>
          {phone ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Call ${task.customer?.name ?? 'customer'}`} onPress={() => void Linking.openURL(`tel:${phone}`)} hitSlop={8} style={styles.call}>
              <Phone size={14} color={Colors.teal[700]} />
              <AppText variant="bodyStrong" color={Colors.teal[700]} style={{ fontSize: 13 }}>Call</AppText>
            </Pressable>
          ) : <View />}
          <View style={styles.inline}>
            <AppText variant="bodyStrong" color={Colors.brand} style={{ fontSize: 13 }}>Open task</AppText>
            <ChevronRight size={16} color={Colors.brand} />
          </View>
        </View>
      </PressableScale>
    </Rise>
  );
}

export default function RiderTasksScreen() {
  const { user } = useAuth();
  const feed = useRiderTasks();
  const [tab, setTab] = useState<RiderTab>('pickups');
  const [search, setSearch] = useState('');
  const tasks = useMemo(() => feed.data?.tasks ?? [], [feed.data]);
  const term = search.trim().toLowerCase();
  const matching = useMemo(
    () => (term ? tasks.filter(task => (task.orderNumber ?? '').toLowerCase().includes(term) || (task.customer?.name ?? '').toLowerCase().includes(term) || (task.pickupAddress?.contactPhone ?? '').includes(term)) : tasks),
    [tasks, term],
  );
  const count = (value: RiderTab) => matching.filter(task => inTab(task, value)).length;
  const visible = matching.filter(task => inTab(task, tab));
  const cash = feed.data?.cashInHand ?? 0;
  const handovers = feed.data?.pendingHandoversCount ?? 0;

  return (
    <Screen refreshing={feed.isRefetching} onRefresh={() => void feed.refetch()}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: Spacing.xs }}>
          <AppText variant="eyebrow">Rider</AppText>
          <AppText variant="title">Hello, {user?.name?.split(' ')[0] || 'rider'}</AppText>
          <AppText variant="small">Your doorstep pickups and deliveries</AppText>
        </View>
        <PressableScale accessibilityRole="button" accessibilityLabel="Sync tasks" onPress={() => void feed.refetch()} style={styles.sync}>
          <RefreshCw size={18} color={Colors.brand} />
        </PressableScale>
      </View>

      {feed.isPending ? (
        <SkeletonCards label="Loading your tasks" />
      ) : feed.error ? (
        <ErrorState message={feed.error.message} onRetry={() => void feed.refetch()} />
      ) : (
        <>
          {cash > 0 && (
            <Rise style={styles.cash}>
              <Banknote size={20} color="#b45309" />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong" color="#78350f">Cash in hand: {rupees(cash)}</AppText>
                <AppText variant="small" color="#78350f">{handovers} {handovers === 1 ? 'order' : 'orders'} pending hub handover. Hand this cash to the hub manager before you finish your shift.</AppText>
              </View>
            </Rise>
          )}

          <View style={styles.stats}>
            <Stat icon={Truck} label="Pickups pending" value={tasks.filter(task => inTab(task, 'pickups')).length} tint={Colors.brand} onPress={() => setTab('pickups')} />
            <Stat icon={Building2} label="At the hub" value={tasks.filter(task => inTab(task, 'plant')).length} tint={Colors.slate[600]} onPress={() => setTab('plant')} />
            <Stat icon={Truck} label="Deliveries" value={tasks.filter(task => inTab(task, 'deliveries')).length} tint={Colors.teal[600]} onPress={() => setTab('deliveries')} />
          </View>

          <View style={styles.search}>
            <Search size={18} color={Colors.slate[400]} />
            <TextInput accessibilityLabel="Search tasks" placeholder="Search order, customer, phone…" placeholderTextColor={Colors.slate[400]} value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" style={styles.searchInput} />
            {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')} hitSlop={10}><X size={18} color={Colors.slate[500]} /></Pressable>}
          </View>
          <Chips value={tab} onChange={setTab} options={TABS.map(item => ({ value: item.value, label: `${item.label} · ${count(item.value)}` }))} />

          {visible.length === 0 ? (
            <Rise style={styles.empty}>
              <AppText variant="heading">No tasks here</AppText>
              <AppText variant="small" style={{ textAlign: 'center' }}>All caught up. New tasks appear when the hub assigns them to you.</AppText>
            </Rise>
          ) : (
            visible.map((task, index) => <TaskCard key={task._id} task={task} index={index} />)
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  sync: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  cash: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start', backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.lg },
  stats: { flexDirection: 'row', gap: Spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 2, backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, paddingHorizontal: 4 },
  statValue: { fontFamily: Fonts.display, fontSize: 22, lineHeight: 28, color: Colors.slate[900] },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 48, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, paddingHorizontal: Spacing.md },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: 16, color: Colors.text, paddingVertical: 0 },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, ...Shadow.card },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leg: { backgroundColor: Colors.primary[50], borderRadius: Radius.pill, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  legText: { fontFamily: Fonts.bold, fontSize: 10, lineHeight: 14, color: Colors.brand },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: Spacing.md },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.md, height: 34, borderRadius: Radius.pill, backgroundColor: Colors.teal[50], borderWidth: 1, borderColor: Colors.teal[200] },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxl },
});
