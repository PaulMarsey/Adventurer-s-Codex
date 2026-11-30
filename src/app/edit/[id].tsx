import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { CheckList } from '@/components/CheckList';
import { EntityPicker } from '@/components/EntityPicker';
import { Portrait } from '@/components/Portrait';
import { Button, Chip, Field, IconButton, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, radius } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { FORGE, forgeFor, formatCR, parseCR } from '@/lib/forge';
import { useCampaign, useEntity, useDmTools, useIsDm, useSystem } from '@/lib/hooks';
import { pickPortrait } from '@/lib/images';
import { useStore } from '@/lib/store';
import { defaultAbilities, ENTITY_TYPES, typeInfo } from '@/lib/templates';
import { ROSTER_ID, type CheckItem, type CombatStats, type EntityType, type KeyValue, type Visibility } from '@/lib/types';

interface Draft {
  type: EntityType;
  title: string;
  summary: string;
  body: string;
  fields: KeyValue[];
  abilities: KeyValue[];
  stats?: CombatStats;
  tags: string;
  visibility: Visibility;
  portrait?: string;
  steps: CheckItem[];
}

const QUICK_CRS = ['1/8', '1/4', '1/2', '1', '2', '3', '4', '5', '6', '8', '10', '12'];

/** Fill a monster's numbers from Forge of Foes for the chosen CR. */
function ForgePicker({ draft, onApply }: { draft: Draft; onApply: (patch: Partial<Draft>) => void }) {
  const current = parseCR(draft.fields.find((f) => f.key === 'Challenge')?.value);
  const [custom, setCustom] = useState('');
  const apply = (cr: number) => {
    const f = forgeFor(cr);
    const set = (fields: KeyValue[], key: string, value: string) =>
      fields.some((x) => x.key === key) ? fields.map((x) => (x.key === key ? { ...x, value } : x)) : [...fields, { key, value }];
    let fields = set(draft.fields, 'Challenge', f.label);
    fields = set(fields, 'Attack bonus', `+${f.attackBonus}`);
    fields = set(fields, 'Attacks', `${f.attacks} × ${f.damage} damage`);
    onApply({ fields, stats: { ...(draft.stats ?? { initBonus: 0, hp: 0, maxHp: 0, ac: 10 }), hp: f.hp, maxHp: f.hp, ac: f.ac } });
  };
  return (
    <View style={{ gap: 8, marginBottom: 12 }}>
      <T v="caption">Quick stats from Forge of Foes: pick a challenge rating</T>
      <View style={styles.types}>
        {QUICK_CRS.map((label) => (
          <Chip key={label} label={`CR ${label}`} active={current === parseCR(label)} onPress={() => apply(parseCR(label)!)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Input
          value={custom}
          onChangeText={setCustom}
          placeholder="Other CR, up to 30"
          keyboardType="numbers-and-punctuation"
          accessibilityLabel="Other challenge rating"
          style={{ flex: 1 }}
        />
        <Button
          label="Apply"
          compact
          variant="outline"
          disabled={parseCR(custom) === null}
          onPress={() => {
            const cr = parseCR(custom);
            if (cr !== null) apply(Math.min(cr, FORGE[FORGE.length - 1].cr));
            setCustom('');
          }}
        />
      </View>
      {current !== null ? (
        <T v="caption">
          CR {formatCR(current)}: AC {forgeFor(current).ac}, {forgeFor(current).hp} HP, +{forgeFor(current).attackBonus} to hit,{' '}
          {forgeFor(current).attacks} attacks of {forgeFor(current).damage} damage. Add a special feature or two to make it
          memorable.
        </T>
      ) : null}
    </View>
  );
}

function KeyValueEditor({
  items,
  onChange,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
  compactKeys,
}: {
  items: KeyValue[];
  onChange: (items: KeyValue[]) => void;
  keyPlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
  compactKeys?: boolean;
}) {
  const set = (i: number, patch: Partial<KeyValue>) =>
    onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <View style={{ gap: 8 }}>
      {items.map((it, i) => (
        <View key={i} style={styles.kvRow}>
          <Input
            value={it.key}
            onChangeText={(key) => set(i, { key })}
            placeholder={keyPlaceholder}
            accessibilityLabel={`${keyPlaceholder} ${i + 1}`}
            style={{ width: compactKeys ? 76 : 120 }}
          />
          <Input
            value={it.value}
            onChangeText={(value) => set(i, { value })}
            placeholder={valuePlaceholder}
            accessibilityLabel={it.key || `${valuePlaceholder} ${i + 1}`}
            keyboardType={compactKeys ? 'numbers-and-punctuation' : 'default'}
            style={{ flex: 1 }}
          />
          <IconButton
            icon="close"
            label={`Remove ${it.key || 'row'}`}
            onPress={() => onChange(items.filter((_, j) => j !== i))}
          />
        </View>
      ))}
      <Button
        label={addLabel}
        icon="plus"
        compact
        style={{ alignSelf: 'flex-start' }}
        onPress={() => onChange([...items, { key: '', value: '' }])}
      />
    </View>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <T v="caption">{label}</T>
      <Input
        value={text}
        accessibilityLabel={label}
        keyboardType="numbers-and-punctuation"
        onChangeText={(t) => {
          setText(t);
          const n = Number(t);
          if (t.trim() !== '' && Number.isFinite(n)) onChange(Math.round(n));
        }}
      />
    </View>
  );
}

export default function EditEntityScreen() {
  // roster=1 makes a character of your own; join=<realm id> also brings them straight into that realm.
  const params = useLocalSearchParams<{ id: string; type?: string; title?: string; roster?: string; join?: string }>();
  const router = useRouter();
  const isNew = params.id === 'new';
  const existing = useEntity(isNew ? undefined : params.id);
  // A realm entry that shows a roster character is edited as the character itself.
  useEffect(() => {
    if (existing?.characterId) router.replace(`/edit/${existing.characterId}`);
  }, [existing?.characterId, router]);
  const isRoster = isNew ? params.roster === '1' : existing?.campaignId === ROSTER_ID;
  const createCharacter = useStore((s) => s.createCharacter);
  const bringCharacter = useStore((s) => s.bringCharacter);
  const campaign = useCampaign();
  const system = useSystem();
  const isDm = useIsDm();
  // Visibility and secret blocks only matter in realms you run.
  const dmTools = useDmTools();
  const createEntity = useStore((s) => s.createEntity);
  const updateEntity = useStore((s) => s.updateEntity);
  const deleteEntity = useStore((s) => s.deleteEntity);

  const initial = useMemo<Draft>(() => {
    if (existing) {
      return {
        type: existing.type,
        title: existing.title,
        summary: existing.summary,
        body: existing.body,
        fields: existing.fields,
        abilities: existing.abilities,
        stats: existing.stats,
        tags: existing.tags.join(', '),
        visibility: existing.visibility,
        portrait: existing.portrait,
        steps: existing.steps ?? [],
      };
    }
    const type = (isRoster ? 'pc' : ENTITY_TYPES.some((t) => t.type === params.type) ? params.type : 'npc') as EntityType;
    const info = typeInfo(type);
    return {
      type,
      title: params.title ?? '',
      summary: '',
      body: '',
      fields: info.fields.map((key) => ({ key, value: '' })),
      abilities: info.hasStats ? defaultAbilities(isRoster ? 'dnd5e' : campaign?.system ?? 'other') : [],
      stats: info.hasStats ? { hp: 10, maxHp: 10, ac: 10, initBonus: 0 } : undefined,
      tags: '',
      visibility: dmTools ? info.defaultVisibility : 'players',
      steps: [],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [draft, setDraft] = useState<Draft>(initial);
  const [linkPicker, setLinkPicker] = useState(false);
  const selection = useRef({ start: initial.body.length, end: initial.body.length });
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const changeType = (type: EntityType) => {
    const info = typeInfo(type);
    const untouchedFields = draft.fields.every((f) => !f.value.trim());
    set({
      type,
      fields: untouchedFields ? info.fields.map((key) => ({ key, value: '' })) : draft.fields,
      stats: info.hasStats ? draft.stats ?? { hp: 10, maxHp: 10, ac: 10, initBonus: 0 } : undefined,
      abilities:
        info.hasStats && draft.abilities.length === 0 ? defaultAbilities(campaign?.system ?? 'other') : draft.abilities,
      visibility: dmTools ? info.defaultVisibility : 'players',
    });
  };

  const insert = (text: string) => {
    const { start, end } = selection.current;
    const body = draft.body.slice(0, start) + text + draft.body.slice(end);
    selection.current = { start: start + text.length, end: start + text.length };
    set({ body });
  };

  const save = () => {
    const patch = {
      type: draft.type,
      title: draft.title.trim() || 'Untitled',
      summary: draft.summary.trim(),
      body: draft.body,
      fields: draft.fields.filter((f) => f.key.trim()),
      abilities: draft.abilities.filter((a) => a.key.trim()),
      stats: typeInfo(draft.type).hasStats ? draft.stats : undefined,
      tags: draft.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      visibility: draft.visibility,
      portrait: draft.portrait,
      steps: draft.type === 'villain' ? draft.steps : undefined,
    };
    if (isNew && isRoster) {
      const id = createCharacter({ ...patch, visibility: 'players' });
      const entry = params.join ? bringCharacter(id, params.join) : '';
      router.replace(`/entity/${entry || id}`);
    } else if (isNew) {
      const id = createEntity(draft.type, patch);
      router.replace(`/entity/${id}`);
    } else if (existing) {
      updateEntity(existing.id, patch);
      router.back();
    }
  };

  if (!isNew && !existing) {
    return (
      <Screen>
        <T muted>This article no longer exists.</T>
      </Screen>
    );
  }

  const info = typeInfo(draft.type);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: isNew ? (isRoster ? 'New character' : `New ${info.label.toLowerCase()}`) : 'Edit',
          headerLeft: () => <Button label="Cancel" compact onPress={() => router.back()} />,
          headerRight: () => <Button label="Save" variant="primary" compact onPress={save} />,
        }}
      />

      {isNew && !isRoster ? (
        <View style={styles.types}>
          {ENTITY_TYPES.map((t) => (
            <Chip
              key={t.type}
              icon={t.icon}
              label={t.label}
              active={draft.type === t.type}
              onPress={() => changeType(t.type)}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.portraitRow}>
        {draft.portrait ? (
          <Image source={{ uri: draft.portrait }} style={styles.portraitImg} accessibilityLabel="Portrait" />
        ) : (
          <Portrait entity={{ type: draft.type, title: draft.title }} size={88} />
        )}
        <View style={{ gap: 8 }}>
          <Button
            label={draft.portrait ? 'Change picture' : 'Add picture'}
            icon="image-plus"
            variant="outline"
            compact
            onPress={async () => {
              const uri = await pickPortrait();
              if (uri) set({ portrait: uri });
            }}
          />
          {draft.portrait ? (
            <Button label="Remove picture" compact variant="danger" onPress={() => set({ portrait: undefined })} />
          ) : null}
        </View>
      </View>

      <Field label="Name" value={draft.title} onChangeText={(title) => set({ title })} placeholder={`Name this ${info.label.toLowerCase()}`} autoFocus={isNew && !draft.title} />
      <Field
        label="One-line summary"
        value={draft.summary}
        onChangeText={(summary) => set({ summary })}
        placeholder="What the players remember about it"
      />

      {dmTools ? (
        <View style={styles.visRow}>
          <Chip
            icon="seal"
            label="DM only"
            tone="wax"
            active={draft.visibility === 'dm'}
            onPress={() => set({ visibility: 'dm' })}
          />
          <Chip
            icon="eye"
            label="Shared with players"
            active={draft.visibility === 'players'}
            onPress={() => set({ visibility: 'players' })}
          />
        </View>
      ) : null}

      {info.hasStats && draft.stats ? (
        <>
          <SectionHeader title="Combat" />
          {draft.type === 'monster' ? <ForgePicker draft={draft} onApply={set} /> : null}
          <View style={styles.statRow}>
            <NumberField label="HP" value={draft.stats.hp} onChange={(hp) => set({ stats: { ...draft.stats!, hp } })} />
            <NumberField
              label="Max HP"
              value={draft.stats.maxHp}
              onChange={(maxHp) => set({ stats: { ...draft.stats!, maxHp } })}
            />
            <NumberField
              label={system.armourLabel}
              value={draft.stats.ac}
              onChange={(ac) => set({ stats: { ...draft.stats!, ac } })}
            />
            <NumberField
              label="Init bonus"
              value={draft.stats.initBonus}
              onChange={(initBonus) => set({ stats: { ...draft.stats!, initBonus } })}
            />
          </View>
          <SectionHeader title="Abilities" />
          <KeyValueEditor
            items={draft.abilities}
            onChange={(abilities) => set({ abilities })}
            keyPlaceholder="Name"
            valuePlaceholder="Score"
            addLabel="Add ability"
            compactKeys
          />
        </>
      ) : null}

      {draft.type === 'villain' ? (
        <>
          <SectionHeader title="Steps toward the goal" />
          <T v="caption" style={{ marginBottom: 6 }}>
            Sly Flourish suggests three sub-goals that take the villain to their major goal. Tick them off as the story moves.
          </T>
          <CheckList items={draft.steps} onChange={(steps) => set({ steps })} placeholder="Add a step toward the goal" />
        </>
      ) : null}

      <SectionHeader title="Details" />
      <KeyValueEditor
        items={draft.fields}
        onChange={(fields) => set({ fields })}
        keyPlaceholder="Label"
        valuePlaceholder="Detail"
        addLabel="Add detail"
      />

      <SectionHeader title="Notes" />
      <View style={styles.toolbar}>
        <Button label="Link" icon="link-variant" compact variant="outline" onPress={() => setLinkPicker(true)} />
        {dmTools ? (
          <Button
            label="Secret"
            icon="seal"
            compact
            variant="outline"
            onPress={() => insert('\n:::secret\n\n:::\n')}
          />
        ) : null}
        <Button label="Heading" compact variant="outline" onPress={() => insert('\n# ')} />
      </View>
      <Input
        multiline
        value={draft.body}
        onChangeText={(body) => set({ body })}
        onSelectionChange={(e) => {
          selection.current = e.nativeEvent.selection;
        }}
        placeholder="History, motives, what happens if the players poke at it…"
        accessibilityLabel="Notes"
        style={{ minHeight: 200 }}
      />
      <T v="caption" style={{ marginTop: 6 }}>
        [[Name]] links another article. Text between :::secret and ::: is sealed from players.
      </T>

      <View style={{ marginTop: 16 }}>
        <Field
          label="Tags"
          value={draft.tags}
          onChangeText={(tags) => set({ tags })}
          placeholder="ally, act two, haunted"
          hint="Separate tags with commas."
        />
      </View>

      {!isNew && existing && (isDm || isRoster) ? (
        <Button
          label={isRoster ? 'Delete character' : 'Delete article'}
          icon="delete-outline"
          variant="danger"
          style={{ marginTop: 24, alignSelf: 'flex-start' }}
          onPress={() =>
            confirm(
              `Delete ${existing.title}?`,
              isRoster
                ? 'They leave your roster. Wherever they appear in a realm, a plain copy stays behind.'
                : 'Links to it will show as missing.',
              'Delete',
              () => {
                deleteEntity(existing.id);
                router.dismissTo(isRoster ? '/campaigns' : '/wiki');
              },
            )
          }
        />
      ) : null}

      <EntityPicker
        visible={linkPicker}
        title="Link to an article"
        onClose={() => setLinkPicker(false)}
        onDone={(ids) => {
          const target = useStore.getState().entities.find((e) => e.id === ids[0]);
          if (target) insert(`[[${target.title}]]`);
          setLinkPicker(false);
        }}
        onCreate={(title) => {
          insert(`[[${title}]]`);
          setLinkPicker(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  portraitRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  portraitImg: { width: 88, height: 88, borderRadius: radius.m, backgroundColor: color.vellum },
  visRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  statRow: { flexDirection: 'row', gap: 8 },
  kvRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
});
