import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';

type Props = Omit<PressableProps, 'children'> & { label: string; variant?: 'primary' | 'secondary'; loading?: boolean };

export function Button({ label, variant = 'primary', loading, disabled, style, ...rest }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={state => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        state.pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        (disabled || loading) && { opacity: 0.6 },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={primary ? Colors.white : Colors.brand} />
      ) : (
        <AppText style={[styles.label, { color: primary ? Colors.white : Colors.brand }]}>{label}</AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 50, borderRadius: Radius.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: Colors.brand },
  secondary: { backgroundColor: Colors.primary[50], borderWidth: 1, borderColor: Colors.primary[200] },
  label: { fontFamily: Fonts.bold, fontSize: 15 },
});
