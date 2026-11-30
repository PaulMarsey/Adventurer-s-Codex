import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BackupSection } from '@/components/BackupSection';
import { Button, Chip, Field, Icon, SectionHeader, Screen, T } from '@/components/ui';
import { color, radius } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { sampleCampaign } from '@/lib/seed';
import { useStore } from '@/lib/store';
import { SYSTEMS, systemInfo } from '@/lib/templates';
import type { GameSystem } from '@/lib/types';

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

export default function CampaignsScreen() {
  const router = useRouter();
  const campaigns = useStore((s) => s.campaigns);
  const activeId = useStore((s) => s.activeCampaignId);
  const setActive = useStore((s) => s.setActiveCampaign);
  const createCampaign = useStore((s) => s.createCampaign);
  const updateCampaign = useStore((s) => s.updateCampaign);
  const deleteCampaign = useStore((s) => s.deleteCampaign);
  const importData = useStore((s) => s.importData);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [system, setSystem] = useState<GameSystem>('dnd5e');
  const active = campaigns.find((c) => c.id === activeId);

  return (
    <Screen>
      {campaigns.length ? (
        <>
          <SectionHeader title="Your campaigns" style={{ marginTop: 4 }} />
          {campaigns.map((c) => {
            const on = c.id === activeId;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  setActive(c.id);
                  router.back();
                }}
                style={({ pressed }) => [styles.campaign, on && styles.campaignOn, pressed && { opacity: 0.8 }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="heading">{c.name}</T>
                  <T v="caption">{systemInfo(c.system).label}</T>
                </View>
                {on ? <Icon name="check" tint={color.verdigris} /> : null}
              </Pressable>
            );
          })}
        </>
      ) : null}

      {active ? (
        <>
          <SectionHeader title="This campaign" />
          <Field
            label="Name"
            value={active.name}
            onChangeText={(v) => updateCampaign(active.id, { name: v })}
          />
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
            {SYSTEMS.map((s) => (
              <Chip
                key={s.id}
                label={s.label}
                active={active.system === s.id}
                onPress={() => updateCampaign(active.id, { system: s.id })}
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
                'Every article, session and secret in it is removed from this device.',
                'Delete',
                () => deleteCampaign(active.id),
              )
            }
          />
        </>
      ) : null}

      {campaigns.length ? <BackupSection /> : null}

      <SectionHeader title="Start a new campaign" />
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. The Sunken Crown" />
      <Field label="Tagline" value={tagline} onChangeText={setTagline} placeholder="Optional" />
      <T v="caption" style={{ marginBottom: 6 }}>
        Game system
      </T>
      <View style={styles.systems}>
        {SYSTEMS.map((s) => (
          <Chip key={s.id} label={s.label} active={system === s.id} onPress={() => setSystem(s.id)} />
        ))}
      </View>
      <Button
        label="Create campaign"
        icon="plus"
        variant="primary"
        disabled={!name.trim()}
        style={{ alignSelf: 'flex-start', marginTop: 14 }}
        onPress={() => {
          createCampaign(name.trim(), system, tagline.trim());
          setName('');
          setTagline('');
          router.back();
        }}
      />

      {!campaigns.some((c) => c.name === 'The Lantern Road') ? (
        <Button
          label="Add the sample campaign"
          compact
          style={{ alignSelf: 'flex-start', marginTop: 24 }}
          onPress={() => importData(sampleCampaign())}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  campaign: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: color.rule,
    marginBottom: 8,
  },
  campaignOn: { borderColor: color.verdigris, backgroundColor: color.vellum },
  systems: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
