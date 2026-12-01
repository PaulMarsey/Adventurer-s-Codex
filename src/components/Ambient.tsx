import { memo, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useStore } from '@/lib/store';
import { color } from './theme';

export const nativeDriver = Platform.OS !== 'web';
const isWeb = Platform.OS === 'web';

/**
 * An endless CSS animation, for the web only. There a JavaScript-driven Animated
 * value re-renders its component on every frame, and that steady stream of
 * updates can stop a long screen (a session with pages of notes) from ever
 * finishing its first render. The browser runs CSS animations without React.
 * Use it inside StyleSheet.create, which is where the web supports keyframes.
 */
export function cssLoop(
  frames: Record<string, Record<string, string | number>>,
  ms: number,
  { alternate = false, linear = false }: { alternate?: boolean; linear?: boolean } = {},
): ViewStyle {
  return {
    animationKeyframes: [frames],
    animationDuration: `${ms}ms`,
    animationIterationCount: 'infinite',
    animationDirection: alternate ? 'alternate' : 'normal',
    animationTimingFunction: linear ? 'linear' : 'ease-in-out',
  } as ViewStyle;
}

const webTwinkle = isWeb
  ? StyleSheet.create({
      rise: cssLoop({ '0%': { opacity: 0 }, '100%': { opacity: 1 } }, 2800, { alternate: true }),
      fall: cssLoop({ '0%': { opacity: 1 }, '100%': { opacity: 0.25 } }, 2800, { alternate: true }),
    })
  : null;

/** Follows the device's reduce-motion setting. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduced(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

// One slow pulse shared by every starfield on screen, so many screens cost one animation.
const twinkle = new Animated.Value(0);
let loop: Animated.CompositeAnimation | null = null;
let users = 0;

function useTwinkle(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    users++;
    if (!loop) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(twinkle, { toValue: 1, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
          Animated.timing(twinkle, { toValue: 0, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
        ]),
      );
      loop.start();
    }
    return () => {
      users--;
      if (users === 0 && loop) {
        loop.stop();
        loop = null;
      }
    };
  }, [enabled]);
}

type Star = { x: number; y: number; r: number; fill: string };

/** The same sky every time: a small seeded generator, so stars don't jump between screens. */
function makeStars(seed: number, count: number): Star[] {
  let n = seed;
  const rand = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
  const tints = [color.bone, color.bone, color.bone, color.verdigris, color.lamp, '#D9CCFF'];
  return Array.from({ length: count }, () => ({
    x: rand() * 100,
    y: rand() * 100,
    r: 0.5 + rand() * 1.1,
    fill: tints[Math.floor(rand() * tints.length)],
  }));
}

const STATIC = makeStars(7, 26);
const PULSE_A = makeStars(131, 12);
const PULSE_B = makeStars(977, 12);

const StarLayer = memo(function StarLayer({ stars, opacity }: { stars: Star[]; opacity: number }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      {stars.map((s, i) => (
        <Circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill={s.fill} opacity={opacity} />
      ))}
    </Svg>
  );
});

/**
 * The shop at night behind every screen: lamplight from above (portal violet
 * when you're visiting someone else's realm), a teal haze below, and stars.
 */
export const Starfield = memo(function Starfield() {
  const reduced = useReducedMotion();
  const visiting = useStore((s) => s.campaigns.find((c) => c.id === s.activeCampaignId)?.role === 'player');
  useTwinkle(!reduced && !isWeb);
  const glow = visiting ? color.arcane : color.lamp;
  const dimmed = twinkle.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="lampGlow" cx="0.5" cy="-0.05" r="0.75" fx="0.5" fy="-0.05">
            <Stop offset="0" stopColor={glow} stopOpacity={visiting ? 0.24 : 0.26} />
            <Stop offset="0.55" stopColor={glow} stopOpacity={0.06} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="haze" cx="0" cy="1" r="0.8">
            <Stop offset="0" stopColor={color.verdigris} stopOpacity={0.12} />
            <Stop offset="1" stopColor={color.verdigris} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#lampGlow)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#haze)" />
      </Svg>
      <StarLayer stars={STATIC} opacity={0.45} />
      {webTwinkle ? (
        <>
          <View style={[StyleSheet.absoluteFill, reduced ? { opacity: 0.6 } : webTwinkle.rise]}>
            <StarLayer stars={PULSE_A} opacity={0.9} />
          </View>
          <View style={[StyleSheet.absoluteFill, reduced ? { opacity: 0.6 } : webTwinkle.fall]}>
            <StarLayer stars={PULSE_B} opacity={0.8} />
          </View>
        </>
      ) : (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: reduced ? 0.6 : twinkle }]}>
            <StarLayer stars={PULSE_A} opacity={0.9} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: reduced ? 0.6 : dimmed }]}>
            <StarLayer stars={PULSE_B} opacity={0.8} />
          </Animated.View>
        </>
      )}
    </View>
  );
});
