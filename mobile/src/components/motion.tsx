import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type DimensionValue, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutDown,
  FadeOutUp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { Colors, Radius } from '@/constants/theme';
import { haptic } from '@/lib/haptics';

// One motion vocabulary for the whole app, so every screen moves the same way.
// Reanimated follows the phone's "Reduce Motion" setting on its own.
export const Motion = {
  press: { mass: 1, stiffness: 520, damping: 30 },
  pop: { mass: 1, stiffness: 380, damping: 18 },
  settle: { mass: 1, stiffness: 260, damping: 26 },
  ease: Easing.bezier(0.22, 1, 0.36, 1),
} as const;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  feedback?: 'tap' | 'select' | 'none';
};

// A touch target that sinks slightly under the finger and springs back, with a light haptic.
export function PressableScale({ children, style, scaleTo = 0.97, feedback = 'tap', onPressIn, onPressOut, onPress, disabled, ...rest }: PressableScaleProps) {
  const pressed = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(pressed.get(), [0, 1], [1, scaleTo]) }] }));
  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={event => {
        pressed.set(withTiming(1, { duration: 90 }));
        onPressIn?.(event);
      }}
      onPressOut={event => {
        pressed.set(withSpring(0, Motion.press));
        onPressOut?.(event);
      }}
      onPress={event => {
        if (feedback === 'tap') haptic.tap();
        else if (feedback === 'select') haptic.select();
        onPress?.(event);
      }}
      style={[style, animated]}
      {...rest}>
      {children}
    </AnimatedPressable>
  );
}

// Content rises into place as it appears. `index` staggers siblings; the stagger is capped so long lists never feel slow.
export function Rise({ children, index = 0, style, from = 'below' }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle>; from?: 'below' | 'above' }) {
  const delay = Math.min(index, 8) * 45;
  const entering = (from === 'below' ? FadeInDown : FadeInUp).duration(420).delay(delay).easing(Motion.ease);
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

// Content that appears or disappears inside a screen (an error line, a revealed form) fades instead of jumping.
export function Reveal({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(140)} style={style}>
      {children}
    </Animated.View>
  );
}

// Loading placeholder with a light sweep, shaped like the content it stands in for.
export function Skeleton({ width = '100%', height = 16, radius = Radius.sm, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [span, setSpan] = useState(0);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withRepeat(withTiming(1, { duration: 1150, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [progress]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(progress.get(), [0, 1], [-span, span]) }] }));
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLayout={event => setSpan(event.nativeEvent.layout.width)}
      style={[{ width, height, borderRadius: radius, backgroundColor: Colors.slate[200], overflow: 'hidden' }, style]}>
      {span > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, sweep]}>
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
}

// A number that rolls up when it grows and down when it shrinks.
export function RollingNumber({ value, style, format = String }: { value: number; style?: StyleProp<TextStyle>; format?: (value: number) => string }) {
  const [previous, setPrevious] = useState(value);
  const [direction, setDirection] = useState<1 | -1>(1);
  if (value !== previous) {
    setDirection(value > previous ? 1 : -1);
    setPrevious(value);
  }
  const entering = (direction === 1 ? FadeInDown : FadeInUp).duration(180);
  const exiting = (direction === 1 ? FadeOutUp : FadeOutDown).duration(140);
  return (
    <View style={styles.rolling}>
      <Animated.Text key={value} entering={entering} exiting={exiting} style={style} allowFontScaling={false}>
        {format(value)}
      </Animated.Text>
    </View>
  );
}

// A soft ring that keeps expanding from a point, marking what is happening right now.
export function Pulse({ size, color = Colors.brand }: { size: number; color?: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false));
  }, [progress]);
  const ring = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, 1], [0.45, 0]), transform: [{ scale: interpolate(progress.get(), [0, 1], [1, 2.4]) }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, ring]} />;
}

// The confirmation tick: the badge pops in, a ring radiates once, then the tick lands.
export function SuccessBadge({ size = 88, color = Colors.teal[500] }: { size?: number; color?: string }) {
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.set(withDelay(180, withSequence(withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }), withTiming(0, { duration: 0 }))));
    haptic.success();
  }, [ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: interpolate(ring.get(), [0, 0.1, 1], [0, 0.5, 0]), transform: [{ scale: interpolate(ring.get(), [0, 1], [1, 1.9]) }] }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="image" accessibilityLabel="Confirmed">
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, ringStyle]} />
      <Animated.View entering={ZoomIn.springify().mass(Motion.pop.mass).stiffness(Motion.pop.stiffness).damping(Motion.pop.damping)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View entering={ZoomIn.delay(220).springify().mass(Motion.pop.mass).stiffness(Motion.pop.stiffness).damping(Motion.pop.damping)}>
          <Check size={size * 0.5} color={Colors.white} strokeWidth={3} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  rolling: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
