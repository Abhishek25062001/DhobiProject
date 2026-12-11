import type { ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Colors, Spacing } from '@/constants/theme';

// `stack` is for pushed screens that sit under a navigation header instead of the status bar.
type Props = { children: ReactNode; refreshing?: boolean; onRefresh?: () => void; stack?: boolean; footer?: ReactNode };

export function Screen({ children, refreshing = false, onRefresh, stack = false, footer }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      {/* Keeps scrolling content from showing through the status bar. */}
      {!stack && <View style={[styles.statusBar, { height: insets.top }]} />}
      <ScrollView
      style={styles.root}
      contentInsetAdjustmentBehavior={stack ? 'automatic' : 'never'}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: (stack ? 0 : insets.top) + Spacing.lg, paddingBottom: stack ? Spacing.xxl + (footer ? 0 : insets.bottom) : insets.bottom + 96 + (footer ? 64 : 0), paddingHorizontal: Spacing.lg, gap: Spacing.xl }}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.brand} /> : undefined}>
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

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.state}>
      <AppText variant="heading" style={{ textAlign: 'center' }}>We couldn’t load this</AppText>
      <AppText variant="small" style={{ textAlign: 'center' }}>{message}</AppText>
      <Button label="Try again" variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, backgroundColor: Colors.background },
  state: { paddingVertical: Spacing.xxl, alignItems: 'center', gap: Spacing.md },
});
