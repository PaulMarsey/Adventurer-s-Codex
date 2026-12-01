import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckList } from '@/components/CheckList';
import { EditableText } from '@/components/EditableText';
import { EntityPicker } from '@/components/EntityPicker';
import { Portrait } from '@/components/Portrait';
import { InlineText } from '@/components/RichText';
import { Button, Chip, Empty, Field, Icon, IconButton, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, gutter, radius, size } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { rollInitiative } from '@/lib/dice';
import { encounterVerdict, formatCR, formatNumber, lazyBenchmark, parseCR } from '@/lib/forge';
import { field } from '@/lib/templates';
import { useCampaign, useCampaignEntities, useRealmRole, useSecrets } from '@/lib/hooks';
import { useStore, type NewCombatant } from '@/lib/store';
import type { Entity, EntityType, Session } from '@/lib/types';

const toCombatant = (e: Entity): NewCombatant => ({
  name: e.title,
  initiative: rollInitiative(e.stats?.initBonus ?? 0),
  hp: e.stats?.hp ?? 10,
  maxHp: e.stats?.maxHp ?? 10,
  ac: e.stats?.ac ?? 10,
  entityId: e.id,
  isPc: e.type === 'pc',
  cr: parseCR(field(e.fields, 'Challenge')) ?? undefined,
});

const levelOf = (pc: Entity) => Number(field(pc.fields, 'Level')) || 0;

