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
import { useCampaignEntities, useSecrets } from '@/lib/hooks';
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
});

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
  const [open, setOpen] = useState(false);
  const linked = ids.map((id) => all.find((e) => e.id === id)).filter((e): e is Entity => !!e);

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
      <Button
        label="Choose"
        icon="plus"
        compact
        style={{ alignSelf: 'flex-start', marginTop: 4 }}
        onPress={() => setOpen(true)}
      />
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
      <Stack.Screen options={{ title: `Session ${session.number}` }} />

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
            label="Planned"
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

      <SectionHeader number={1} title="Review the characters" />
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
        types={['npc', 'faction']}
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
          addCombatants([...party, ...monsters].map(toCombatant));
          router.navigate('/combat');
        }}
      />

      <SectionHeader number={8} title="Select magic item rewards" />
      <CheckList
        items={session.rewards}
        onChange={(rewards) => patch({ rewards })}
        placeholder="Add a reward, e.g. [[Everburning Lantern]]"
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

      <Button
        label="Delete session"
        icon="delete-outline"
        variant="danger"
        style={{ alignSelf: 'flex-start', marginTop: 32 }}
        onPress={() =>
          confirm(`Delete session ${session.number}?`, 'Its secrets stay in the pool.', 'Delete', () => {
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
