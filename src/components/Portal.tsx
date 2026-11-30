import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useStore } from '@/lib/store';
import { nativeDriver, useReducedMotion } from './Ambient';
import { PortalRings } from './Orb';
import { color, font } from './theme';

/**
 * The one big moment of motion: stepping through a portal to another realm.
 * The swirl opens, spins, and you pass through it into the new realm.
 * With reduced motion it is a short fade with the realm's name.
 */
export function PortalOverlay() {
  const portal = useStore((s) => s.portal);
  const clear = useStore((s) => s.clearPortal);
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const size = Math.min(width, height) * 0.78;

  useEffect(() => {
    if (!portal) return;
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 900 : 1700,
      easing: reduced ? Easing.linear : Easing.inOut(Easing.cubic),
      useNativeDriver: nativeDriver,
    });
    anim.start(({ finished }) => finished && clear());
    return () => anim.stop();
  }, [portal?.at, reduced, progress, clear, portal]);

  if (!portal) return null;

  const veil = progress.interpolate({ inputRange: [0, 0.18, 0.72, 1], outputRange: [0, 1, 1, 0] });
  const scale = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.2, 1, 2.8] });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '320deg'] });
  const ringOpacity = progress.interpolate({ inputRange: [0, 0.15, 0.7, 0.92], outputRange: [0, 1, 1, 0] });
  const words = progress.interpolate({ inputRange: [0, 0.2, 0.62, 0.82], outputRange: [0, 1, 1, 0] });
  const visiting = portal.role === 'player';

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.veil, { opacity: veil }]}
      accessibilityLiveRegion="polite"
    >
      {reduced ? null : (
        <Animated.View style={{ opacity: ringOpacity, transform: [{ scale }, { rotate }] }}>
          <PortalRings size={size} role={portal.role} />
        </Animated.View>
      )}
      <Animated.View style={[styles.words, { opacity: words }]}>
        <Animated.Text style={styles.lead}>{visiting ? 'Stepping through to' : 'Returning to'}</Animated.Text>
        <Animated.Text style={[styles.name, { textShadowColor: visiting ? color.arcane : color.lamp }]} numberOfLines={2}>
          {portal.name}
        </Animated.Text>
      </Animated.View>
      <View />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: 'rgba(6,12,18,0.94)', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  words: { position: 'absolute', alignItems: 'center', paddingHorizontal: 32, gap: 6 },
  lead: { fontFamily: font.displayItalic, fontSize: 18, color: color.bone, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 10 },
  // Parchment lettering haloed in the realm's colour stays readable over the swirl.
  name: { fontFamily: font.displayBold, fontSize: 32, lineHeight: 38, textAlign: 'center', color: color.bone, textShadowRadius: 18 },
});
