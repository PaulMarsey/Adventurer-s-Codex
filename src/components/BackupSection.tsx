import { useState } from 'react';
import { Platform, View } from 'react-native';
import { backupFileName, BackupError, makeBackup, mergeBackup, parseBackup, type Backup } from '@/lib/backup';
import { confirm } from '@/lib/confirm';
import { pickBackupFile, portraitFromPortable, portraitToPortable, saveBackupFile } from '@/lib/files';
import { useStore } from '@/lib/store';
import type { Entity } from '@/lib/types';
import { Button, SectionHeader, T } from './ui';
import { color } from './theme';

async function mapPortraits(entities: Entity[], convert: (uri: string) => Promise<string>): Promise<Entity[]> {
  return Promise.all(
    entities.map(async (e) => {
      if (!e.portrait) return e;
      const portrait = await convert(e.portrait);
      return { ...e, portrait: portrait || undefined };
    }),
  );
}

/**
 * Save every campaign to one file, or restore from one. This is how a campaign
 * moves between the web app and the Android app, or to a new phone.
 */
export function BackupSection() {
  const restoreBackup = useStore((s) => s.restoreBackup);
  const [busy, setBusy] = useState<'save' | 'restore' | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const save = async () => {
    setBusy('save');
    setMessage(null);
    try {
      const s = useStore.getState();
      const backup = makeBackup({
        campaigns: s.campaigns,
        entities: await mapPortraits(s.entities, portraitToPortable),
        sessions: s.sessions,
        secrets: s.secrets,
      });
      await saveBackupFile(backupFileName(), JSON.stringify(backup));
      setMessage({
        text:
          Platform.OS === 'web'
            ? `Saved ${backupFileName()} to your downloads.`
            : 'Backup created. Keep it somewhere safe, like Drive or email.',
      });
    } catch {
      setMessage({ text: 'The backup couldn’t be saved. Try again.', error: true });
    } finally {
      setBusy(null);
    }
  };

  const apply = async (backup: Backup) => {
    setBusy('restore');
    try {
      const entities = await mapPortraits(backup.entities, portraitFromPortable);
      restoreBackup({ ...backup, entities });
      const n = backup.campaigns.length;
      setMessage({ text: `Restored ${n} ${n === 1 ? 'campaign' : 'campaigns'}.` });
    } catch {
      setMessage({ text: 'The backup couldn’t be restored. Nothing was changed.', error: true });
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    setMessage(null);
    let text: string | null;
    try {
      text = await pickBackupFile();
    } catch {
      setMessage({ text: 'That file couldn’t be opened.', error: true });
      return;
    }
    if (text === null) return;

    let backup: Backup;
    try {
      backup = parseBackup(text);
    } catch (e) {
      setMessage({ text: e instanceof BackupError ? e.message : 'That file couldn’t be read.', error: true });
      return;
    }

    const s = useStore.getState();
    const { replaced } = mergeBackup(s, backup);
    const names = backup.campaigns.map((c) => c.name).join(', ');
    const replacedNames = backup.campaigns.filter((c) => replaced.includes(c.id)).map((c) => c.name);
    confirm(
      `Restore ${names}?`,
      replacedNames.length
        ? `${replacedNames.join(', ')} will be replaced with the copy in this backup. Other campaigns stay as they are.`
        : 'They’ll be added alongside your other campaigns.',
      'Restore',
      () => void apply(backup),
    );
  };

  return (
    <>
      <SectionHeader title="Backup" />
      <T v="small" muted style={{ marginBottom: 10 }}>
        Your campaigns are saved on this device only. Save a backup file to keep them safe, or to move them
        between the web app and the Android app.
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label={busy === 'save' ? 'Saving…' : 'Save a backup'}
          icon="download"
          variant="outline"
          compact
          disabled={busy !== null}
          onPress={save}
        />
        <Button
          label={busy === 'restore' ? 'Restoring…' : 'Restore from a backup'}
          icon="upload"
          variant="outline"
          compact
          disabled={busy !== null}
          onPress={restore}
        />
      </View>
      {message ? (
        <T v="small" tint={message.error ? color.waxText : color.verdigris} style={{ marginTop: 8 }} accessibilityLiveRegion="polite">
          {message.text}
        </T>
      ) : null}
    </>
  );
}