/** Step 1 at a glance: who's coming, their passives, and their tokens. */
function PartyTable({ session, party, onAttendance }: { session: Session; party: Entity[]; onAttendance: (ids: string[]) => void }) {
  const attending = session.attendance ?? party.map((p) => p.id);
  const cols: [string, string][] = [
    ['Passive Perception', 'Perc.'],
    ['Passive Investigation', 'Inv.'],
    ['Passive Insight', 'Ins.'],
  ];
  return (
    <View style={styles.partyTable}>
      <View style={[styles.partyRow, styles.partyHead]}>
        <T v="caption" style={{ flex: 1 }}>
          At the table
        </T>
        {cols.map(([, short]) => (
          <T key={short} v="caption" style={styles.partyNum}>
            {short}
          </T>
        ))}
      </View>
      {party.map((pc) => {
        const on = attending.includes(pc.id);
        return (
          <Pressable
            key={pc.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${pc.title} attending`}
            onPress={() => onAttendance(on ? attending.filter((x) => x !== pc.id) : [...attending, pc.id])}
            style={[styles.partyRow, !on && { opacity: 0.45 }]}
          >
            <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20} tint={on ? color.verdigris : color.dim} />
            <View style={{ flex: 1 }}>
              <T numberOfLines={1}>{pc.title}</T>
              <T v="caption" numberOfLines={1}>
                {[field(pc.fields, 'Player'), levelOf(pc) ? `level ${levelOf(pc)}` : ''].filter(Boolean).join(', ')}
              </T>
            </View>
            {cols.map(([key, short]) => (
              <T key={short} style={styles.partyNum}>
                {field(pc.fields, key) || '–'}
              </T>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Step 7: Sly Flourish's lazy encounter benchmark for the planned fight. */
function Benchmark({ session, party, monsters, onCounts }: {
  session: Session;
  party: Entity[];
  monsters: Entity[];
  onCounts: (counts: Record<string, number>) => void;
}) {
  const attending = party.filter((p) => (session.attendance ?? party.map((x) => x.id)).includes(p.id));
  const levels = attending.map(levelOf);
  const benchmark = lazyBenchmark(levels);
  const counts = session.monsterCounts ?? {};
  const rated = monsters.filter((m) => parseCR(field(m.fields, 'Challenge')) !== null);
  const total = rated.reduce((sum, m) => sum + parseCR(field(m.fields, 'Challenge'))! * (counts[m.id] ?? 1), 0);
  const verdict = encounterVerdict(total, benchmark);
  const missingLevels = attending.length > 0 && levels.some((l) => !l);

  return (
    <View style={styles.benchmark}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <T v="caption" style={{ flex: 1 }}>
          Lazy encounter benchmark ({attending.length} {attending.length === 1 ? 'PC' : 'PCs'})
        </T>
        <T v="title">{formatNumber(benchmark)}</T>
      </View>
      {missingLevels ? <T v="caption" tint={color.hpLow}>Some characters have no level set, so the benchmark is low.</T> : null}
      {rated.map((m) => (
        <View key={m.id} style={styles.countRow}>
          <T style={{ flex: 1 }} numberOfLines={1}>
            {m.title} <T v="caption">CR {formatCR(parseCR(field(m.fields, 'Challenge'))!)}</T>
          </T>
          <IconButton icon="minus" label={`One fewer ${m.title}`} size={18} onPress={() => onCounts({ ...counts, [m.id]: Math.max(0, (counts[m.id] ?? 1) - 1) })} />
          <T style={{ minWidth: 28, textAlign: 'center', fontFamily: font.medium }}>×{counts[m.id] ?? 1}</T>
          <IconButton icon="plus" label={`One more ${m.title}`} size={18} onPress={() => onCounts({ ...counts, [m.id]: (counts[m.id] ?? 1) + 1 })} />
        </View>
      ))}
      {monsters.length > rated.length ? (
        <T v="caption">Monsters without a Challenge rating aren’t counted. Set one in their article.</T>
      ) : null}
      {verdict !== 'none' ? (
        <T v="small" tint={verdict === 'deadly' ? color.waxText : color.verdigris} style={{ fontFamily: font.medium }}>
          Total CR {formatNumber(total)}: {verdict === 'deadly' ? 'may be deadly' : 'within the benchmark'}.
        </T>
      ) : null}
    </View>
  );
}

function LinkedEntities({
  ids,
  types,
  pickerTitle,
  onChange,
  emptyText,
  rowAction,
}: {
  ids: string[];
  types: EntityType[];
  pickerTitle: string;
  onChange: (ids: string[]) => void;
  emptyText: string;
  rowAction?: (e: Entity) => ReactNode;
}) {
  const router = useRouter();
  const all = useCampaignEntities();
  const createEntity = useStore((s) => s.createEntity);
  const [open, setOpen] = useState(false);
  const linked = ids.map((id) => all.find((e) => e.id === id)).filter((e): e is Entity => !!e);
  const current = all.filter((e) => e.current && types.includes(e.type) && !ids.includes(e.id));

  return (
    <View>
      {linked.length === 0 ? <T muted italic>{emptyText}</T> : null}
      {linked.map((e) => (
        <View key={e.id} style={styles.linkedRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/entity/${e.id}`)}
            style={styles.linkedMain}
          >
            <Portrait entity={e} size={36} />
            <View style={{ flex: 1 }}>
              <T numberOfLines={1}>{e.title}</T>
              {e.summary ? (
                <T v="caption" numberOfLines={1}>
                  {e.summary}
                </T>
              ) : null}
            </View>
          </Pressable>
          {rowAction?.(e)}
          <IconButton
            icon="close"
            size={18}
            tint={color.dim}
            label={`Remove ${e.title} from this session`}
            onPress={() => onChange(ids.filter((i) => i !== e.id))}
          />
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        <Button label="Choose" icon="plus" compact onPress={() => setOpen(true)} />
        {current.length ? (
          <Button
            label={`Add current (${current.length})`}
            icon="pin"
            compact
            accessibilityLabel={`Add current: ${current.map((e) => e.title).join(', ')}`}
            onPress={() => onChange([...ids, ...current.map((e) => e.id)])}
          />
        ) : null}
      </View>
      <EntityPicker
        visible={open}
        multiple
        title={pickerTitle}
        types={types}
        selected={ids}
        onClose={() => setOpen(false)}
        onDone={(next) => {
          onChange(next);
          setOpen(false);
        }}
        onCreate={(title) => createEntity(types[0], { title })}
      />
    </View>
  );
}

function SecretPool({
  visible,
  session,
  onClose,
}: {
  visible: boolean;
  session: Session;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const secrets = useSecrets().filter((s) => !s.revealed && !session.secretIds.includes(s.id));
  const updateSession = useStore((s) => s.updateSession);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.pool, { paddingTop: Math.max(insets.top, gutter), paddingBottom: insets.bottom + gutter }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="heading" style={{ flex: 1 }}>
            Unused secrets
          </T>
          <Button label="Done" variant="primary" compact onPress={onClose} />
        </View>
        <FlatList
          data={secrets}
          keyExtractor={(s) => s.id}
          ListEmptyComponent={<Empty text="Every unrevealed secret is already in this session." />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Adds this secret to the session"
              onPress={() => updateSession(session.id, { secretIds: [...session.secretIds, item.id] })}
              style={({ pressed }) => [styles.poolItem, pressed && { backgroundColor: color.vellum }]}
            >
              <Icon name="plus" tint={color.verdigris} />
              <InlineText text={item.text} style={{ flex: 1 }} interactive={false} />
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

/**
 * A session in a realm you visit: your own record of someone else's game. Who was
 * there, what happened, who you met, where you went and what you came away with.
 */
function JournalEntry({ session, party, patch }: { session: Session; party: Entity[]; patch: (p: Partial<Session>) => void }) {
  const attending = session.attendance ?? party.map((p) => p.id);
  const toggle = (id: string) =>
    patch({ attendance: attending.includes(id) ? attending.filter((x) => x !== id) : [...attending, id] });
  return (
    <>
      <SectionHeader title="Who was there" />
      {party.length === 0 ? (
        <T muted italic>
          Bring one of your characters in from the Realm tab, or add the rest of the party there.
        </T>
      ) : (
        <View style={styles.chips}>
          {party.map((pc) => (
            <Chip
              key={pc.id}
              label={pc.title || 'Unnamed'}
              icon={pc.characterId ? 'orbit' : undefined}
              active={attending.includes(pc.id)}
              onPress={() => toggle(pc.id)}
            />
          ))}
        </View>
      )}

      <SectionHeader title="What happened" />
      <EditableText
        value={session.recap}
        placeholder="The story so far: what you did, what went wrong, what you learned"
        minHeight={140}
        onSave={(recap) => patch({ recap })}
      />

      <SectionHeader title="People you met" />
      <LinkedEntities
        ids={session.npcIds}
        types={['npc', 'villain', 'faction']}
        pickerTitle="People you met"
        emptyText="Who did you meet? Pick from your notes or add someone new."
        onChange={(npcIds) => patch({ npcIds })}
      />

      <SectionHeader title="Places" />
      <LinkedEntities
        ids={session.locationIds}
        types={['location']}
        pickerTitle="Places you went"
        emptyText="Where did the game take you?"
        onChange={(locationIds) => patch({ locationIds })}
      />

      <SectionHeader title="Loot and rewards" />
      <CheckList
        items={session.rewards}
        onChange={(rewards) => patch({ rewards })}
        placeholder="Add something you came away with, e.g. 40 gp or [[Moonlit Compass]]"
      />

      <SectionHeader title="Your notes" />
      <EditableText
        value={session.gmNotes ?? ''}
        placeholder="Leads to follow, debts you owe, questions for next time"
        minHeight={120}
        onSave={(gmNotes) => patch({ gmNotes })}
      />
    </>
  );
}

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  const all = useCampaignEntities();
  const party = all.filter((e) => e.type === 'pc');
  const secrets = useStore((s) => s.secrets);
  const update = useStore((s) => s.updateSession);
  const deleteSession = useStore((s) => s.deleteSession);
  const createSecret = useStore((s) => s.createSecret);
  const toggleSecret = useStore((s) => s.toggleSecretRevealed);
  const addCombatants = useStore((s) => s.addCombatants);
  const [newSecret, setNewSecret] = useState('');
  const [poolOpen, setPoolOpen] = useState(false);
  const visiting = useRealmRole() === 'player';
  const realm = useCampaign();

  if (!session) {
    return (
      <Screen>
        <Empty text="This session no longer exists." action={<Button label="Back" onPress={() => router.back()} />} />
      </Screen>
    );
  }

  const patch = (p: Partial<Session>) => update(session.id, p);
  const sessionSecrets = session.secretIds
    .map((sid) => secrets.find((s) => s.id === sid))
    .filter((s): s is NonNullable<typeof s> => !!s);
  const monsters = all.filter((e) => session.monsterIds.includes(e.id));

  const addSecret = () => {
    const t = newSecret.trim();
    if (!t) return;
    createSecret(t, session.id);
    setNewSecret('');
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: visiting ? `${realm?.name ?? 'Journal'}, session ${session.number}` : `Session ${session.number}` }} />

      <TextInput
        value={session.title}
        onChangeText={(title) => patch({ title })}
        placeholder="Name this session"
        placeholderTextColor={color.dim}
        selectionColor={color.verdigris}
        accessibilityLabel="Session name"
        style={styles.titleInput}
      />
      <View style={styles.metaRow}>
        <View style={{ width: 150 }}>
          <Field
            label="Date"
            value={session.date}
            onChangeText={(date) => patch({ date })}
            placeholder="yyyy-mm-dd"
          />
        </View>
        <View style={styles.status}>
          <Chip
            label={visiting ? 'Coming up' : 'Planned'}
            icon="feather"
            active={session.status === 'planned'}
            onPress={() => patch({ status: 'planned' })}
          />
          <Chip
            label="Played"
            icon="check"
            active={session.status === 'played'}
            onPress={() => patch({ status: 'played' })}
          />
        </View>
      </View>

      {visiting ? <JournalEntry session={session} party={party} patch={patch} /> : null}

      {visiting ? null : (
      <>
      <SectionHeader number={1} title="Review the characters" />
      {party.length ? <PartyTable session={session} party={party} onAttendance={(attendance) => patch({ attendance })} /> : null}
      {party.length === 0 ? (
        <T muted italic>
          Add player characters in the wiki to plan around them.
        </T>
      ) : (
        party.map((pc) => (
          <View key={pc.id} style={styles.pcBlock}>
            <View style={styles.pcHead}>
              <Portrait entity={pc} size={28} />
              <T bold>{pc.title}</T>
            </View>
            <EditableText
              value={session.characterNotes[pc.id] ?? ''}
              placeholder="What do they want? How can this session give it to them?"
              minHeight={70}
              onSave={(t) => patch({ characterNotes: { ...session.characterNotes, [pc.id]: t } })}
            />
          </View>
        ))
      )}

      <SectionHeader number={2} title="Create a strong start" />
      <EditableText
        value={session.strongStart}
        placeholder="Open in the middle of something. What’s happening as the session begins?"
        onSave={(strongStart) => patch({ strongStart })}
      />

      <SectionHeader number={3} title="Outline potential scenes" />
      <CheckList
        items={session.scenes}
        onChange={(scenes) => patch({ scenes })}
        placeholder="Add a scene that might happen"
      />

      <SectionHeader
        number={4}
        title="Define secrets and clues"
        action={
          <T v="caption" tint={sessionSecrets.length >= 10 ? color.verdigris : color.ash}>
            {sessionSecrets.length} of 10
          </T>
        }
      />
      <T v="caption" style={{ marginBottom: 6 }}>
        Not tied to a scene. Reveal them however the players find them. Tap the seal once they do.
      </T>
      {sessionSecrets.map((s) => (
        <View key={s.id} style={[styles.secretRow, s.revealed && styles.secretRevealed]}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: s.revealed }}
            accessibilityLabel={s.revealed ? 'Revealed' : 'Not yet revealed'}
            hitSlop={8}
            onPress={() => toggleSecret(s.id, session.id)}
            style={styles.seal}
          >
            <Icon name={s.revealed ? 'eye' : 'seal'} tint={s.revealed ? color.verdigris : color.waxText} />
          </Pressable>
          <InlineText text={s.text} style={{ flex: 1, ...(s.revealed ? { color: color.ash } : null) }} />
          <IconButton
            icon="close"
            size={18}
            tint={color.dim}
            label="Remove from this session"
            onPress={() => patch({ secretIds: session.secretIds.filter((x) => x !== s.id) })}
          />
        </View>
      ))}
      <Input
        value={newSecret}
        onChangeText={setNewSecret}
        onSubmitEditing={addSecret}
        returnKeyType="done"
        placeholder="Write a new secret or clue"
        accessibilityLabel="New secret or clue"
        style={{ marginTop: 6 }}
      />
      <View style={styles.inlineActions}>
        <Button label="Add secret" icon="plus" compact onPress={addSecret} disabled={!newSecret.trim()} />
        <Button label="Pull from pool" icon="seal" compact onPress={() => setPoolOpen(true)} />
      </View>

      <SectionHeader number={5} title="Develop fantastic locations" />
      <LinkedEntities
        ids={session.locationIds}
        types={['location']}
        pickerTitle="Locations for this session"
        emptyText="Pick a few places with a memorable aspect or two."
        onChange={(locationIds) => patch({ locationIds })}
      />

      <SectionHeader number={6} title="Outline important NPCs" />
      <LinkedEntities
        ids={session.npcIds}
        types={['npc', 'villain', 'faction']}
        pickerTitle="NPCs for this session"
        emptyText="Who might the players meet?"
        onChange={(npcIds) => patch({ npcIds })}
      />

      <SectionHeader number={7} title="Choose relevant monsters" />
      <LinkedEntities
        ids={session.monsterIds}
        types={['monster', 'npc']}
        pickerTitle="Monsters for this session"
        emptyText="Choose monsters that fit the locations."
        onChange={(monsterIds) => patch({ monsterIds })}
        rowAction={(e) => (
          <IconButton
            icon="sword-cross"
            size={18}
            tint={color.verdigris}
            label={`Add ${e.title} to combat`}
            onPress={() => addCombatants([toCombatant(e)])}
          />
        )}
      />
      {party.length ? (
        <Benchmark session={session} party={party} monsters={monsters} onCounts={(monsterCounts) => patch({ monsterCounts })} />
      ) : null}
      <View style={{ marginTop: 10 }}>
        <EditableText
          value={session.encounterNotes}
          placeholder="Encounter notes, e.g. 3 wights at the dark lantern post"
          minHeight={60}
          onSave={(encounterNotes) => patch({ encounterNotes })}
        />
      </View>
      <Button
        label="Start an encounter with the party"
        icon="sword-cross"
        variant="outline"
        style={{ alignSelf: 'flex-start', marginTop: 8 }}
        onPress={() => {
          const attending = party.filter((p) => (session.attendance ?? party.map((x) => x.id)).includes(p.id));
          const counts = session.monsterCounts ?? {};
          const foes = monsters.flatMap((m) =>
            Array.from({ length: counts[m.id] ?? 1 }, (_, i) => {
              const c = toCombatant(m);
              return (counts[m.id] ?? 1) > 1 ? { ...c, name: `${m.title} ${i + 1}`, isPc: false } : c;
            }),
          );
          addCombatants([...attending.map(toCombatant), ...foes]);
          router.navigate('/combat');
        }}
      />

      <SectionHeader number={8} title="Select magic item rewards" />
      <CheckList
        items={session.rewards}
        onChange={(rewards) => patch({ rewards })}
        placeholder="Add a reward, e.g. [[Everburning Lantern]]"
      />

      <SectionHeader title="GM notes" />
      <T v="caption" style={{ marginBottom: 6 }}>
        Scene guidance, rulings, handouts. Lines starting with &gt; become read-aloud boxes you can show on the table.
      </T>
      <EditableText
        value={session.gmNotes ?? ''}
        placeholder="Full case notes, if you want them alongside the eight steps"
        minHeight={200}
        onSave={(gmNotes) => patch({ gmNotes })}
      />

      <SectionHeader title="Recap" />
      <T v="caption" style={{ marginBottom: 6 }}>
        Players see the recap in their journal once the session is marked played.
      </T>
      <EditableText
        value={session.recap}
        placeholder="What happened? Write it after the game."
        onSave={(recap) => patch({ recap })}
      />
      </>
      )}

      <Button
        label={visiting ? 'Delete this entry' : 'Delete session'}
        icon="delete-outline"
        variant="danger"
        style={{ alignSelf: 'flex-start', marginTop: 32 }}
        onPress={() =>
          confirm(`Delete session ${session.number}?`, visiting ? 'Your notes for it are removed.' : 'Its secrets stay in the pool.', 'Delete', () => {
            deleteSession(session.id);
            router.back();
          })
        }
      />

      <SecretPool visible={poolOpen} session={session} onClose={() => setPoolOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  titleInput: {
    fontFamily: font.display,
    fontSize: size.title,
    color: color.bone,
    paddingVertical: 6,
    marginBottom: 8,
  },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' },
  status: { flexDirection: 'row', gap: 8, paddingTop: 24 },
  pcBlock: { marginBottom: 12, gap: 4 },
  partyTable: { borderWidth: 1, borderColor: color.rule, borderRadius: radius.m, marginBottom: 14, overflow: 'hidden' },
  partyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
  partyHead: { backgroundColor: color.vellum, minHeight: 36 },
  partyNum: { width: 42, textAlign: 'center' },
  benchmark: { backgroundColor: color.vellum, borderRadius: radius.m, padding: 14, gap: 6, marginTop: 10 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pcHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  secretRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingVertical: 6,
    paddingRight: 2,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: color.wax,
    backgroundColor: color.waxDeep,
    borderRadius: radius.s,
  },
  secretRevealed: { borderLeftColor: color.verdigris, backgroundColor: color.verdigrisDeep },
  seal: { width: 40, alignItems: 'center' },
  inlineActions: { flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
  linkedMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  pool: { flex: 1, backgroundColor: color.ink, paddingHorizontal: gutter, gap: 10 },
  poolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
});
