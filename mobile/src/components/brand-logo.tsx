import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { Colors, Fonts } from '@/constants/theme';

// Same hanger geometry as the website (client/src/branding/identity.mjs).
const HANGER_PATH =
  'M25 16C25 6.7 39 6.7 39 16C39 22 32 22 32 28L9.5 43.5C4.3 47.1 7 53.6 13 52.3L22 50.3M32 28L54.5 43.5C59.7 47.1 57 53.6 51 52.3L42 50.3';

export function BrandMark({ size = 32, color = Colors.brand }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Path d={HANGER_PATH} stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function BrandLogo({ name = 'Indo', accent = 'Dhobi' }: { name?: string; accent?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityRole="header" accessibilityLabel={`${name}${accent}`}>
      <BrandMark />
      <AppText style={{ fontFamily: Fonts.display, fontSize: 22, color: Colors.slate[900], letterSpacing: -0.4 }}>
        {name}
        <AppText style={{ fontFamily: Fonts.display, fontSize: 22, color: Colors.brand }}>{accent}</AppText>
      </AppText>
    </View>
  );
}
