import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { EditableText } from '@/components/EditableText';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { Row, SectionHeader, Screen, T } from '@/components/ui';
import { color } from '@/components/theme';
import { useCampaign, useIsDm, useRealmRole, useVisibleEntities } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { SessionZero } from '@/lib/types';

const EMPTY: SessionZero = { pitch: '', truths: '', houseRules: '', factions: '', safety: '', playerBrief: '', dmNotes: '' };

const SECTIONS: { key: keyof SessionZero; title: string; hint: string; players: boolean }[] = [
  { key: 'pitch', title: 'Elevator pitch', hint: 'What is the campaign about? Share this with your players.', players: true },
  { key: 'truths', title: 'Six truths', hint: 'The six most important things players should understand about the world.', players: true },
  { key: 'houseRules', title: 'House rules and character options', hint: 'Character creation limits and house rules in play.', players: true },
  { key: 'factions', title: 'Factions and patrons', hint: 'Who the characters can belong to or owe, and what brings them together.', players: true },
  { key: 'safety', title: 'Safety tools', hint: 'Lines (never appear), veils (off screen), and the pause phrase.', players: true },
  { key: 'playerBrief', title: 'Player brief', hint: 'What players need before session one.', players: true },
  { key: 'dmNotes', title: 'DM notes', hint: 'Anything about the campaign you want to keep to yourself.', players: false },
];

function Zero() {
  const router = useRouter();
  const campaign = useCampaign()!;
  const isDm = useIsDm();
  // In a realm you visit this is your own copy of what the DM shared, and every section is yours.
  const visiting = useRealmRole() === 'player';
  const villains = useVisibleEntities('villain');
  const updateCampaign = useStore((s) => s.updateCampaign);
  const zero = { ...EMPTY, ...campaign.zero };

  const save = (key: keyof SessionZero, value: string) => updateCampaign(campaign.id, { zero: { ...zero, [key]: value } });
  const sections = SECTIONS.filter((s) => isDm || (s.players && zero[s.key].trim()));

  return (
    <Screen>
      <T muted>
        {visiting
          ? 'What the DM shared about this campaign, kept in your own words.'
          : isDm
            ? 'Your Lazy DM Session Zero notes. Everything except DM notes and secret blocks is visible in player view.'
            : 'What you need to know about this campaign.'}
      </T>
      {sections.length === 0 ? (
        <T muted italic style={{ marginTop: 16 }}>
          Nothing shared yet.
        </T>
      ) : null}
      {sections.map((s) => (
        <View key={s.key}>
          <SectionHeader
            title={visiting && s.key === 'dmNotes' ? 'Your notes' : s.title}
            action={isDm && !visiting && !s.players ? <T v="caption" tint={color.waxText}>DM only</T> : undefined}
          />
          {isDm ? (
            <T v="caption" style={{ marginBottom: 4 }}>
              {visiting && s.key === 'dmNotes' ? 'Anything about the campaign you want to remember.' : s.hint}
            </T>
          ) : null}
          <EditableText value={zero[s.key]} editable={isDm} placeholder={`Write the ${s.title.toLowerCase()}`} onSave={(v) => save(s.key, v)} />
        </View>
      ))}

      {isDm && !visiting ? (
        <>
          <SectionHeader title="Villains" action={<T v="caption" tint={color.waxText}>DM only</T>} />
          <T v="caption" style={{ marginBottom: 4 }}>
            The three or four major drivers of the campaign. Give each a goal and steps toward it.
          </T>
          {villains.map((v, i) => {
            const steps = v.steps ?? [];
            return (
              <Row
                key={v.id}
                icon="chess-king"
                iconTint={color.waxText}
                title={v.title}
                subtitle={steps.length ? `${steps.filter((x) => x.done).length} of ${steps.length} steps done. ${v.summary}` : v.summary}
                onPress={() => router.push(`/entity/${v.id}`)}
                last={i === villains.length - 1}
              />
            );
          })}
          <Row
            icon="plus"
            iconTint={color.verdigris}
            title="Add a villain"
            onPress={() => router.push({ pathname: '/edit/[id]', params: { id: 'new', type: 'villain' } })}
            last
          />
        </>
      ) : null}
    </Screen>
  );
}

export default function ZeroScreen() {
  return (
    <NeedsCampaign>
      <Zero />
    </NeedsCampaign>
  );
}

