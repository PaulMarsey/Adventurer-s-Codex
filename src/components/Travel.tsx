import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useCampaign } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { ROSTER_ID, type Entity } from '@/lib/types';
import { EditableText } from './EditableText';
import { OrbMark } from './Orb';
import { Button, Icon, T } from './ui';
import { color, radius, roleTint } from './theme';

/** A roster character appearing in this realm: who they are lives in the roster, what they do here lives here. */
function LinkedBanner({ entry }: { entry: Entity }) {
  const router = useRouter();
  const campaign = useCampaign();
  const updateEntity = useStore((s) => s.updateEntity);
  const character = useStore((s) => s.entities.find((e) => e.id === entry.characterId));
  const visiting = campaign?.role === 'player';
  if (!character) return null;
  return (
    <View style={[styles.panel, { borderColor: visiting ? color.arcane : color.lamp }]}>
      <View style={styles.head}>
        <Icon name="orbit" size={16} tint={visiting ? color.arcane : color.lamp} />
        <T v="small" style={{ flex: 1 }}>
          {visiting
            ? `Your character, adventuring in ${campaign?.name}. Hit points and edits carry back to your roster.`
            : `Your character ${character.title}, appearing here as ${entry.type === 'pc' ? 'a player character' : 'an NPC'}.`}
        </T>
      </View>
      <Button
        label="Open in your roster"
        icon="account-box-outline"
        compact
        style={{ alignSelf: 'flex-start' }}
        onPress={() => router.push(`/entity/${character.id}`)}
      />
      <T v="caption" style={{ marginTop: 6 }}>
        In this realm only
      </T>
      <EditableText
        value={entry.body}
        editable
        placeholder={visiting ? 'Notes for this one-shot: who you met, what you owe' : 'Their role in this realm, kept apart from the character'}
        onSave={(body) => updateEntity(entry.id, { body })}
      />
    </View>
  );
}

/** A roster character: the realms they travel to, and the way to more. */
function RosterPanel({ character }: { character: Entity }) {
  const router = useRouter();
  const campaigns = useStore((s) => s.campaigns);
  const appearances = useStore(useShallow((s) => s.entities.filter((e) => e.characterId === character.id)));
  const bringCharacter = useStore((s) => s.bringCharacter);
  const travelTo = useStore((s) => s.travelTo);
  const activeId = useStore((s) => s.activeCampaignId);
  const inRealm = new Set(appearances.map((a) => a.campaignId));
  const elsewhere = campaigns.filter((c) => !inRealm.has(c.id));

  return (
    <View style={[styles.panel, { borderColor: color.rule }]}>
      <T v="caption">{appearances.length ? 'Travels to' : 'In your roster, not in any realm yet'}</T>
      {appearances.map((a) => {
        const realm = campaigns.find((c) => c.id === a.campaignId);
        if (!realm) return null;
        const role = realm.role ?? 'dm';
        return (
          <View key={a.id} style={styles.realm}>
            <OrbMark role={role} size={30} />
            <View style={{ flex: 1 }}>
              <T>{realm.name}</T>
              <T v="caption" tint={roleTint(role)}>
                {role === 'player' ? 'As your player character' : `As ${a.type === 'pc' ? 'a PC' : 'an NPC'} in your realm`}
              </T>
            </View>
            <Button
              label={realm.id === activeId ? 'Open' : 'Go'}
              compact
              onPress={() => {
                if (realm.id !== activeId) travelTo(realm.id);
                router.push(`/entity/${a.id}`);
              }}
            />
          </View>
        );
      })}
      {elsewhere.length ? (
        <>
          <T v="caption" style={{ marginTop: 8 }}>
            Bring {character.title || 'them'} into
          </T>
          <View style={styles.wrap}>
            {elsewhere.map((realm) => (
              <Button
                key={realm.id}
                label={`${realm.name}${realm.role === 'player' ? ' as your PC' : ' as an NPC'}`}
                icon="account-arrow-right-outline"
                compact
                onPress={() => bringCharacter(character.id, realm.id)}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

/** Where a character travels, or which roster character a realm entry shows. */
export function TravelPanel({ raw }: { raw: Entity }) {
  if (raw.campaignId === ROSTER_ID) return <RosterPanel character={raw} />;
  if (raw.characterId) return <LinkedBanner entry={raw} />;
  return null;
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: radius.m, padding: 12, gap: 6, marginBottom: 12, backgroundColor: color.vellum },
  head: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  realm: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
