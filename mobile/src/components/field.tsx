import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';

// fontSize 16 keeps iOS from zooming the field, matching the website fix.
export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="small" color={Colors.slate[700]}>{label}</AppText>
      <TextInput accessibilityLabel={label} placeholderTextColor={Colors.slate[400]} style={[styles.input, rest.multiline && styles.multiline, style]} {...rest} />
    </View>
  );
}

export function Card({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <View style={styles.card}>
      {!!title && <AppText variant="heading">{title}</AppText>}
      {children}
    </View>
  );
}

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <AppText variant={strong ? 'heading' : 'body'} color={strong ? undefined : Colors.slate[600]} style={{ flex: 1 }}>{label}</AppText>
      <AppText variant={strong ? 'heading' : 'bodyStrong'}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 50, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.lg, fontFamily: Fonts.regular, fontSize: 16, color: Colors.text, backgroundColor: Colors.slate[50] },
  multiline: { minHeight: 84, paddingTop: Spacing.md, textAlignVertical: 'top' },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, ...Shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
});
