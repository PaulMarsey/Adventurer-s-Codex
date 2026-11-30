import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { Portrait } from '@/components/Portrait';
import { InlineText } from '@/components/RichText';
import { Button, HpBar, Icon, Row, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { useCampaign, useIsDm, useSecrets, useSessions, useSystem, useVisibleEntities } from '@/lib/hooks';
import { apkUrl, useInstallPrompt } from '@/lib/install';
import { useStore } from '@/lib/store';

function ModeSwitch() {
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  return (
    <View style={styles.modeWrap}>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {(['dm', 'player'] as const).map((m) => {
          const on = mode === m;
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setMode(m)}
              style={[styles.segmentItem, on && styles.segmentOn]}
            >
              <Icon name={m === 'dm' ? 'seal' : 'eye'} size={16} tint={on ? color.ink : color.ash} />
              <T v="small" tint={on ? color.ink : color.ash} style={{ fontFamily: font.medium }}>
                {m === 'dm' ? 'DM' : 'Player view'}
              </T>
            </Pressable>
          );
        })}
      </View>
      <T v="caption">
        {mode === 'dm'
          ? 'You see everything, including sealed secrets.'
          : 'Showing only what players have discovered.'}
      </T>
    </View>
  );
}

function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const campaign = useCampaign()!;
  const system = useSystem();
  const isDm = useIsDm();
  const party = useVisibleEntities('pc');
  const sessions = useSessions();
  const secrets = useSecrets();
  const next = [...sessions].reverse().find((s) => s.status === 'planned');
  const last = sessions.find((s) => s.status === 'played');
  const unrevealed = secrets.filter((s) => !s.revealed).length;
  const install = useInstallPrompt();

  return (
    <Screen>
      <View style={[styles.hero, { paddingTop: insets.top + 20 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Switch or manage campaigns"
          onPress={() => router.push('/campaigns')}
          style={styles.switcher}
        >
          <T v="caption">{system.label}</T>
          <Icon name="swap-horizontal" size={16} tint={color.verdigris} />
          <T v="caption" tint={color.verdigris}>
            Switch
          </T>
        </Pressable>
        <T v="display" accessibilityRole="header">
          {campaign.name}
        </T>
        {campaign.tagline ? (
          <T muted italic>
            {campaign.tagline}
          </T>
        ) : null}
      </View>

      <ModeSwitch />

      {isDm ? (
        <>
          {next ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/session/${next.id}`)}
              style={({ pressed }) => [styles.nextCard, pressed && { opacity: 0.85 }]}
            >
              <T v="caption">Next session</T>
              <T v="title">
                {next.number}. {next.title || 'Untitled session'}
              </T>
              {next.strongStart ? (
                <InlineText text={next.strongStart} style={{ color: color.ash }} interactive={false} numberOfLines={2} />
              ) : null}
              <View style={styles.nextFooter}>
                <T v="small" tint={color.verdigris} style={{ fontFamily: font.medium }}>
                  Open prep
                </T>
                <Icon name="chevron-right" size={18} tint={color.verdigris} />
              </View>
            </Pressable>
          ) : (
            <View style={styles.nextCard}>
              <T v="caption">Next session</T>
              <T muted>Nothing planned yet.</T>
              <Button
                label="Prep a session"
                icon="feather"
                variant="primary"
                style={{ alignSelf: 'flex-start', marginTop: 8 }}
                onPress={() => router.push(`/session/${useStore.getState().createSession()}`)}
              />
            </View>
          )}
        </>
      ) : last?.recap ? (
        <View style={styles.nextCard}>
          <T v="caption">Last time</T>
          <T v="heading">
            {last.number}. {last.title || 'Untitled session'}
          </T>
          <InlineText text={last.recap} />
        </View>
      ) : null}

      <SectionHeader
        title="Party"
        action={
          isDm ? (
            <Button
              label="Add"
              icon="plus"
              compact
              onPress={() => router.push({ pathname: '/edit/[id]', params: { id: 'new', type: 'pc' } })}
            />
          ) : undefined
        }
      />
      {party.length === 0 ? (
        <T muted>No player characters yet.</T>
      ) : (
        party.map((pc, i) => {
          const detail = pc.fields
            .filter((f) => ['Class', 'Level', 'Player'].includes(f.key) && f.value)
            .map((f) => (f.key === 'Level' ? `level ${f.value}` : f.value))
            .join(', ');
          return (
            <Row
              key={pc.id}
              title={pc.title || 'Unnamed'}
              subtitle={detail || pc.summary}
              left={<Portrait entity={pc} size={42} />}
              last={i === party.length - 1}
              onPress={() => router.push(`/entity/${pc.id}`)}
              right={
                pc.stats ? (
                  <View style={styles.partyStats}>
                    <T v="small" style={{ fontFamily: font.medium, textAlign: 'right' }}>
                      {pc.stats.hp}/{pc.stats.maxHp}
                    </T>
                    <HpBar hp={pc.stats.hp} maxHp={pc.stats.maxHp} />
                    <T v="caption" style={{ textAlign: 'right' }}>
                      {system.armourLabel} {pc.stats.ac}
                    </T>
                  </View>
                ) : undefined
              }
            />
          );
        })
      )}

      <SectionHeader title="At the table" />
      <Row
        icon="television"
        title="Table screen"
        subtitle="Show a portrait or map to the players on a second screen"
        onPress={() => router.push('/table')}
      />
      <Row
        icon="seal"
        iconTint={isDm ? color.waxText : color.verdigris}
        title={isDm ? 'Secrets & clues' : 'Clues discovered'}
        subtitle={
          isDm
            ? `${unrevealed} still hidden, ${secrets.length - unrevealed} revealed`
            : `${secrets.length - unrevealed} found so far`
        }
        onPress={() => router.push('/secrets')}
      />
      <Row
        icon="tray-arrow-down"
        title="Campaigns and backup"
        subtitle="Switch campaigns, or save a backup to move them between devices"
        onPress={() => router.push('/campaigns')}
        last={!install && !apkUrl}
      />

      {install || apkUrl ? (
        <>
          <SectionHeader title="Get the app" />
          {install ? (
            <Row
              icon="monitor-arrow-down"
              title="Install on this device"
              subtitle="Opens from your home screen or desktop and works offline"
              onPress={() => void install()}
              last={!apkUrl}
            />
          ) : null}
          {apkUrl ? (
            <Row
              icon="android"
              title="Download the Android app"
              subtitle="The latest APK. Move campaigns across with a backup file."
              onPress={() => void Linking.openURL(apkUrl!)}
              last
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

export default function HomeScreen() {
  return (
    <NeedsCampaign>
      <Home />
    </NeedsCampaign>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 6, paddingTop: 36, paddingBottom: 18 },
  switcher: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, alignSelf: 'flex-start' },
  modeWrap: { gap: 6, marginBottom: 18 },
  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: color.rule,
    borderRadius: radius.s,
    padding: 3,
    alignSelf: 'flex-start',
  },
  segmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: radius.s - 2,
  },
  segmentOn: { backgroundColor: color.verdigris },
  nextCard: {
    backgroundColor: color.vellum,
    borderRadius: radius.m,
    padding: 16,
    gap: 6,
  },
  nextFooter: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4 },
  partyStats: { width: 72, gap: 4, alignItems: 'stretch' },
});
