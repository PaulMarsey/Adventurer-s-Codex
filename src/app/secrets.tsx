import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { InlineText } from '@/components/RichText';
import { Button, Empty, Icon, IconButton, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, radius } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { useIsDm, useSecrets, useSessions } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { Secret } from '@/lib/types';

function SecretRow({ secret, sessionLabel }: { secret: Secret; sessionLabel?: string }) {
  const isDm = useIsDm();
  const toggle = useStore((s) => s.toggleSecretRevealed);
  const update = useStore((s) => s.updateSecret);
  const remove = useStore((s) => s.deleteSecret);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(secret.text);

  if (editing) {
    return (
      <View style={{ gap: 8, marginBottom: 10 }}>
        <Input value={text} onChangeText={setText} multiline autoFocus style={{ minHeight: 70 }} accessibilityLabel="Secret text" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            label="Delete"
            compact
            variant="danger"
            onPress={() => confirm('Delete this secret?', 'It will be removed from every session.', 'Delete', () => remove(secret.id))}
          />
          <View style={{ flex: 1 }} />
          <Button label="Cancel" compact onPress={() => setEditing(false)} />
          <Button
            label="Save"
            compact
            variant="primary"
            onPress={() => {
              if (text.trim()) update(secret.id, { text: text.trim() });
              setEditing(false);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.row, secret.revealed ? styles.revealed : styles.sealed]}>
      {isDm ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: secret.revealed }}
          accessibilityLabel={secret.revealed ? 'Revealed. Tap to seal again.' : 'Sealed. Tap when the players find it.'}
          hitSlop={8}
          onPress={() => toggle(secret.id)}
          style={styles.seal}
        >
          <Icon name={secret.revealed ? 'eye' : 'seal'} tint={secret.revealed ? color.verdigris : color.waxText} />
        </Pressable>
      ) : (
        <View style={styles.seal}>
          <Icon name="eye" tint={color.verdigris} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2, paddingVertical: 4 }}>
        <InlineText text={secret.text} />
        {sessionLabel ? <T v="caption">{sessionLabel}</T> : null}
      </View>
      {isDm ? (
        <IconButton
          icon="pencil-outline"
          size={18}
          tint={color.dim}
          label="Edit secret"
          onPress={() => {
            setText(secret.text);
            setEditing(true);
          }}
        />
      ) : null}
    </View>
  );
}

export default function SecretsScreen() {
  const router = useRouter();
  const isDm = useIsDm();
  const secrets = useSecrets();
  const sessions = useSessions();
  const createSecret = useStore((s) => s.createSecret);
  const [text, setText] = useState('');

  const label = (s: Secret) => {
    if (!s.revealedInSessionId) return undefined;
    const session = sessions.find((x) => x.id === s.revealedInSessionId);
    return session ? `Found in session ${session.number}` : undefined;
  };
  const hidden = secrets.filter((s) => !s.revealed);
  const found = secrets.filter((s) => s.revealed);

  const add = () => {
    if (!text.trim()) return;
    createSecret(text.trim());
    setText('');
  };

  if (!isDm) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Clues discovered' }} />
        {found.length === 0 ? (
          <Empty text="No clues found yet." action={<Button label="Back" onPress={() => router.back()} />} />
        ) : (
          found.map((s) => <SecretRow key={s.id} secret={s} sessionLabel={label(s)} />)
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <T muted>
        Secrets aren’t tied to a scene. When players find one, however they find it, tap its seal. Unrevealed
        secrets carry into your next session’s prep.
      </T>
      <View style={{ marginTop: 14, gap: 8 }}>
        <Input
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          returnKeyType="done"
          placeholder="Write a secret or clue"
          accessibilityLabel="New secret or clue"
        />
        <Button label="Add to pool" icon="plus" compact style={{ alignSelf: 'flex-start' }} onPress={add} disabled={!text.trim()} />
      </View>

      <SectionHeader title={`Sealed (${hidden.length})`} />
      {hidden.length === 0 ? <T muted italic>Every secret has been found.</T> : null}
      {hidden.map((s) => (
        <SecretRow key={s.id} secret={s} />
      ))}

      <SectionHeader title={`Revealed (${found.length})`} />
      {found.length === 0 ? <T muted italic>Nothing revealed yet.</T> : null}
      {found.map((s) => (
        <SecretRow key={s.id} secret={s} sessionLabel={label(s)} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 52,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderRadius: radius.s,
  },
  sealed: { borderLeftColor: color.wax, backgroundColor: color.waxDeep },
  revealed: { borderLeftColor: color.verdigris, backgroundColor: color.verdigrisDeep },
  seal: { width: 44, alignItems: 'center' },
});
