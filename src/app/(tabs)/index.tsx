import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { Portrait } from '@/components/Portrait';
import { InlineText } from '@/components/RichText';
import { Button, HpBar, Icon, IconButton, Row, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { useCampaign, useIsDm, useSecrets, useSessions, useSystem, useVisibleEntities } from '@/lib/hooks';
import { useAiSettings } from '@/lib/ai';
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
  const hasAiKey = useAiSettings((s) => !!s.apiKey);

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

      {campaign.tokens && party.length ? <Tokens /> : null}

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
        icon="archive-outline"
        title="Vault catalogue"
        subtitle="Every curio's rule, safe handling and where it is now"
        onPress={() => router.push('/catalogue')}
      />
      {isDm ? (
        <Row
          icon="auto-fix"
          title="AI helper settings"
          subtitle={hasAiKey ? 'Connected. Describe any location from its article.' : 'Add your Claude API key to describe places'}
          onPress={() => router.push('/settings')}
        />
      ) : null}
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

/** House-rule tokens (e.g. Sweep Tokens): one row per PC with spend and earn buttons. */
function Tokens() {
  const campaign = useCampaign()!;
  const rule = campaign.tokens!;
  const party = useVisibleEntities('pc');
  const isDm = useIsDm();
  const setTokens = useStore((s) => s.setTokens);
  const resetTokens = useStore((s) => s.resetTokens);
  return (
    <>
      <SectionHeader
        title={rule.name}
        action={isDm ? <Button label="New job" icon="refresh" compact accessibilityLabel={`New job: reset everyone to ${rule.start}`} onPress={resetTokens} /> : undefined}
      />
      {party.map((pc) => {
        const n = pc.tokens ?? rule.start;
        return (
          <View key={pc.id} style={styles.tokenRow}>
            <T style={{ flex: 1 }} numberOfLines={1}>
              {pc.title}
            </T>
            <IconButton icon="minus" label={`${pc.title} spends a token`} size={18} onPress={() => setTokens(pc.id, n - 1)} />
            <View style={styles.pips} accessibilityLabel={`${n} of ${rule.max}`}>
              {Array.from({ length: rule.max }, (_, i) => (
                <Icon key={i} name={i < n ? 'circle' : 'circle-outline'} size={16} tint={i < n ? color.hpLow : color.dim} />
              ))}
            </View>
            <IconButton icon="plus" label={`${pc.title} earns a token`} size={18} onPress={() => setTokens(pc.id, n + 1)} />
          </View>
        );
      })}
    </>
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
  tokenRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  pips: { flexDirection: 'row', gap: 4, minWidth: 40, justifyContent: 'center' },
});
