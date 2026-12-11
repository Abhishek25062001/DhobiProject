import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';
import { mediaUrl } from '@/lib/content';
import type { MediaRef } from '@/lib/types';

const percent = (value: string | undefined, fallback: number) => {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : fallback;
};

// Renders an admin-managed image. Catalog artwork is a sprite sheet with a CSS-style crop
// (background-position / background-size), which is reproduced here with an oversized, offset image.
// `height` makes the frame a rectangle (size is then its width); the crop is worked out for that shape.
export function ManagedImage({ image, size, height: frameHeight = size, style }: { image?: MediaRef; size: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const uri = mediaUrl(image);
  const crop = image?.asset?.crop;
  const alt = image?.decorative ? undefined : image?.asset?.defaultAlt;
  const frame: StyleProp<ViewStyle> = [{ width: size, height: frameHeight, overflow: 'hidden', backgroundColor: Colors.slate[100] }, style];
  if (!uri) return <View style={frame} />;
  if (!crop) {
    return (
      <View style={frame}>
        <Image source={uri} style={{ width: size, height: frameHeight }} contentFit="cover" accessibilityLabel={alt} transition={150} />
      </View>
    );
  }
  const [sizeX, sizeY] = crop.size.split(/\s+/);
  const [posX, posY] = crop.position.split(/\s+/);
  const width = (size * percent(sizeX, 100)) / 100;
  const height = (frameHeight * percent(sizeY ?? sizeX, 100)) / 100;
  return (
    <View style={frame}>
      <Image
        source={uri}
        accessibilityLabel={alt}
        contentFit="fill"
        transition={150}
        style={{
          position: 'absolute',
          width,
          height,
          left: -((width - size) * percent(posX, 0)) / 100,
          top: -((height - frameHeight) * percent(posY, 0)) / 100,
        }}
      />
    </View>
  );
}
