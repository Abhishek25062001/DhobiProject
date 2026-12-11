import { Image } from 'expo-image';
import { MoveHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { ContentIcon } from '@/components/content-icon';
import { ManagedImage } from '@/components/managed-image';
import { Motion, Rise } from '@/components/motion';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { mediaUrl } from '@/lib/content';
import { visibleContentItems } from '@/lib/shared';
import type { MediaRef } from '@/lib/types';

type Content = Record<string, any> | null | undefined;
type Text = (value: unknown) => string;

// Eyebrow, two-tone title and intro: the heading every website section shares.
export function SectionHeading({ content, text, fallback }: { content: Content; text: Text; fallback?: { eyebrow?: string; plain?: string; accent?: string } }) {
  const eyebrow = text(content?.eyebrow) || fallback?.eyebrow;
  const plain = text(content?.plain) || fallback?.plain;
  const accent = text(content?.accent) || fallback?.accent;
  if (!eyebrow && !plain && !accent) return null;
  return (
    <View style={{ gap: Spacing.xs }}>
      {!!eyebrow && <AppText variant="eyebrow">{eyebrow}</AppText>}
      <AppText variant="title" accessibilityRole="header">
        {plain} <AppText variant="title" color={Colors.brand}>{accent}</AppText>{content?.suffix ? ` ${text(content.suffix)}` : ''}
      </AppText>
      {!!content?.intro && <AppText variant="small">{text(content.intro)}</AppText>}
    </View>
  );
}

// The website's assurance strip (fabric guarantee, verified riders and so on).
export function Assurances({ content, text }: { content: Content; text: Text }) {
  const items: any[] = visibleContentItems(content?.items);
  if (!items.length) return null;
  return (
    <View style={styles.assurances}>
      {items.map((item, index) => (
        <Rise key={item.id ?? index} index={index} style={styles.assurance}>
          <View style={styles.assuranceIcon}>{item.image ? <ManagedImage image={item.image} size={24} style={{ backgroundColor: 'transparent' }} /> : <ContentIcon name={item.icon} size={20} />}</View>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong" style={{ fontSize: 13, lineHeight: 18 }}>{text(item.title)}</AppText>
            <AppText variant="small" style={{ fontSize: 12, lineHeight: 16 }}>{text(item.description)}</AppText>
          </View>
        </Rise>
      ))}
    </View>
  );
}

// Admin-written text sections (legal additions, custom home sections).
export function TextBlocks({ content, text }: { content: Content; text: Text }) {
  if (!content) return null;
  const items: any[] = visibleContentItems(content.items);
  return (
    <View style={styles.blocks}>
      <SectionHeading content={content} text={text} />
      {items.map((item, index) => (
        <View key={item.id ?? index} style={{ gap: Spacing.sm }}>
          {!!item.title && <AppText variant="heading">{text(item.title)}</AppText>}
          {!!mediaUrl(item.image) && <Image source={mediaUrl(item.image)} style={styles.blockImage} contentFit="cover" transition={200} accessibilityLabel={item.image?.asset?.defaultAlt} />}
          {(item.paragraphs ?? []).map((paragraph: string, row: number) => (
            <AppText key={row} color={Colors.slate[600]}>{text(paragraph)}</AppText>
          ))}
        </View>
      ))}
    </View>
  );
}

// Before and after, with a handle the customer drags across the picture.
export function CompareSlider({ before, after, beforeLabel, afterLabel, help }: { before: MediaRef; after: MediaRef; beforeLabel: string; afterLabel: string; help: string }) {
  const [width, setWidth] = useState(0);
  const position = useSharedValue(0.5);
  const start = useSharedValue(0.5);
  const grip = useSharedValue(1);
  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      start.set(position.get());
      grip.set(withSpring(1.15, Motion.press));
    })
    .onUpdate(event => {
      if (width > 0) position.set(Math.min(0.96, Math.max(0.04, start.get() + event.translationX / width)));
    })
    .onFinalize(() => {
      grip.set(withSpring(1, Motion.pop));
    });
  const clip = useAnimatedStyle(() => ({ width: position.get() * width }));
  const divider = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() * width - 1 }] }));
  const knob = useAnimatedStyle(() => ({ transform: [{ scale: grip.get() }] }));
  const beforeUri = mediaUrl(before);
  const afterUri = mediaUrl(after);
  if (!beforeUri || !afterUri) return null;
  return (
    <View style={{ gap: Spacing.sm }}>
      <GestureDetector gesture={pan}>
        <View style={styles.compare} onLayout={event => setWidth(event.nativeEvent.layout.width)} accessibilityRole="adjustable" accessibilityLabel={help}>
          <Image source={afterUri} style={StyleSheet.absoluteFill} contentFit="contain" transition={250} />
          <Animated.View style={[styles.compareClip, clip]}>
            <Image source={beforeUri} style={{ width, height: '100%' }} contentFit="contain" transition={250} />
          </Animated.View>
          <View style={[styles.compareTag, { left: Spacing.md }]}><AppText variant="small" color={Colors.slate[700]}>{beforeLabel}</AppText></View>
          <View style={[styles.compareTag, { right: Spacing.md }]}><AppText variant="small" color={Colors.brand}>{afterLabel}</AppText></View>
          {width > 0 && (
            <Animated.View style={[styles.compareDivider, divider]}>
              <Animated.View style={[styles.compareKnob, knob]}><MoveHorizontal size={18} color={Colors.brand} /></Animated.View>
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      {!!help && <AppText variant="small" style={{ textAlign: 'center' }}>{help}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  assurances: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  assurance: { flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  assuranceIcon: { width: 40, height: 40, borderRadius: Radius.md, backgroundColor: Colors.primary[100], alignItems: 'center', justifyContent: 'center' },
  blocks: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.lg, borderWidth: 1, borderColor: Colors.border },
  blockImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.md, backgroundColor: Colors.slate[100] },
  compare: { height: 300, borderRadius: Radius.xl, backgroundColor: Colors.primary[50], overflow: 'hidden' },
  compareClip: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden', backgroundColor: Colors.slate[100] },
  compareTag: { position: 'absolute', top: Spacing.md, backgroundColor: Colors.white, borderRadius: Radius.pill, paddingHorizontal: Spacing.md, paddingVertical: 4, ...Shadow.card },
  compareDivider: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 2, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  compareKnob: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', ...Shadow.card },
});
