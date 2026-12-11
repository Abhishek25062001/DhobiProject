import { StyleSheet, Text, type TextProps } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'small' | 'eyebrow';

export function AppText({ variant = 'body', color, style, ...rest }: TextProps & { variant?: Variant; color?: string }) {
  return <Text style={[styles[variant], color ? { color } : null, style]} {...rest} />;
}

const styles = StyleSheet.create({
  display: { fontFamily: Fonts.display, fontSize: 36, lineHeight: 40, color: Colors.slate[900], letterSpacing: -0.5 },
  title: { fontFamily: Fonts.display, fontSize: 24, lineHeight: 30, color: Colors.slate[900], letterSpacing: -0.3 },
  heading: { fontFamily: Fonts.bold, fontSize: 16, lineHeight: 22, color: Colors.slate[900] },
  body: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 22, color: Colors.text },
  bodyStrong: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 22, color: Colors.text },
  small: { fontFamily: Fonts.medium, fontSize: 13, lineHeight: 18, color: Colors.textMuted },
  eyebrow: { fontFamily: Fonts.bold, fontSize: 11, lineHeight: 16, color: Colors.brand, letterSpacing: 1.2, textTransform: 'uppercase' },
});
