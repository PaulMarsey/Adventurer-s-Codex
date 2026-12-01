import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { BackupSection } from '@/components/BackupSection';
import { OrbMark } from '@/components/Orb';
import { Portrait } from '@/components/Portrait';
import { Button, Chip, Field, Icon, Row, SectionHeader, Screen, T } from '@/components/ui';
import { color, radius, roleTint } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { useRoster } from '@/lib/hooks';
import { sampleCampaign } from '@/lib/seed';
import { useStore } from '@/lib/store';
import { syncedAgo, useSync } from '@/lib/sync';
import { SYSTEMS, systemInfo } from '@/lib/templates';
import type { Campaign, GameSystem, RealmRole } from '@/lib/types';

/** House-rule tokens per player, like Sweep Tokens or Inspiration. */
function TokenSettings({ campaignId }: { campaignId: string }) {
  const campaign = useStore((s) => s.campaigns.find((c) => c.id === campaignId));
  const updateCampaign = useStore((s) => s.updateCampaign);
  const rule = campaign?.tokens;
  const num = (v: string, fallback: number) => Math.max(0, Math.min(9, Number(v) || fallback));
  return (
    <View style={{ marginTop: 18, gap: 8 }}>
      <T v="caption">Player tokens</T>
      <View style={styles.systems}>
        <Chip label="Off" active={!rule} onPress={() => updateCampaign(campaignId, { tokens: null })} />
        <Chip
          label="Sweep Tokens (start 1, max 2)"
          active={rule?.name === 'Sweep Tokens'}
          onPress={() => updateCampaign(campaignId, { tokens: { name: 'Sweep Tokens', start: 1, max: 2 } })}
        />
        <Chip
          label="Inspiration (max 1)"
          active={rule?.name === 'Inspiration'}
          onPress={() => updateCampaign(campaignId, { tokens: { name: 'Inspiration', start: 0, max: 1 } })}
        />
      </View>
      {rule ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 2 }}>
            <Field label="Name" value={rule.name} onChangeText={(name) => updateCampaign(campaignId, { tokens: { ...rule, name } })} />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Start"
              value={String(rule.start)}
              keyboardType="number-pad"
              onChangeText={(v) => updateCampaign(campaignId, { tokens: { ...rule, start: num(v, 0) } })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Maximum"
              value={String(rule.max)}
              keyboardType="number-pad"
              onChangeText={(v) => updateCampaign(campaignId, { tokens: { ...rule, max: num(v, 1) } })}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function RealmRow({ realm, active, onPress }: { realm: Campaign; active: boolean; onPress: () => void }) {
  const role = realm.role ?? 'dm';
  const tint = roleTint(role);
  const origin = role === 'player' && realm.runBy
    ? `Run by ${realm.runBy}. ${systemInfo(realm.system).label}`
    : systemInfo(realm.system).label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityHint={active ? 'You are here' : `Travel to ${realm.name}`}
      onPress={onPress}
      style={({ pressed }) => [styles.realm, active && { borderColor: tint, backgroundColor: color.vellum }, pressed && { opacity: 0.8 }]}
    >
      <OrbMark role={role} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="heading">{realm.name}</T>
        <T v="caption" numberOfLines={1}>
          {origin}
        </T>
      </View>
      {active ? (
        <T v="caption" tint={tint}>
          Here now
        </T>
      ) : (
        <Icon name="chevron-right" tint={color.dim} />
      )}
    </Pressable>
  );
}

/** Realms you run, realms you visit, the characters who travel between them, and the way in. */
export default function RealmsScreen() {
  const router = useRouter();
  const campaigns = useStore((s) => s.campaigns);
  const activeId = useStore((s) => s.activeCampaignId);
  const travelTo = useStore((s) => s.travelTo);
  const createCampaign = useStore((s) => s.createCampaign);
  const updateCampaign = useStore((s) => s.updateCampaign);
  const deleteCampaign = useStore((s) => s.deleteCampaign);
  const importData = useStore((s) => s.importData);
  const roster = useRoster();
  const links = useStore(useShallow((s) => s.entities.filter((e) => e.characterId)));
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [system, setSystem] = useState<GameSystem>('dnd5e');
  const [newRole, setNewRole] = useState<RealmRole>('dm');
  const [runBy, setRunBy] = useState('');
  const active = campaigns.find((c) => c.id === activeId);
  const run = campaigns.filter((c) => (c.role ?? 'dm') === 'dm');
  const visit = campaigns.filter((c) => c.role === 'player');
  const realmName = (id: string) => campaigns.find((c) => c.id === id)?.name;

  const go = (id: string) => {
    if (id !== activeId) travelTo(id);
    router.back();
  };

  return (
    <Screen>
      <T muted>Realms you run, realms you visit, and the characters who travel between them.</T>
      <SyncRow />

      <SectionHeader title="Realms you run" />
      {run.length === 0 ? <T muted italic>None yet. Start one at the bottom of this page.</T> : null}
      {run.map((c) => (
        <RealmRow key={c.id} realm={c} active={c.id === activeId} onPress={() => go(c.id)} />
      ))}

      <SectionHeader title="Realms you visit" />
      {visit.length === 0 ? (
        <T muted italic>Playing in someone else’s game? Start a realm you visit at the bottom of this page and keep your journal there.</T>
      ) : null}
      {visit.map((c) => (
        <RealmRow key={c.id} realm={c} active={c.id === activeId} onPress={() => go(c.id)} />
      ))}

      <SectionHeader
        title="Your characters"
        action={
          <Button
            label="New"
            icon="plus"
            compact
            onPress={() => router.push({ pathname: '/edit/[id]', params: { id: 'new', type: 'pc', roster: '1' } })}
          />
        }
      />
      <T v="small" muted style={{ marginBottom: 6 }}>
        Characters of your own, outside any one realm. Take one into a realm you visit for a one-shot, or bring them
        into your own realms as NPCs. Whatever happens to them carries back here.
      </T>
      {roster.length === 0 ? <T muted italic>No characters yet.</T> : null}
      {roster.map((c, i) => {
        const places = links.filter((l) => l.characterId === c.id).map((l) => realmName(l.campaignId)).filter(Boolean);
        return (
          <Row
            key={c.id}
            title={c.title || 'Unnamed'}
            subtitle={places.length ? `In ${places.join(', ')}` : c.summary || 'Not in any realm yet'}
            left={<Portrait entity={c} size={42} />}
            onPress={() => router.push(`/entity/${c.id}`)}
            last={i === roster.length - 1}
          />
        );
      })}

      {active ? (
        <>
          <SectionHeader title="This realm" />
          <Field label="Name" value={active.name} onChangeText={(v) => updateCampaign(active.id, { name: v })} />
          {active.role === 'player' ? (
            <Field
              label="Run by"
              value={active.runBy ?? ''}
              onChangeText={(v) => updateCampaign(active.id, { runBy: v })}
              placeholder="Who’s the DM?"
            />
          ) : null}
          <Field
            label="Tagline"
            value={active.tagline}
            onChangeText={(v) => updateCampaign(active.id, { tagline: v })}
            placeholder="One line to set the mood"
          />
          <T v="caption" style={{ marginBottom: 6 }}>
            Game system
          </T>
          <View style={styles.systems}>
            {SYSTEMS.map((sys) => (
              <Chip
                key={sys.id}
                label={sys.label}
                active={active.system === sys.id}
                onPress={() => updateCampaign(active.id, { system: sys.id })}
              />
            ))}
          </View>
          <TokenSettings campaignId={active.id} />
          <Button
            label={`Delete ${active.name}`}
            icon="delete-outline"
            variant="danger"
            compact
            style={{ alignSelf: 'flex-start', marginTop: 20 }}
            onPress={() =>
              confirm(
                `Delete ${active.name}?`,
                active.role === 'player'
                  ? 'Your journal and notes for it are removed from this device. Your characters stay in your roster.'
                  : 'Every article, session and secret in it is removed from this device. Your roster characters stay.',
                'Delete',
                () => deleteCampaign(active.id),
              )
            }
          />
        </>
      ) : null}

      <BackupSection />

      <SectionHeader title="Start a new realm" />
      <View style={[styles.systems, { marginBottom: 12 }]} accessibilityRole="radiogroup">
        <Chip label="I run it" icon="lamp" active={newRole === 'dm'} onPress={() => setNewRole('dm')} />
        <Chip label="I play in it" icon="orbit" active={newRole === 'player'} onPress={() => setNewRole('player')} />
      </View>
      <T v="small" muted style={{ marginBottom: 10 }}>
        {newRole === 'dm'
          ? 'Your world: prep, secrets, NPCs and the table screen.'
          : 'Someone else’s game. You keep a private journal of it and bring your own characters along.'}
      </T>
      <Field label="Name" value={name} onChangeText={setName} placeholder={newRole === 'dm' ? 'e.g. The Sunken Crown' : 'e.g. Sam’s Thursday one-shot'} />
      {newRole === 'player' ? <Field label="Run by" value={runBy} onChangeText={setRunBy} placeholder="Who’s the DM?" /> : null}
      <Field label="Tagline" value={tagline} onChangeText={setTagline} placeholder="Optional" />
      <T v="caption" style={{ marginBottom: 6 }}>
        Game system
      </T>
      <View style={styles.systems}>
        {SYSTEMS.map((sys) => (
          <Chip key={sys.id} label={sys.label} active={system === sys.id} onPress={() => setSystem(sys.id)} />
        ))}
      </View>
      <Button
        label={newRole === 'dm' ? 'Create realm' : 'Start visiting'}
        icon="plus"
        variant="primary"
        disabled={!name.trim()}
        style={{ alignSelf: 'flex-start', marginTop: 14 }}
        onPress={() => {
          const id = createCampaign(name.trim(), system, tagline.trim(), newRole, runBy.trim());
          setName('');
          setTagline('');
          setRunBy('');
          travelTo(id);
          router.back();
        }}
      />

      {!campaigns.some((c) => c.name === 'The Lantern Road') ? (
        <Button
          label="Add the sample realm"
          compact
          style={{ alignSelf: 'flex-start', marginTop: 24 }}
          onPress={() => importData(sampleCampaign())}
        />
      ) : null}
    </Screen>
  );
}

/** Whether this device keeps its realms in step with your others. */
function SyncRow() {
  const router = useRouter();
  const { connected, status, lastSync, lastError } = useSync(
    useShallow((s) => ({ connected: s.connected, status: s.status, lastSync: s.lastSync, lastError: s.lastError })),
  );
  const subtitle = !connected
    ? 'Keep the same realms on your phone, tablet and laptop'
    : status === 'syncing'
      ? 'Syncing…'
      : status === 'error'
        ? lastError
        : syncedAgo(lastSync);
  return (
    <View style={{ marginTop: 8 }}>
      <Row
        icon={!connected ? 'cloud-outline' : status === 'error' ? 'cloud-alert' : 'cloud-check-outline'}
        iconTint={status === 'error' ? color.waxText : color.verdigris}
        title={connected ? 'Synced between devices' : 'Sync between devices'}
        subtitle={subtitle}
        onPress={() => router.push('/sync')}
        last
      />
    </View>
  );
}

const styles = StyleSheet.create({
  realm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: color.rule,
    marginBottom: 8,
  },
  systems: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
