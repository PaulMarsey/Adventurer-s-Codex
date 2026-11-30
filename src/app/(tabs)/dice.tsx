import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { addDie, bumpModifier, DiceError, roll, type RollResult } from '@/lib/dice';
import { useSystem } from '@/lib/hooks';
import { useStore } from '@/lib/store';

const DICE = [4, 6, 8, 10, 12, 20, 100];

export default function DiceScreen() {
  const system = useSystem();
  const rolls = useStore((s) => s.rolls);
  const addRoll = useStore((s) => s.addRoll);
  const clearRolls = useStore((s) => s.clearRolls);
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState<RollResult | null>(null);
  const [error, setError] = useState('');
  const [pool, setPool] = useState(8);
  const pop = useRef(new Animated.Value(1)).current;
  const reduceMotion = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduceMotion.current = v));
  }, []);

  const doRoll = (notation: string) => {
    try {
      const r = roll(notation);
      setResult(r);
      setError('');
      addRoll({ notation: r.notation, total: r.total, detail: r.detail, successes: r.successes, ones: r.ones });
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      if (!reduceMotion.current) {
        pop.setValue(0.6);
        Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: Platform.OS !== 'web' }).start();
      }
      AccessibilityInfo.announceForAccessibility?.(
        r.successes !== undefined ? `${r.successes} hits` : `Rolled ${r.total}`,
      );
    } catch (e) {
      setError(e instanceof DiceError ? e.message : 'That roll didn’t work.');
    }
  };

  return (
    <Screen>
      <View style={styles.result} accessibilityLiveRegion="polite">
        {result ? (
          <>
            <Animated.Text style={[styles.total, { transform: [{ scale: pop }] }]} accessibilityLabel={`Total ${result.total}`}>
              {result.total}
            </Animated.Text>
            {result.successes !== undefined ? (
              <T v="heading" tint={result.glitch ? color.waxText : color.verdigris}>
                {result.successes} {result.successes === 1 ? 'hit' : 'hits'}
                {result.glitch ? (result.successes === 0 ? ', critical glitch' : ', glitch') : ''}
              </T>
            ) : null}
            <T v="small" muted style={{ textAlign: 'center' }}>
              {result.detail}
            </T>
          </>
        ) : (
          <T muted style={{ textAlign: 'center' }}>
            Tap dice to build a roll, or type one like 2d6+3.
          </T>
        )}
      </View>

      <View style={styles.dice}>
        {DICE.map((d) => (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityLabel={`Add a d${d}`}
            accessibilityHint="Long press to roll it straight away"
            onPress={() => setExpr((e) => addDie(e, d))}
            onLongPress={() => doRoll(`1d${d}`)}
            style={({ pressed }) => [styles.die, pressed && { backgroundColor: color.vellumHi }]}
          >
            <T v="heading" style={{ fontFamily: font.displayBold }}>
              d{d}
            </T>
          </Pressable>
        ))}
      </View>

      <View style={styles.exprRow}>
        <IconButton icon="minus" label="Modifier minus one" onPress={() => setExpr((e) => bumpModifier(e, -1))} />
        <Input
          value={expr}
          onChangeText={(t) => {
            setExpr(t);
            setError('');
          }}
          onSubmitEditing={() => expr && doRoll(expr)}
          placeholder="1d20+5"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          accessibilityLabel="Dice to roll"
          style={{ flex: 1, textAlign: 'center', fontSize: 20 }}
        />
        <IconButton icon="plus" label="Modifier plus one" onPress={() => setExpr((e) => bumpModifier(e, 1))} />
      </View>
      {error ? (
        <T v="small" tint={color.waxText} style={{ textAlign: 'center', marginTop: 6 }}>
          {error}
        </T>
      ) : null}
      <View style={styles.rollRow}>
        <Button label="Clear" onPress={() => setExpr('')} />
        <Button label="Roll" icon="dice-d20" variant="primary" disabled={!expr.trim()} onPress={() => doRoll(expr)} style={{ flex: 1 }} />
      </View>

      <View style={styles.quick}>
        {system.quickRolls.map((q) => (
          <Chip key={q.notation} label={q.label} onPress={() => doRoll(q.notation)} />
        ))}
      </View>

      {system.id === 'shadowrun' ? (
        <View style={styles.poolBox}>
          <T v="caption">Dice pool (hits on 5 or 6)</T>
          <View style={styles.poolRow}>
            <IconButton icon="minus" label="One fewer die" onPress={() => setPool((p) => Math.max(1, p - 1))} />
            <T v="title" style={{ minWidth: 48, textAlign: 'center' }}>
              {pool}
            </T>
            <IconButton icon="plus" label="One more die" onPress={() => setPool((p) => Math.min(40, p + 1))} />
            <Button label="Roll pool" variant="primary" compact onPress={() => doRoll(`${pool}d6>=5`)} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      <SectionHeader
        title="History"
        action={rolls.length ? <Button label="Clear" compact onPress={clearRolls} /> : undefined}
      />
      {rolls.length === 0 ? <T muted italic>No rolls yet.</T> : null}
      {rolls.map((r) => (
        <Pressable
          key={r.id}
          accessibilityRole="button"
          accessibilityHint="Roll this again"
          onPress={() => doRoll(r.notation)}
          style={({ pressed }) => [styles.history, pressed && { backgroundColor: color.vellum }]}
        >
          <View style={{ flex: 1 }}>
            <T>{r.notation}</T>
            <T v="caption" numberOfLines={1}>
              {r.detail}
            </T>
          </View>
          <T v="heading" style={{ fontFamily: font.displayBold }}>
            {r.successes !== undefined ? `${r.successes} hits` : r.total}
          </T>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  result: {
    minHeight: 190,
    backgroundColor: color.vellum,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 4,
    marginBottom: 16,
  },
  total: { fontFamily: font.displayBold, fontSize: 96, lineHeight: 104, color: color.bone },
  dice: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  die: {
    flexBasis: '22%',
    flexGrow: 1,
    minHeight: 56,
    borderRadius: radius.s,
    borderWidth: 1,
    borderColor: color.rule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exprRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rollRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  poolBox: { marginTop: 16, gap: 6 },
  poolRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  history: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
});
