import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Chip, Empty, Field, Icon, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { AiError, describePlace, useAiSettings } from '@/lib/ai';
import { descriptionToNotes, MOMENTS, type Description, type Length, type Moment } from '@/lib/describe';
import { useCampaign, useEntity, useSystem } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { field } from '@/lib/templates';

/**
 * AI area helper. Writes read-aloud text for a location (or a place typed in
 * on the spot) in the campaign's tone, plus three fantastic aspects.
 */
export default function DescribeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === 'new';
  const entity = useEntity(isNew ? undefined : id);
  const campaign = useCampaign();
  const system = useSystem();
  const apiKey = useAiSettings((s) => s.apiKey);
  const updateEntity = useStore((s) => s.updateEntity);
  const createEntity = useStore((s) => s.createEntity);
  const showTextOnTable = useStore((s) => s.showTextOnTable);

  const [placeName, setPlaceName] = useState('');
  const [moment, setMoment] = useState<Moment>('arrival');
  const [length, setLength] = useState<Length>('short');
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Description | null>(null);
  const [saved, setSaved] = useState('');
  const abort = useRef<AbortController | null>(null);

  const title = entity?.title ?? placeName.trim();
  const momentLabel = MOMENTS.find((m) => m.id === moment)?.label ?? '';

  const run = async () => {
    if (!title) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const d = await describePlace(
        {
          campaign: {
            name: campaign?.name ?? 'Untitled campaign',
            tagline: campaign?.tagline,
            system: system.label,
            pitch: campaign?.zero?.pitch,
            truths: campaign?.zero?.truths,
          },
          place: {
            title,
            summary: entity?.summary,
            details: entity?.fields,
            notes: entity?.body,
          },
          moment,
          length,
          extra,
        },
        controller.signal,
      );
      setResult(d);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        setError(e instanceof AiError ? e.message : 'Something went wrong. Try again.');
      }
    } finally {
      if (abort.current === controller) setBusy(false);
    }
  };

  const saveToPlace = () => {
    if (!result) return;
    const notes = descriptionToNotes(result, momentLabel);
    if (entity) {
      const fields = [...entity.fields];
      const i = fields.findIndex((f) => f.key.toLowerCase() === 'aspects');
      if (result.aspects.length && (i === -1 || !fields[i].value.trim())) {
        if (i === -1) fields.push({ key: 'Aspects', value: result.aspects.join(', ') });
        else fields[i] = { ...fields[i], value: result.aspects.join(', ') };
      }
      updateEntity(entity.id, { body: entity.body.trim() ? `${entity.body.trim()}\n\n${notes}` : notes, fields });
      setSaved(`Added to ${entity.title}.`);
    } else {
      const newId = createEntity('location', {
        title,
        summary: result.aspects.slice(0, 2).join('; '),
        body: notes,
        fields: [
          { key: 'Region', value: '' },
          { key: 'Aspects', value: result.aspects.join(', ') },
        ],
      });
      router.replace(`/entity/${newId}`);
    }
  };

  if (!isNew && !entity) {
    return (
      <Screen>
        <Empty text="This place no longer exists." />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Describe this place' }} />

      {!apiKey ? (
        <View style={styles.setup}>
          <Icon name="key-variant" tint={color.verdigris} />
          <View style={{ flex: 1, gap: 8 }}>
            <T>The area helper needs your Claude API key. It takes a couple of minutes to set up.</T>
            <Button label="Set up the AI helper" variant="primary" compact style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/settings')} />
          </View>
        </View>
      ) : null}

      {entity ? (
        <View style={{ gap: 2, marginBottom: 8 }}>
          <T v="title">{entity.title}</T>
          {entity.summary ? <T muted italic>{entity.summary}</T> : null}
          {field(entity.fields, 'Aspects') ? <T v="caption">Aspects: {field(entity.fields, 'Aspects')}</T> : null}
        </View>
      ) : (
        <Field
          label="Place"
          value={placeName}
          onChangeText={setPlaceName}
          placeholder="e.g. A flooded crypt beneath the chapel"
          autoFocus
        />
      )}

      <T v="caption" style={styles.label}>
        Moment
      </T>
      <View style={styles.chips}>
        {MOMENTS.map((m) => (
          <Chip key={m.id} label={m.label} active={moment === m.id} onPress={() => setMoment(m.id)} />
        ))}
      </View>

      <T v="caption" style={styles.label}>
        Length
      </T>
      <View style={styles.chips}>
        <Chip label="Short, to read aloud" active={length === 'short'} onPress={() => setLength('short')} />
        <Chip label="Detailed" active={length === 'long'} onPress={() => setLength('long')} />
      </View>

      <T v="caption" style={styles.label}>
        Anything else (optional)
      </T>
      <Input
        value={extra}
        onChangeText={setExtra}
        placeholder="e.g. It’s raining; Hestor is already here; the party is being chased"
        multiline
        style={{ minHeight: 70 }}
        accessibilityLabel="Extra details for the description"
      />

      <Button
        label={busy ? 'Writing…' : result ? 'Write another' : 'Describe it'}
        icon={result ? 'refresh' : 'auto-fix'}
        variant="primary"
        disabled={busy || !apiKey || !title}
        style={{ alignSelf: 'flex-start', marginTop: 14 }}
        onPress={() => void run()}
      />
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator color={color.verdigris} />
          <T v="small" muted>
            Writing a description of {title}…
          </T>
        </View>
      ) : null}
      {error ? (
        <T v="small" tint={color.waxText} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : null}

      {result && !busy ? (
        <>
          <SectionHeader title="Read aloud" />
          <View style={styles.readAloud} accessibilityLiveRegion="polite">
            {result.readAloud.split(/\n\s*\n/).map((p, i) => (
              <T key={i} style={[styles.readAloudText, i > 0 && { marginTop: 10 }]}>
                {p.trim()}
              </T>
            ))}
          </View>
          <View style={styles.actions}>
            <Button
              label="Show on table"
              icon="television"
              variant="outline"
              compact
              onPress={() => {
                showTextOnTable(title, result.readAloud);
                router.push('/table');
              }}
            />
            <Button
              label={entity ? 'Save to this place' : 'Save as a new location'}
              icon="content-save-outline"
              variant="outline"
              compact
              onPress={saveToPlace}
            />
            <Button label="Copy" icon="content-copy" compact onPress={() => void Clipboard.setStringAsync(result.readAloud)} />
          </View>
          {saved ? (
            <T v="small" tint={color.verdigris} style={{ marginTop: 6 }}>
              {saved}
            </T>
          ) : null}

          {result.aspects.length ? (
            <>
              <SectionHeader title="Fantastic aspects" />
              {result.aspects.map((a, i) => (
                <View key={i} style={styles.aspect}>
                  <Icon name="star-four-points-outline" size={16} tint={color.verdigris} />
                  <T style={{ flex: 1 }}>{a}</T>
                </View>
              ))}
            </>
          ) : null}

          {result.dmNote ? (
            <View style={styles.dmNote}>
              <View style={styles.dmNoteLabel}>
                <Icon name="seal" size={15} tint={color.waxText} />
                <T v="caption" tint={color.waxText}>
                  For you only
                </T>
              </View>
              <T>{result.dmNote}</T>
            </View>
          ) : null}

          <T v="caption" style={{ marginTop: 16 }}>
            Written by AI from your notes. Check it fits before reading it out; secrets are never included in the read-aloud
            text.
          </T>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  setup: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: radius.m,
    backgroundColor: color.vellum,
    marginBottom: 16,
  },
  label: { marginTop: 12, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  readAloud: {
    borderLeftWidth: 3,
    borderLeftColor: color.verdigris,
    backgroundColor: color.vellum,
    borderRadius: radius.s,
    padding: 16,
  },
  readAloudText: { fontFamily: font.displayItalic, fontSize: 19, lineHeight: 28 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  aspect: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  dmNote: {
    marginTop: 16,
    borderLeftWidth: 3,
    borderLeftColor: color.wax,
    backgroundColor: color.waxDeep,
    borderRadius: radius.s,
    padding: 12,
    gap: 4,
  },
  dmNoteLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
