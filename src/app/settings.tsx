import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, radius } from '@/components/theme';
import { AI_MODELS, AiError, testConnection, useAiSettings } from '@/lib/ai';

const CONSOLE_URL = 'https://platform.claude.com/settings/keys';

export default function AiSettingsScreen() {
  const apiKey = useAiSettings((s) => s.apiKey);
  const model = useAiSettings((s) => s.model);
  const setApiKey = useAiSettings((s) => s.setApiKey);
  const setModel = useAiSettings((s) => s.setModel);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<{ text: string; ok?: boolean } | null>(null);
  const [testing, setTesting] = useState(false);

  const masked = apiKey ? `${apiKey.slice(0, 10)}…${apiKey.slice(-4)}` : '';

  const save = async (key: string) => {
    setTesting(true);
    setStatus(null);
    try {
      await testConnection(key, model);
      setApiKey(key);
      setDraft('');
      setStatus({ text: 'Connected. The area helper is ready.', ok: true });
    } catch (e) {
      setStatus({ text: e instanceof AiError ? e.message : 'That didn’t work. Try again.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Screen>
      <T muted>
        The area helper uses Claude, Anthropic’s AI, through your own API key. Your key is saved on this device only and
        never goes into backup files. Anthropic charges your account for each description, usually about a penny.
      </T>

      <SectionHeader title="API key" />
      {apiKey ? (
        <View style={styles.current}>
          <Icon name="check-circle-outline" tint={color.verdigris} />
          <T style={{ flex: 1 }}>Key saved: {masked}</T>
          <Button
            label="Remove"
            compact
            variant="danger"
            onPress={() => {
              setApiKey('');
              setStatus({ text: 'Key removed from this device.' });
            }}
          />
        </View>
      ) : (
        <View style={styles.steps}>
          <T v="small">1. Sign in at the Claude Console and add some credit (a few pounds lasts a long time).</T>
          <T v="small">2. Create an API key and copy it.</T>
          <T v="small">3. Paste it below.</T>
          <Button
            label="Open the Claude Console"
            icon="open-in-new"
            compact
            style={{ alignSelf: 'flex-start' }}
            onPress={() => void Linking.openURL(CONSOLE_URL)}
          />
        </View>
      )}
      <Input
        value={draft}
        onChangeText={setDraft}
        placeholder={apiKey ? 'Paste a new key to replace it' : 'sk-ant-…'}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        accessibilityLabel="Claude API key"
        style={{ marginTop: 10 }}
      />
      <Button
        label={testing ? 'Checking…' : apiKey && !draft ? 'Test connection' : 'Save and test'}
        variant="primary"
        icon="key-variant"
        disabled={testing || (!draft.trim() && !apiKey)}
        style={{ alignSelf: 'flex-start', marginTop: 10 }}
        onPress={() => void save(draft.trim() || apiKey)}
      />
      {status ? (
        <T v="small" tint={status.ok ? color.verdigris : color.waxText} style={{ marginTop: 8 }} accessibilityLiveRegion="polite">
          {status.text}
        </T>
      ) : null}

      <SectionHeader title="Model" />
      {AI_MODELS.map((m) => {
        const on = m.id === model;
        return (
          <Pressable
            key={m.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => setModel(m.id)}
            style={[styles.model, on && styles.modelOn]}
          >
            <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} tint={on ? color.verdigris : color.dim} />
            <View style={{ flex: 1, gap: 2 }}>
              <T>{m.label}</T>
              <T v="caption">{m.note}</T>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.m,
    backgroundColor: color.verdigrisDeep,
  },
  steps: { gap: 6 },
  model: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: color.rule,
    marginBottom: 8,
  },
  modelOn: { borderColor: color.verdigris, backgroundColor: color.vellum },
});
