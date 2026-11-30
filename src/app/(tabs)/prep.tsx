import { useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { RichText } from '@/components/RichText';
import { Button, Empty, IconButton, Row, SectionHeader, Screen, T } from '@/components/ui';
import { color } from '@/components/theme';
import { useIdeas, useIsDm, useSecrets, useSessions, useVisibleEntities } from '@/lib/hooks';
import { field } from '@/lib/templates';
import { useStore } from '@/lib/store';

function formatDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function DmPrep() {
  const router = useRouter();
  const navigation = useNavigation();
  const sessions = useSessions();
  const secrets = useSecrets();
  const villains = useVisibleEntities('villain');
  const openIdeas = useIdeas().filter((i) => i.status === 'open');
  const createSession = useStore((s) => s.createSession);

  const newSession = () => router.push(`/session/${createSession()}`);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Session prep',
      headerRight: () => <IconButton icon="plus" label="New session" tint={color.verdigris} onPress={newSession} />,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const planned = sessions.filter((s) => s.status === 'planned').sort((a, b) => a.number - b.number);
  const played = sessions.filter((s) => s.status === 'played');
  const hidden = secrets.filter((s) => !s.revealed).length;

  return (
    <Screen>
      <T muted style={{ marginBottom: 4 }}>
        Each session follows Sly Flourish’s eight Lazy DM steps. Prep only what you need.
      </T>

      <SectionHeader title="Coming up" action={<Button label="New session" icon="plus" compact onPress={newSession} />} />
      {planned.length === 0 ? (
        <Empty text="No sessions planned." />
      ) : (
        planned.map((s, i) => {
          const done = s.scenes.filter((x) => x.done).length;
          return (
            <Row
              key={s.id}
              icon="feather"
              iconTint={color.verdigris}
              title={`${s.number}. ${s.title || 'Untitled session'}`}
              subtitle={`${formatDate(s.date)}. ${s.scenes.length} scenes, ${s.secretIds.length} secrets ready${
                done ? `, ${done} scenes done` : ''
              }`}
              onPress={() => router.push(`/session/${s.id}`)}
              last={i === planned.length - 1}
            />
          );
        })
      )}

      <SectionHeader title="Tools" />
      <Row
        icon="book-open-variant"
        iconTint={color.verdigris}
        title="Casebook"
        subtitle={`${openIdeas.length} potential ${openIdeas.length === 1 ? 'case' : 'cases'}, plus tables to roll on`}
        onPress={() => router.push('/casebook')}
      />
      <Row
        icon="auto-fix"
        iconTint={color.verdigris}
        title="Describe a place"
        subtitle="AI read-aloud text for somewhere the players just wandered into"
        onPress={() => router.push('/describe/new')}
      />
      <Row
        icon="lighthouse"
        iconTint={color.verdigris}
        title="Session Zero"
        subtitle="Pitch, six truths, house rules, safety tools, player brief"
        onPress={() => router.push('/zero')}
        last
      />

      <SectionHeader
        title="Villains"
        action={<Button label="Add" icon="plus" compact onPress={() => router.push({ pathname: '/edit/[id]', params: { id: 'new', type: 'villain' } })} />}
      />
      <T v="caption" style={{ marginBottom: 4 }}>
        Think through their eyes before each session. What do they do next?
      </T>
      {villains.length === 0 ? <T muted italic>No villains yet.</T> : null}
      {villains.map((v, i) => {
        const steps = v.steps ?? [];
        const done = steps.filter((x) => x.done).length;
        const goal = field(v.fields, 'Major goal');
        return (
          <Row
            key={v.id}
            icon="chess-king"
            iconTint={color.waxText}
            title={v.title}
            subtitle={[goal ? `Goal: ${goal.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, a, b) => b ?? a)}` : v.summary, steps.length ? `${done} of ${steps.length} steps done` : '']
              .filter(Boolean)
              .join('. ')}
            onPress={() => router.push(`/entity/${v.id}`)}
            last={i === villains.length - 1}
          />
        );
      })}

      <SectionHeader title="Secrets & clues" />
      <Row
        icon="seal"
        iconTint={color.waxText}
        title={`${hidden} waiting to be found`}
        subtitle="Your pool of reusable secrets. Unrevealed ones carry into each new session."
        onPress={() => router.push('/secrets')}
        last
      />

      {played.length ? (
        <>
          <SectionHeader title="Played" />
          {played.map((s, i) => (
            <Row
              key={s.id}
              icon="check"
              title={`${s.number}. ${s.title || 'Untitled session'}`}
              subtitle={s.recap ? s.recap.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, a, b) => b ?? a) : formatDate(s.date)}
              onPress={() => router.push(`/session/${s.id}`)}
              last={i === played.length - 1}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function Journal() {
  const router = useRouter();
  const navigation = useNavigation();
  const sessions = useSessions().filter((s) => s.status === 'played');
  const found = useSecrets().filter((s) => s.revealed).length;

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Journal', headerRight: () => null });
  }, [navigation]);

  return (
    <Screen>
      <Row
        icon="lighthouse"
        iconTint={color.verdigris}
        title="Campaign guide"
        subtitle="The pitch, truths, house rules and safety tools"
        onPress={() => router.push('/zero')}
      />
      <Row
        icon="seal"
        iconTint={color.verdigris}
        title={`${found} clues discovered`}
        onPress={() => router.push('/secrets')}
        last
      />
      {sessions.length === 0 ? (
        <Empty text="No sessions played yet. Recaps appear here after each game." />
      ) : (
        sessions.map((s) => (
          <View key={s.id} style={styles.entry}>
            <T v="caption">{formatDate(s.date)}</T>
            <T v="heading" accessibilityRole="header">
              {s.number}. {s.title || 'Untitled session'}
            </T>
            {s.recap ? <RichText text={s.recap} /> : <T muted italic>No recap written.</T>}
          </View>
        ))
      )}
    </Screen>
  );
}

export default function PrepScreen() {
  const isDm = useIsDm();
  return <NeedsCampaign>{isDm ? <DmPrep /> : <Journal />}</NeedsCampaign>;
}

const styles = StyleSheet.create({
  entry: {
    gap: 4,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
});
