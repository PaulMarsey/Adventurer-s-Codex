import { useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { EntityPicker } from '@/components/EntityPicker';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { Button, Chip, Empty, HpBar, Icon, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { rollInitiative } from '@/lib/dice';
import { encounterVerdict, forgeFor, formatCR, formatNumber, lazyBenchmark, parseCR } from '@/lib/forge';
import { field } from '@/lib/templates';
import { useCampaignEntities, useSystem } from '@/lib/hooks';
import { useShallow } from 'zustand/react/shallow';
import { encounterFor, useStore, type NewCombatant } from '@/lib/store';
import type { Combatant, Entity } from '@/lib/types';

const fromEntity = (e: Entity): NewCombatant => ({
  name: e.title,
  initiative: rollInitiative(e.stats?.initBonus ?? 0),
  hp: e.stats?.hp ?? 10,
  maxHp: e.stats?.maxHp ?? 10,
  ac: e.stats?.ac ?? 10,
  entityId: e.id,
  isPc: e.type === 'pc',
  cr: parseCR(field(e.fields, 'Challenge')) ?? undefined,
});

function nextCopyName(name: string, taken: string[]) {
  const base = name.replace(/\s+\d+$/, '');
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

function CombatantRow({ c, current, armour }: { c: Combatant; current: boolean; armour: string }) {
  const router = useRouter();
  const system = useSystem();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [init, setInit] = useState(String(c.initiative));
  const applyDamage = useStore((s) => s.applyDamage);
  const update = useStore((s) => s.updateCombatant);
  const remove = useStore((s) => s.removeCombatant);
  const addCombatants = useStore((s) => s.addCombatants);
  const names = useStore(useShallow((s) => encounterFor(s).combatants.map((x) => x.name)));
  const down = c.hp <= 0;

  const hit = (sign: 1 | -1) => {
    const n = Math.abs(Number(amount));
    if (!Number.isFinite(n) || n === 0) return;
    applyDamage(c.id, sign * n);
    setAmount('');
  };

  return (
    <View style={[styles.combatant, current && styles.current, down && !current && { opacity: 0.55 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${c.name}, initiative ${c.initiative}, ${c.hp} of ${c.maxHp} hit points${current ? ', current turn' : ''}${down ? ', down' : ''}`}
        onPress={() => {
          setInit(String(c.initiative));
          setOpen((o) => !o);
        }}
        style={styles.combatantMain}
      >
        <View style={[styles.initBadge, current && { borderColor: color.verdigris }]}>
          <T v="heading" tint={current ? color.verdigris : color.bone} style={{ fontFamily: font.displayBold }}>
            {c.initiative}
          </T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.nameLine}>
            <T numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.medium }}>
              {c.name}
            </T>
            {c.isPc ? <Icon name="shield-account" size={14} tint={color.verdigris} /> : null}
            {down ? (
              <T v="caption" tint={color.waxText}>
                Down
              </T>
            ) : null}
          </View>
          <HpBar hp={c.hp} maxHp={c.maxHp} />
          {c.conditions.length ? (
            <T v="caption" tint={color.hpLow} numberOfLines={1}>
              {c.conditions.join(', ')}
            </T>
          ) : null}
        </View>
        <View style={styles.numbers}>
          <T style={{ fontFamily: font.medium }}>
            {c.hp}
            <T v="caption">/{c.maxHp}</T>
          </T>
          <T v="caption">
            {armour} {c.ac}
            {c.cr !== undefined ? `, CR ${formatCR(c.cr)}` : ''}
          </T>
        </View>
      </Pressable>

      {open ? (
        <View style={styles.panel}>
          <View style={styles.hitRow}>
            <Input
              value={amount}
              onChangeText={setAmount}
              placeholder="Amount"
              keyboardType="number-pad"
              accessibilityLabel={`Damage or healing for ${c.name}`}
              style={{ width: 96 }}
              onSubmitEditing={() => hit(1)}
            />
            <Button label="Damage" variant="danger" compact onPress={() => hit(1)} style={{ flex: 1 }} />
            <Button label="Heal" variant="outline" compact onPress={() => hit(-1)} style={{ flex: 1 }} />
          </View>
          <View style={styles.hitRow}>
            <T v="caption" style={{ width: 70 }}>
              Initiative
            </T>
            <Input
              value={init}
              onChangeText={setInit}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel={`Initiative for ${c.name}`}
              style={{ width: 72 }}
              onEndEditing={() => {
                const n = Number(init);
                if (Number.isFinite(n) && init.trim() !== '') update(c.id, { initiative: Math.round(n) });
              }}
              onSubmitEditing={() => {
                const n = Number(init);
                if (Number.isFinite(n) && init.trim() !== '') update(c.id, { initiative: Math.round(n) });
              }}
            />
          </View>
          <View style={styles.conditions}>
            {system.conditions.map((cond) => {
              const on = c.conditions.includes(cond);
              return (
                <Chip
                  key={cond}
                  label={cond}
                  active={on}
                  onPress={() =>
                    update(c.id, {
                      conditions: on ? c.conditions.filter((x) => x !== cond) : [...c.conditions, cond],
                    })
                  }
                />
              );
            })}
          </View>
          <View style={styles.hitRow}>
            {c.entityId ? (
              <Button label="Open article" compact onPress={() => router.push(`/entity/${c.entityId}`)} />
            ) : null}
            <Button
              label="Duplicate"
              compact
              onPress={() =>
                addCombatants([
                  {
                    name: nextCopyName(c.name, names),
                    initiative: c.initiative,
                    hp: c.maxHp,
                    maxHp: c.maxHp,
                    ac: c.ac,
                    entityId: c.entityId,
                    isPc: false,
                  },
                ])
              }
            />
            <View style={{ flex: 1 }} />
            <Button label="Remove" compact variant="danger" onPress={() => remove(c.id)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function CustomForm({ onDone }: { onDone: () => void }) {
  const addCombatants = useStore((s) => s.addCombatants);
  const system = useSystem();
  const [name, setName] = useState('');
  const [count, setCount] = useState('1');
  const [bonus, setBonus] = useState('0');
  const [hp, setHp] = useState('10');
  const [ac, setAc] = useState('12');
  const [cr, setCr] = useState<number | null>(null);

  const add = () => {
    const n = Math.max(1, Math.min(20, Number(count) || 1));
    const maxHp = Math.max(1, Number(hp) || 1);
    const label = name.trim() || 'Foe';
    addCombatants(
      Array.from({ length: n }, (_, i) => ({
        name: n > 1 ? `${label} ${i + 1}` : label,
        initiative: rollInitiative(Number(bonus) || 0),
        hp: maxHp,
        maxHp,
        ac: Number(ac) || 10,
        isPc: false,
        cr: cr ?? undefined,
      })),
    );
    onDone();
  };

  const small = (label: string, value: string, set: (v: string) => void) => (
    <View style={{ flex: 1, gap: 4 }}>
      <T v="caption">{label}</T>
      <Input value={value} onChangeText={set} keyboardType="numbers-and-punctuation" accessibilityLabel={label} />
    </View>
  );

  return (
    <View style={styles.customForm}>
      <Input value={name} onChangeText={setName} placeholder="Name, e.g. Goblin" accessibilityLabel="Name" autoFocus />
      <T v="caption">Quick stats from Forge of Foes</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {['1/8', '1/4', '1/2', '1', '2', '3', '4', '5'].map((label) => {
          const value = parseCR(label)!;
          return (
            <Chip
              key={label}
              label={`CR ${label}`}
              active={cr === value}
              onPress={() => {
                const f = forgeFor(value);
                setCr(value);
                setHp(String(f.hp));
                setAc(String(f.ac));
              }}
            />
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {small('How many', count, setCount)}
        {small('Init bonus', bonus, setBonus)}
        {small('HP', hp, setHp)}
        {small(system.armourLabel, ac, setAc)}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
        <Button label="Cancel" compact onPress={onDone} />
        <Button label="Roll initiative and add" compact variant="primary" onPress={add} />
      </View>
    </View>
  );
}

function Combat() {
  const navigation = useNavigation();
  const system = useSystem();
  const all = useCampaignEntities();
  const encounter = useStore(encounterFor);
  const nextTurn = useStore((s) => s.nextTurn);
  const previousTurn = useStore((s) => s.previousTurn);
  const clear = useStore((s) => s.clearEncounter);
  const addCombatants = useStore((s) => s.addCombatants);
  const [picker, setPicker] = useState(false);
  const [custom, setCustom] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          label="End"
          compact
          accessibilityLabel="End encounter"
          onPress={() => confirm('End this encounter?', 'Everyone is removed from the tracker.', 'End', clear)}
        />
      ),
    });
  }, [navigation, clear]);

  const inFight = new Set(encounter.combatants.map((c) => c.entityId).filter(Boolean));
  const partyOut = all.filter((e) => e.type === 'pc' && !inFight.has(e.id));
  const current = encounter.combatants[encounter.turn];

  // Lazy encounter benchmark for the fight as it stands.
  const pcLevels = encounter.combatants
    .filter((c) => c.isPc && c.entityId)
    .map((c) => Number(field(all.find((e) => e.id === c.entityId)?.fields ?? [], 'Level')) || 0);
  const foeCR = encounter.combatants.filter((c) => !c.isPc && c.cr !== undefined).reduce((sum, c) => sum + (c.cr ?? 0), 0);
  const benchmark = lazyBenchmark(pcLevels);
  const verdict = encounterVerdict(foeCR, benchmark);

  return (
    <Screen>
      {encounter.combatants.length ? (
        <View style={styles.turnBar}>
          <View style={{ flex: 1 }}>
            <T v="caption">Round {encounter.round}</T>
            <T v="heading" numberOfLines={1}>
              {current ? `${current.name}’s turn` : ''}
            </T>
          </View>
          <Button label="Back" icon="skip-previous" compact variant="outline" onPress={previousTurn} accessibilityLabel="Previous turn" />
          <Button label="Next turn" icon="skip-next" variant="primary" onPress={nextTurn} />
        </View>
      ) : (
        <Empty text="No one is fighting yet. Add the party and some foes; initiative is rolled for you and you can change it." />
      )}
      {encounter.combatants.length > 0 && verdict !== 'none' ? (
        <T v="caption" tint={verdict === 'deadly' ? color.waxText : color.ash} style={{ marginBottom: 10 }}>
          Benchmark {formatNumber(benchmark)}, foes total CR {formatNumber(foeCR)}:{' '}
          {verdict === 'deadly' ? 'may be deadly' : 'within the benchmark'}.
        </T>
      ) : null}

      {encounter.combatants.map((c, i) => (
        <CombatantRow key={c.id} c={c} current={i === encounter.turn} armour={system.armourLabel} />
      ))}

      <SectionHeader title="Add to the fight" />
      <View style={styles.addRow}>
        <Button
          label={partyOut.length ? `Party (${partyOut.length})` : 'Party added'}
          icon="account-group"
          variant="outline"
          compact
          disabled={!partyOut.length}
          onPress={() => addCombatants(partyOut.map(fromEntity))}
        />
        <Button label="From the wiki" icon="bookshelf" variant="outline" compact onPress={() => setPicker(true)} />
        <Button label="Quick foe" icon="plus" variant="outline" compact onPress={() => setCustom(true)} />
      </View>
      {custom ? <CustomForm onDone={() => setCustom(false)} /> : null}

      <EntityPicker
        visible={picker}
        multiple
        title="Add to combat"
        types={['monster', 'npc', 'pc']}
        onClose={() => setPicker(false)}
        onDone={(ids) => {
          addCombatants(all.filter((e) => ids.includes(e.id)).map(fromEntity));
          setPicker(false);
        }}
      />
    </Screen>
  );
}

export default function CombatScreen() {
  return (
    <NeedsCampaign>
      <Combat />
    </NeedsCampaign>
  );
}

const styles = StyleSheet.create({
  turnBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  combatant: {
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 6,
  },
  current: { backgroundColor: color.vellum, borderColor: color.verdigris },
  combatantMain: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, minHeight: 64 },
  initBadge: {
    width: 44,
    height: 44,
    borderRadius: radius.s,
    borderWidth: 1,
    borderColor: color.rule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  numbers: { alignItems: 'flex-end', minWidth: 56 },
  panel: { paddingHorizontal: 10, paddingBottom: 12, gap: 10 },
  hitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  conditions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  addRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  customForm: {
    marginTop: 12,
    gap: 10,
    padding: 12,
    borderRadius: radius.m,
    backgroundColor: color.vellum,
  },
});

