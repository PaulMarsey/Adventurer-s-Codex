import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { GalaxyOrb } from '@/components/Orb';
import { Portrait } from '@/components/Portrait';
import { InlineText } from '@/components/RichText';
import { Button, HpBar, Icon, IconButton, Row, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius, roleTint } from '@/components/theme';
import { useCampaign, useDmTools, useIsDm, useRealmRole, useRoster, useSecrets, useSessions, useSystem, useVisibleEntities } from '@/lib/hooks';
import type { Entity } from '@/lib/types';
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
  const dmTools = useDmTools();
  const party = useVisibleEntities('pc');
  const sessions = useSessions();
  const secrets = useSecrets();
  const next = [...sessions].reverse().find((s) => s.status === 'planned');
  const last = sessions.find((s) => s.status === 'played');
  const unrevealed = secrets.filter((s) => !s.revealed).length;
  const install = useInstallPrompt();
  const hasAiKey = useAiSettings((s) => !!s.apiKey);
  const role = useRealmRole();
  const visiting = role === 'player';
  const tint = roleTint(role);
  const mine = party.filter((pc) => pc.characterId);
  const others = visiting ? party.filter((pc) => !pc.characterId) : party;

  return (
    <Screen>
      <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        <View style={styles.heroTop}>
          <View style={[styles.rolePill, { borderColor: tint }]}>
            <Icon name={visiting ? 'orbit' : 'lamp'} size={14} tint={tint} />
            <T v="caption" tint={tint}>
              {visiting ? (campaign.runBy ? `Visiting ${campaign.runBy}’s realm` : 'A realm you visit') : 'Your realm'}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Travel to another realm"
            onPress={() => router.push('/campaigns')}
            style={styles.switcher}
          >
            <Icon name="orbit" size={16} tint={color.verdigris} />
            <T v="caption" tint={color.verdigris}>
              Realms
            </T>
          </Pressable>
        </View>
        <View style={styles.heroBody}>
          <View style={{ flex: 1, gap: 6 }}>
            <T v="display" accessibilityRole="header">
              {campaign.name}
            </T>
            {campaign.tagline ? (
              <T muted italic>
                {campaign.tagline}
              </T>
            ) : null}
            <T v="caption">
              {visiting ? `${system.label}. You’re a player here; your journal is yours alone.` : `${system.label}. The whole world at your fingertips.`}
            </T>
          </View>
          <GalaxyOrb size={116} role={role} />
        </View>
      </View>

      {visiting ? <HereAs mine={mine} /> : <ModeSwitch />}

      {visiting ? (
        <View style={styles.nextCard}>
          <T v="caption">{last ? 'Last time' : 'Your journal'}</T>
          {last ? (
            <>
              <T v="heading">
                {last.number}. {last.title || 'Untitled session'}
              </T>
              {last.recap ? <InlineText text={last.recap} numberOfLines={4} /> : <T muted italic>No notes written yet.</T>}
            </>
          ) : (
            <T muted>Nothing written yet. After each game, note what happened, who you met and what you found.</T>
          )}
          <View style={styles.nextFooter}>
            <Button
              label="New journal entry"
              icon="feather"
              variant="primary"
              compact
              onPress={() => {
                const { createSession, updateSession } = useStore.getState();
                const id = createSession();
                updateSession(id, { status: 'played' });
                router.push(`/session/${id}`);
              }}
            />
            {last ? <Button label="Open" compact onPress={() => router.push(`/session/${last.id}`)} /> : null}
          </View>
        </View>
      ) : dmTools ? (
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
        title={visiting ? 'The rest of the party' : 'Party'}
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
      {others.length === 0 ? (
        <T muted>{visiting ? 'No one else yet.' : 'No player characters yet.'}</T>
      ) : (
        others.map((pc, i) => {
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
              last={i === others.length - 1}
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

      {campaign.tokens && (visiting ? mine.length : party.length) ? <Tokens only={visiting ? mine : undefined} /> : null}

      <SectionHeader title={visiting ? 'Your notes' : 'At the table'} />
      {visiting ? null : (
        <Row
          icon="television"
          title="Table screen"
          subtitle="Show a portrait or map to the players on a second screen"
          onPress={() => router.push('/table')}
        />
      )}
      {visiting ? null : (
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
      )}
      <Row
        icon={visiting ? 'treasure-chest' : 'archive-outline'}
        title={visiting ? 'Items and loot' : 'Vault catalogue'}
        subtitle={visiting ? 'Curios, magic items and things you carry' : "Every curio's rule, safe handling and where it is now"}
        onPress={() => router.push('/catalogue')}
      />
      {dmTools ? (
        <Row
          icon="auto-fix"
          title="AI helper settings"
          subtitle={hasAiKey ? 'Connected. Describe any location from its article.' : 'Add your Claude API key to describe places'}
          onPress={() => router.push('/settings')}
        />
      ) : null}
      <Row
        icon="orbit"
        title="Realms, characters and backup"
        subtitle="Travel between realms, keep your travelling characters, back everything up"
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
              subtitle="The latest APK. Move realms across with a backup file."
              onPress={() => void Linking.openURL(apkUrl!)}
              last
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

/** In a realm you visit: the characters you've brought, and a way to join with another. */
function HereAs({ mine }: { mine: Entity[] }) {
  const router = useRouter();
  const campaign = useCampaign()!;
  const roster = useRoster();
  const bringCharacter = useStore((s) => s.bringCharacter);
  const system = useSystem();
  const here = new Set(mine.map((m) => m.characterId));
  const free = roster.filter((c) => !here.has(c.id));
  return (
    <View style={styles.hereAs}>
      <T v="caption">{mine.length ? 'You’re here as' : 'Join this realm'}</T>
      {mine.map((pc) => (
        <Row
          key={pc.id}
          title={pc.title || 'Unnamed'}
          subtitle={pc.summary || 'From your roster'}
          left={<Portrait entity={pc} size={46} />}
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
          last
        />
      ))}
      {free.length ? (
        <View style={styles.joinRow}>
          {free.map((c) => (
            <Button
              key={c.id}
              label={mine.length ? `Bring ${c.title}` : `Join as ${c.title}`}
              icon="account-arrow-right-outline"
              compact
              variant={mine.length ? 'quiet' : 'outline'}
              onPress={() => bringCharacter(c.id, campaign.id)}
            />
          ))}
        </View>
      ) : null}
      {roster.length === 0 ? (
        <Button
          label="Create a character to join with"
          icon="plus"
          variant="primary"
          compact
          style={{ alignSelf: 'flex-start' }}
          onPress={() => router.push({ pathname: '/edit/[id]', params: { id: 'new', type: 'pc', roster: '1', join: campaign.id } })}
        />
      ) : null}
      <T v="caption">Hit points and changes travel with your character back to your roster.</T>
    </View>
  );
}

/** House-rule tokens (e.g. Sweep Tokens): one row per PC with spend and earn buttons. */
function Tokens({ only }: { only?: Entity[] }) {
  const campaign = useCampaign()!;
  const rule = campaign.tokens!;
  const everyone = useVisibleEntities('pc');
  const party = only ?? everyone;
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
  hero: { gap: 10, paddingTop: 36, paddingBottom: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  switcher: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 4 },
  hereAs: { backgroundColor: color.arcaneDeep, borderRadius: radius.m, padding: 14, gap: 8, marginBottom: 18 },
  joinRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
