import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { cssLoop, nativeDriver, useReducedMotion } from './Ambient';
import { color } from './theme';

type Role = 'dm' | 'player';

/** Your realms burn warm like the lamp; visited realms glow the cool violet of another plane. */
const palette = (role: Role) =>
  role === 'player'
    ? { core: '#F4EEFF', inner: '#C9B5FF', mid: '#6E52E0', deep: '#2A2370', arm: '#E3D8FF', rim: '#B9A6FF' }
    : { core: '#FFF4D6', inner: color.lamp, mid: '#C2459E', deep: '#2B2A7A', arm: '#FFE7B8', rim: '#9FE7F0' };

const ARMS = [
  'M100,100 C112,92 128,96 132,112 C136,130 118,146 98,146 C74,146 56,128 58,104',
  'M100,100 C88,108 72,104 68,88 C64,70 82,54 102,54 C126,54 144,72 142,96',
];
const DUST = [
  [86, 74, 0.9], [122, 82, 0.7], [138, 118, 0.8], [110, 132, 0.6], [72, 120, 0.9], [64, 92, 0.6], [96, 60, 0.7], [130, 64, 0.5],
];

function Sphere({ size, role, id }: { size: number; role: Role; id: string }) {
  const p = palette(role);
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={`${id}halo`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0.3" stopColor={p.inner} stopOpacity={0.35} />
          <Stop offset="0.62" stopColor={p.mid} stopOpacity={0.12} />
          <Stop offset="1" stopColor={p.mid} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${id}sphere`} cx="0.45" cy="0.42" r="0.6">
          <Stop offset="0" stopColor={p.core} />
          <Stop offset="0.16" stopColor={p.inner} />
          <Stop offset="0.46" stopColor={p.mid} />
          <Stop offset="0.8" stopColor={p.deep} />
          <Stop offset="1" stopColor="#0A1630" />
        </RadialGradient>
      </Defs>
      <Circle cx={100} cy={100} r={100} fill={`url(#${id}halo)`} />
      <Circle cx={100} cy={100} r={62} fill={`url(#${id}sphere)`} />
    </Svg>
  );
}

function Arms({ size, role, id }: { size: number; role: Role; id: string }) {
  const p = palette(role);
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <ClipPath id={`${id}clip`}>
          <Circle cx={100} cy={100} r={60} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id}clip)`}>
        {ARMS.map((d, i) => (
          <G key={i}>
            <Path d={d} stroke={p.arm} strokeOpacity={0.22} strokeWidth={9} fill="none" strokeLinecap="round" />
            <Path d={d} stroke={p.arm} strokeOpacity={0.6} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          </G>
        ))}
        {DUST.map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r * 1.4} fill="#FFFFFF" opacity={0.8} />
        ))}
      </G>
    </Svg>
  );
}

function Glass({ size, role }: { size: number; role: Role }) {
  const p = palette(role);
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
      <Circle cx={100} cy={100} r={13} fill={p.core} opacity={0.9} />
      <Circle cx={100} cy={100} r={24} fill={p.core} opacity={0.18} />
      <Circle cx={100} cy={100} r={62} stroke={p.rim} strokeOpacity={0.45} strokeWidth={1.6} fill="none" />
      <Ellipse cx={80} cy={70} rx={17} ry={9} fill="#FFFFFF" opacity={0.16} transform="rotate(-28 80 70)" />
    </Svg>
  );
}

let orbCount = 0;

// On the web the orb floats and turns with CSS, so it never re-renders React (see cssLoop).
const webMotion =
  Platform.OS === 'web'
    ? StyleSheet.create({
        bob: cssLoop({ '0%': { transform: 'translateY(-3%)' }, '100%': { transform: 'translateY(3%)' } }, 3600, { alternate: true }),
        turn: cssLoop({ '0%': { transform: 'rotate(0deg)' }, '100%': { transform: 'rotate(360deg)' } }, 90_000, { linear: true }),
      })
    : null;

/**
 * A galaxy held in glass, like the one on the shop shelf. It floats gently and
 * its arms turn slowly; with reduced motion it stays still.
 */
export const GalaxyOrb = memo(function GalaxyOrb({ size = 120, role = 'dm', still = false }: { size?: number; role?: Role; still?: boolean }) {
  const id = useRef(`orb${++orbCount}`).current;
  const reduced = useReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const moving = !still && !reduced;

  useEffect(() => {
    if (!moving || webMotion) return;
    const turn = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 90_000, easing: Easing.linear, useNativeDriver: nativeDriver }),
    );
    const bob = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 3600, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
        Animated.timing(float, { toValue: 0, duration: 3600, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
      ]),
    );
    turn.start();
    bob.start();
    return () => {
      turn.stop();
      bob.stop();
    };
  }, [moving, spin, float]);

  if (webMotion) {
    return (
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={[{ width: size, height: size }, moving && webMotion.bob]}
      >
        <Sphere size={size} role={role} id={id} />
        <View style={[{ width: size, height: size }, moving && webMotion.turn]}>
          <Arms size={size} role={role} id={id} />
        </View>
        <Glass size={size} role={role} />
      </View>
    );
  }

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.03, size * 0.03] });

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, transform: [{ translateY: moving ? translateY : 0 }] }}
    >
      <Sphere size={size} role={role} id={id} />
      <Animated.View style={{ width: size, height: size, transform: [{ rotate: moving ? rotate : '0deg' }] }}>
        <Arms size={size} role={role} id={id} />
      </Animated.View>
      <Glass size={size} role={role} />
    </Animated.View>
  );
});

/** A small still orb for lists of realms. */
export function OrbMark({ role, size = 40 }: { role: Role; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <GalaxyOrb size={size} role={role} still />
    </View>
  );
}

/** The swirl inside a brass porthole: what you step through between realms. */
export function PortalRings({ size, role }: { size: number; role: Role }) {
  const p = palette(role);
  const rings = [
    { r: 26, c: p.core, w: 5, dash: '30 12' },
    { r: 40, c: color.verdigris, w: 4, dash: '48 18' },
    { r: 54, c: p.inner, w: 6, dash: '70 26' },
    { r: 68, c: '#E06AD8', w: 4, dash: '90 30' },
    { r: 80, c: p.mid, w: 7, dash: '120 34' },
  ];
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <RadialGradient id="vortex" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
          <Stop offset="0.18" stopColor={p.inner} stopOpacity={0.85} />
          <Stop offset="0.5" stopColor={p.mid} stopOpacity={0.75} />
          <Stop offset="0.85" stopColor={p.deep} stopOpacity={0.85} />
          <Stop offset="1" stopColor="#060C18" stopOpacity={0.95} />
        </RadialGradient>
      </Defs>
      <Circle cx={100} cy={100} r={92} fill="url(#vortex)" />
      {rings.map((ring, i) => (
        <Circle
          key={i}
          cx={100}
          cy={100}
          r={ring.r}
          stroke={ring.c}
          strokeOpacity={0.55}
          strokeWidth={ring.w}
          strokeDasharray={ring.dash}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(${i * 47} 100 100)`}
        />
      ))}
      <Circle cx={100} cy={100} r={94} stroke={color.lamp} strokeOpacity={0.85} strokeWidth={5} fill="none" />
      <Circle cx={100} cy={100} r={98} stroke={color.lampDeep} strokeWidth={3} fill="none" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <Circle key={i} cx={100 + Math.cos(a) * 96} cy={100 + Math.sin(a) * 96} r={2.4} fill={color.lamp} opacity={0.9} />;
      })}
    </Svg>
  );
}
