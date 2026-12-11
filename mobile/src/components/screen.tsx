import type { ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Rise, Skeleton } from '@/components/motion';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';

// `stack` is for pushed screens that sit under a navigation header instead of the status bar.
// `sticky` lists the children (by position) that stay pinned to the top while the rest scrolls.
type Props = { children: ReactNode; refreshing?: boolean; onRefresh?: () => void; stack?: boolean; footer?: ReactNode; sticky?: number[] };

export function Screen({ children, refreshing = false, onRefresh, stack = false, footer, sticky }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, !stack && { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.root}
        contentInsetAdjustmentBehavior={stack ? 'automatic' : 'never'}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        stickyHeaderIndices={sticky}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: stack ? 0 : Spacing.lg,
          paddingBottom: stack ? Spacing.xxl + (footer ? 0 : insets.bottom) : insets.bottom + 96 + (footer ? 112 : 0),
          paddingHorizontal: Spacing.lg,
          gap: Spacing.xl,
        }}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.brand} colors={[Colors.brand]} /> : undefined}>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={styles.state} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={Colors.brand} />
      <AppText variant="small">{label}</AppText>
    </View>
  );
}

// Placeholder cards shown while a list loads, so the screen keeps its shape instead of flashing a spinner.
export function SkeletonCards({ count = 3, label = 'Loading' }: { count?: number; label?: string }) {
  return (
    <View style={{ gap: Spacing.lg }} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.skeletonCard}>
          <Skeleton width="55%" height={18} />
          <Skeleton width="85%" height={13} />
          <Skeleton width="35%" height={13} />
        </View>
      ))}
    </View>
  );
}

// Placeholder rows for the garment list: picture, two lines of text and the add control.
export function SkeletonRows({ count = 6, label = 'Loading' }: { count?: number; label?: string }) {
  return (
    <View style={styles.skeletonList} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.skeletonRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border }]}>
          <Skeleton width={52} height={52} radius={Radius.md} />
          <View style={{ flex: 1, gap: Spacing.sm }}>
            <Skeleton width="60%" height={15} />
            <Skeleton width="35%" height={12} />
          </View>
          <Skeleton width={92} height={36} radius={Radius.md} />
        </View>
      ))}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Rise style={styles.state}>
      <AppText variant="heading" style={{ textAlign: 'center' }}>We couldn’t load this</AppText>
      <AppText variant="small" style={{ textAlign: 'center' }}>{message}</AppText>
      <Button label="Try again" variant="secondary" onPress={onRetry} />
    </Rise>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  state: { paddingVertical: Spacing.xxl, alignItems: 'center', gap: Spacing.md },
  skeletonCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, ...Shadow.card },
  skeletonList: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
});
