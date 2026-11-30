import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { InlineText, RichText } from '@/components/RichText';
import { Button, Empty, HpBar, Icon, IconButton, Row, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { rollInitiative, signed } from '@/lib/dice';
import { useCampaignEntities, useEntity, useIsDm, useSessions, useSystem } from '@/lib/hooks';
import { mentions } from '@/lib/richtext';
import { useStore } from '@/lib/store';
import { abilityModifier, typeInfo } from '@/lib/templates';
import type { Session } from '@/lib/types';

function sessionText(s: Session) {
  return [
    s.strongStart,
    s.recap,
    s.encounterNotes,
    ...Object.values(s.characterNotes),
    ...s.scenes.map((x) => x.text),
    ...s.rewards.map((x) => x.text),
  ].join('\n');
}

export default function EntityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const entity = useEntity(id);
  const isDm = useIsDm();
  const system = useSystem();
  const all = useCampaignEntities();
  const sessions = useSessions();
  const updateEntity = useStore((s) => s.updateEntity);
  const adjustHp = useStore((s) => s.adjustEntityHp);
  const showOnTable = useStore((s) => s.showOnTable);
  const addCombatants = useStore((s) => s.addCombatants);

  const backlinks = useMemo(() => {
    if (!entity?.title) return { entities: [], sessions: [] };
    const linkedEntities = all.filter(
      (e) =>
        e.id !== entity.id &&
        (isDm || e.visibility === 'players') &&
        mentions([e.summary, e.body, ...e.fields.map((f) => f.value)].join('\n'), entity.title),
    );
    const linkedSessions = sessions.filter(
      (s) => (isDm || s.status === 'played') && mentions(isDm ? sessionText(s) : s.recap, entity.title),
    );
    return { entities: linkedEntities, sessions: linkedSessions };
  }, [all, sessions, entity, isDm]);

  if (!entity || (!isDm && entity.visibility === 'dm')) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <Empty text="This article isn’t available." action={<Button label="Back" onPress={() => router.back()} />} />
      </Screen>
    );
  }

  const info = typeInfo(entity.type);
  const fields = entity.fields.filter((f) => f.value.trim());
  const abilities = entity.abilities.filter((a) => a.value.trim());
  const canEdit = isDm || entity.type === 'pc';

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () =>
            canEdit ? (
              <IconButton
                icon="pencil-outline"
                label="Edit"
                tint={color.verdigris}
                onPress={() => router.push(`/edit/${entity.id}`)}
              />
            ) : null,
        }}
      />

      {entity.portrait ? (
        <Image
          source={{ uri: entity.portrait }}
          style={styles.portrait}
          accessibilityLabel={`Portrait of ${entity.title}`}
        />
      ) : null}

      <View style={styles.titleBlock}>
        <View style={styles.typeLine}>
          <Icon name={info.icon} size={16} tint={color.ash} />
          <T v="caption">{info.label}</T>
          {entity.tags.length ? <T v="caption">, {entity.tags.join(', ')}</T> : null}
        </View>
        <T v="display" accessibilityRole="header">
          {entity.title || 'Untitled'}
        </T>
        {entity.summary ? (
          <T v="heading" italic muted style={{ fontFamily: font.displayItalic }}>
            {entity.summary}
          </T>
        ) : null}
      </View>

      {isDm ? (
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: entity.visibility === 'players' }}
          accessibilityLabel="Shared with players"
          onPress={() =>
            updateEntity(entity.id, { visibility: entity.visibility === 'dm' ? 'players' : 'dm' })
          }
          style={[
            styles.visibility,
            entity.visibility === 'dm'
              ? { borderColor: color.wax, backgroundColor: color.waxDeep }
              : { borderColor: color.verdigris, backgroundColor: color.verdigrisDeep },
          ]}
        >
          <Icon
            name={entity.visibility === 'dm' ? 'seal' : 'eye'}
            size={16}
            tint={entity.visibility === 'dm' ? color.waxText : color.verdigris}
          />
          <T v="small" tint={entity.visibility === 'dm' ? color.waxText : color.verdigris}>
            {entity.visibility === 'dm' ? 'DM only. Tap to reveal to players.' : 'Players can see this. Tap to seal.'}
          </T>
        </Pressable>
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Show on table"
          icon="television"
          variant="outline"
          compact
          onPress={() => {
            showOnTable(entity.id);
            router.push('/table');
          }}
        />
        {entity.stats ? (
          <Button
            label="Add to combat"
            icon="sword-cross"
            variant="outline"
            compact
            onPress={() => {
              const s = entity.stats!;
              addCombatants([
                {
                  name: entity.title,
                  initiative: rollInitiative(s.initBonus),
                  hp: s.hp,
                  maxHp: s.maxHp,
                  ac: s.ac,
                  entityId: entity.id,
                  isPc: entity.type === 'pc',
                },
              ]);
              router.navigate('/combat');
            }}
          />
        ) : null}
      </View>

      {entity.stats ? (
        <View style={styles.statBlock}>
          <View style={styles.statRow}>
            <View style={styles.stat}>
              <T v="caption">Hit points</T>
              <T v="title">
                {entity.stats.hp}
                <T v="heading" muted>
                  /{entity.stats.maxHp}
                </T>
              </T>
            </View>
            <View style={styles.stat}>
              <T v="caption">{system.armourLabel}</T>
              <T v="title">{entity.stats.ac}</T>
            </View>
            <View style={styles.stat}>
              <T v="caption">Initiative</T>
              <T v="title">{signed(entity.stats.initBonus)}</T>
            </View>
          </View>
          <HpBar hp={entity.stats.hp} maxHp={entity.stats.maxHp} />
          {entity.type === 'pc' ? (
            <View style={styles.hpButtons}>
              {[-5, -1, 1, 5].map((d) => (
                <Button
                  key={d}
                  label={d > 0 ? `+${d}` : `${d}`}
                  compact
                  variant="outline"
                  accessibilityLabel={d > 0 ? `Heal ${d}` : `Damage ${-d}`}
                  onPress={() => adjustHp(entity.id, d)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
          ) : null}
          {abilities.length ? (
            <View style={styles.abilities}>
              {abilities.map((a) => {
                const mod = system.id === 'dnd5e' ? abilityModifier(a.value) : null;
                return (
                  <View key={a.key} style={styles.ability}>
                    <T v="caption">{a.key}</T>
                    <T v="heading">{a.value}</T>
                    {mod !== null ? <T v="caption">{signed(mod)}</T> : null}
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      {fields.length ? (
        <View style={styles.fields}>
          {fields.map((f) => (
            <View key={f.key} style={styles.fieldRow}>
              <T v="small" muted style={styles.fieldKey}>
                {f.key}
              </T>
              <InlineText text={f.value} style={{ flex: 1 }} />
            </View>
          ))}
        </View>
      ) : null}

      {entity.body.trim() ? (
        <View style={{ marginTop: 12 }}>
          <RichText text={entity.body} />
        </View>
      ) : canEdit ? (
        <Pressable onPress={() => router.push(`/edit/${entity.id}`)} style={styles.emptyBody}>
          <T muted italic>
            Nothing written yet. Tap to add notes.
          </T>
        </Pressable>
      ) : null}

      {backlinks.entities.length || backlinks.sessions.length ? (
        <>
          <SectionHeader title="Mentioned in" />
          {backlinks.entities.map((e) => (
            <Row
              key={e.id}
              icon={typeInfo(e.type).icon}
              title={e.title}
              subtitle={typeInfo(e.type).label}
              onPress={() => router.push(`/entity/${e.id}`)}
            />
          ))}
          {backlinks.sessions.map((s, i) => (
            <Row
              key={s.id}
              icon="feather"
              title={`Session ${s.number}${s.title ? `: ${s.title}` : ''}`}
              subtitle={s.status === 'played' ? 'Played' : 'Planned'}
              onPress={isDm ? () => router.push(`/session/${s.id}`) : undefined}
              last={i === backlinks.sessions.length - 1}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  portrait: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 360,
    borderRadius: radius.m,
    backgroundColor: color.vellum,
    marginBottom: 16,
    alignSelf: 'center',
  },
  titleBlock: { gap: 4, marginBottom: 14 },
  typeLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  visibility: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.s,
    paddingHorizontal: 12,
    minHeight: 40,
    alignSelf: 'flex-start',
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 8 },
  statBlock: { backgroundColor: color.vellum, borderRadius: radius.m, padding: 14, gap: 10, marginTop: 8 },
  statRow: { flexDirection: 'row' },
  stat: { flex: 1, gap: 2 },
  hpButtons: { flexDirection: 'row', gap: 8 },
  abilities: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  ability: {
    minWidth: 56,
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: color.rule,
    borderRadius: radius.s,
  },
  fields: { marginTop: 14, gap: 8 },
  fieldRow: { flexDirection: 'row', gap: 12 },
  fieldKey: { width: 92 },
  emptyBody: {
    marginTop: 14,
    padding: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.rule,
    borderRadius: radius.s,
  },
});
