import { useState } from 'react';
import { Platform, View } from 'react-native';
import { backupFileName, BackupError, makeBackup, mergeBackup, parseBackup, type Backup } from '@/lib/backup';
import { confirm } from '@/lib/confirm';
import { pickBackupFile, saveBackupFile } from '@/lib/files';
import { portableIn, portableOut } from '@/lib/portable';
import { useStore } from '@/lib/store';
import { Button, SectionHeader, T } from './ui';
import { color } from './theme';

/**
 * Save every realm and character to one file, or restore from one. This is how they
 * move between the web app and the Android app, or to a new phone.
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
        entities: await portableOut(s.entities),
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
      const entities = await portableIn(backup.entities);
      const characters = await portableIn(backup.characters ?? []);
      restoreBackup({ ...backup, entities, characters });
      const n = backup.campaigns.length;
      const c = characters.length;
      const parts = [n ? `${n} ${n === 1 ? 'realm' : 'realms'}` : '', c ? `${c} ${c === 1 ? 'character' : 'characters'}` : ''].filter(Boolean);
      setMessage({ text: `Restored ${parts.join(' and ')}.` });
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
    const names = backup.campaigns.map((c) => c.name).join(', ') || 'your characters';
    const replacedNames = backup.campaigns.filter((c) => replaced.includes(c.id)).map((c) => c.name);
    confirm(
      `Restore ${names}?`,
      replacedNames.length
        ? `${replacedNames.join(', ')} will be replaced with the copy in this backup. Other realms stay as they are.`
        : 'They’ll be added alongside your other realms and characters.',
      'Restore',
      () => void apply(backup),
    );
  };

  return (
    <>
      <SectionHeader title="Backup" />
      <T v="small" muted style={{ marginBottom: 10 }}>
        Your realms and characters are saved on this device only. Save a backup file to keep them safe, or to
        move them between the web app and the Android app. A backup holds everything, secrets included, so keep
        it to yourself.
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
