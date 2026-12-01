import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { Button, Field, Icon, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, radius } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { useStore } from '@/lib/store';
import { checkRepo, connectSync, disconnectSync, repoHasRealms, requestSync, SyncError, syncedAgo, useSync } from '@/lib/sync';

const NEW_REPO_URL = 'https://github.com/new';
const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

/** Keep the same realms on every device, through a private GitHub repo. */
export default function SyncScreen() {
  const sync = useSync();
  const realmCount = useStore((s) => s.campaigns.length);
  const [repo, setRepo] = useState(sync.repo);
  const [token, setToken] = useState('');
  const [device, setDevice] = useState(sync.device);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Set when the repo already has realms and this device has some too.
  const [choice, setChoice] = useState<{ token: string; repo: string; branch: string } | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const connect = async () => {
    setBusy(true);
    setError('');
    try {
      const branch = await checkRepo(token, repo);
      const name = repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
      if (realmCount > 0 && (await repoHasRealms(token.trim(), name, branch))) {
        setChoice({ token, repo: name, branch });
      } else {
        connectSync(token, name, branch, device);
        setToken('');
        await requestSync();
      }
    } catch (e) {
      setError(e instanceof SyncError ? e.message : 'That didn’t work. Check the repo name and token, then try again.');
    } finally {
      setBusy(false);
    }
  };

  const finish = async (replaceLocal: boolean) => {
    if (!choice) return;
    connectSync(choice.token, choice.repo, choice.branch, device, replaceLocal);
    setChoice(null);
    setToken('');
    setBusy(true);
    await requestSync();
    setBusy(false);
  };

  if (sync.connected) {
    const syncing = sync.status === 'syncing';
    return (
      <Screen>
        <View style={[styles.status, sync.status === 'error' && styles.statusError]} accessibilityLiveRegion="polite">
          {syncing ? (
            <ActivityIndicator color={color.verdigris} />
          ) : (
            <Icon
              name={sync.status === 'error' ? 'cloud-alert' : 'cloud-check-outline'}
              tint={sync.status === 'error' ? color.waxText : color.verdigris}
            />
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <T v="heading">{syncing ? 'Syncing…' : syncedAgo(sync.lastSync)}</T>
            {sync.status === 'error' ? <T v="small" tint={color.waxText}>{sync.lastError}</T> : null}
            <T v="caption">
              With {sync.repo} as {sync.device}
            </T>
          </View>
        </View>
        <Button
          label="Sync now"
          icon="sync"
          variant="primary"
          disabled={syncing}
          style={{ alignSelf: 'flex-start', marginTop: 12 }}
          onPress={() => void requestSync()}
        />

        <T muted style={{ marginTop: 16 }}>
          This device syncs when you open the Codex, a little after you stop editing, when you switch away, and every few
          minutes while it’s open. If two devices change the same thing, the newer change wins.
        </T>

        <SectionHeader title="This device" />
        <Field
          label="Device name"
          value={sync.device}
          onChangeText={(v) => useSync.setState({ device: v })}
          placeholder="e.g. Laptop"
        />
        <Button
          label="Stop syncing on this device"
          icon="cloud-off-outline"
          variant="danger"
          compact
          style={{ alignSelf: 'flex-start', marginTop: 16 }}
          onPress={() =>
            confirm(
              'Stop syncing on this device?',
              'Its realms stay here, and nothing is removed from your other devices. The token is forgotten.',
              'Stop syncing',
              disconnectSync,
            )
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <T muted>
        Keep the same realms on your phone, tablet and laptop. They’re saved to a private GitHub repo that only you can see,
        and each device syncs with it.
      </T>

      {choice ? (
        <View style={styles.choice}>
          <T v="heading">That repo already has synced realms</T>
          <T>
            This device has {realmCount} realm{realmCount === 1 ? '' : 's'} of its own. Combine them with the synced realms, or
            replace them with the synced realms?
          </T>
          <Button label="Combine both" icon="call-merge" variant="primary" onPress={() => void finish(false)} />
          <Button
            label="Use the synced realms only"
            icon="cloud-download-outline"
            onPress={() =>
              confirm(
                'Replace this device’s realms?',
                'Realms that are only on this device will be removed from it. Save a backup first if you want to keep them.',
                'Replace',
                () => void finish(true),
              )
            }
          />
          <Button label="Cancel" compact onPress={() => setChoice(null)} />
        </View>
      ) : (
        <>
          <SectionHeader title="Set up" />
          <View style={styles.steps}>
            <T v="small">1. On GitHub, make a new private repository, for example codex-data.</T>
            <Button
              label="Make a private repo"
              icon="open-in-new"
              compact
              style={styles.link}
              onPress={() => void Linking.openURL(NEW_REPO_URL)}
            />
            <T v="small">
              2. Make a fine-grained token. Under Repository access choose “Only select repositories” and pick that repo. Under
              Permissions, set Contents to “Read and write”. Choose a long expiry so you don’t have to redo this often.
            </T>
            <Button
              label="Make a token"
              icon="open-in-new"
              compact
              style={styles.link}
              onPress={() => void Linking.openURL(NEW_TOKEN_URL)}
            />
            <T v="small">3. Paste both below. Do the same on each of your devices.</T>
          </View>

          <Field
            label="Repository"
            value={repo}
            onChangeText={setRepo}
            placeholder="your-name/codex-data"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <T v="caption" style={{ marginBottom: 6, marginTop: 4 }}>
            Token
          </T>
          <Input
            value={token}
            onChangeText={setToken}
            placeholder="github_pat_…"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            accessibilityLabel="GitHub token"
          />
          <Field label="Device name" value={device} onChangeText={setDevice} placeholder="e.g. Laptop" />
          <Button
            label={busy ? 'Connecting…' : 'Connect'}
            icon="cloud-sync-outline"
            variant="primary"
            disabled={busy || !repo.trim() || !token.trim()}
            style={{ alignSelf: 'flex-start', marginTop: 14 }}
            onPress={() => void connect()}
          />
          {error ? (
            <T v="small" tint={color.waxText} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">
              {error}
            </T>
          ) : null}
          <T v="caption" style={{ marginTop: 16 }}>
            The token is kept on this device only and never goes into backup files. Your AI helper key isn’t synced either.
          </T>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.m,
    backgroundColor: color.vellum,
  },
  statusError: { borderLeftWidth: 3, borderLeftColor: color.wax },
  steps: { gap: 8, marginBottom: 12 },
  link: { alignSelf: 'flex-start' },
  choice: { gap: 10, padding: 14, borderRadius: radius.m, backgroundColor: color.vellum, marginTop: 16 },
});
