import { ActivityIndicator, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { PressableScale } from '@/components/motion';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';

type Props = Omit<PressableProps, 'children' | 'style'> & { label: string; variant?: 'primary' | 'secondary' | 'danger'; loading?: boolean; style?: StyleProp<ViewStyle> };

export function Button({ label, variant = 'primary', loading, disabled, style, ...rest }: Props) {
  const primary = variant === 'primary';
  const tint = primary ? Colors.white : variant === 'danger' ? Colors.danger : Colors.brand;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      style={[styles.base, primary ? styles.primary : variant === 'danger' ? styles.danger : styles.secondary, (disabled || loading) && { opacity: 0.6 }, style]}
      {...rest}>
      {loading ? <ActivityIndicator color={tint} /> : <AppText style={[styles.label, { color: tint }]}>{label}</AppText>}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 50, borderRadius: Radius.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: Colors.brand, shadowColor: Colors.brand, shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  secondary: { backgroundColor: Colors.primary[50], borderWidth: 1, borderColor: Colors.primary[200] },
  danger: { backgroundColor: '#fff1f2', borderWidth: 1, borderColor: '#fecdd3' },
  label: { fontFamily: Fonts.bold, fontSize: 15 },
});
