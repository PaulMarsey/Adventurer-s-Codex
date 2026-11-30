import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { InlineText } from '@/components/RichText';
import { Button, Chip, Field, Icon, IconButton, Input, SectionHeader, Screen, T } from '@/components/ui';
import { color, font, radius } from '@/components/theme';
import { confirm } from '@/lib/confirm';
import { useIdeas, useTables } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { dieFor, entryFor, parseTable, rollOn, tableToText } from '@/lib/tables';
import type { CaseIdea, RandomTable } from '@/lib/types';

function IdeaCard({ idea }: { idea: CaseIdea }) {
  const router = useRouter();
  const update = useStore((s) => s.updateIdea);
  const remove = useStore((s) => s.deleteIdea);
  const prep = useStore((s) => s.prepIdea);
  const [editing, setEditing] = useState(!idea.title);
  const [draft, setDraft] = useState(idea);
  const used = idea.status === 'used';

  if (editing) {
    return (
      <View style={styles.card}>
        <Field label="Case" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder="e.g. The Chalk Door" autoFocus={!idea.title} />
        <Field label="Hook" value={draft.hook} onChangeText={(hook) => setDraft({ ...draft, hook })} placeholder="What the players see" multiline style={{ minHeight: 60 }} />
        <Field label="Hidden truth (DM only)" value={draft.truth} onChangeText={(truth) => setDraft({ ...draft, truth })} placeholder="What is really going on" multiline style={{ minHeight: 60 }} />
        <Field label="Campaign thread" value={draft.thread} onChangeText={(thread) => setDraft({ ...draft, thread })} placeholder="How it feeds the bigger story" />
        <View style={styles.row}>
          <Button
            label="Delete"
            compact
            variant="danger"
            onPress={() => confirm(`Delete ${idea.title || 'this case'}?`, 'It will be removed from the casebook.', 'Delete', () => remove(idea.id))}
          />
          <View style={{ flex: 1 }} />
          {idea.title ? <Button label="Cancel" compact onPress={() => setEditing(false)} /> : null}
          <Button
            label="Save"
            compact
            variant="primary"
            disabled={!draft.title.trim()}
            onPress={() => {
              update(idea.id, { ...draft, title: draft.title.trim() });
              setEditing(false);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.card, used && { opacity: 0.6 }]}>
      <View style={styles.row}>
        <T v="heading" style={{ flex: 1 }}>
          {idea.title}
        </T>
        <IconButton icon="pencil-outline" label={`Edit ${idea.title}`} size={18} onPress={() => { setDraft(idea); setEditing(true); }} />
      </View>
      {idea.hook ? <InlineText text={idea.hook} /> : null}
      {idea.truth ? (
        <View style={styles.truth}>
          <Icon name="seal" size={14} tint={color.waxText} />
          <InlineText text={idea.truth} style={{ flex: 1, color: color.waxText }} />
        </View>
      ) : null}
      {idea.thread ? <T v="caption">Thread: {idea.thread}</T> : null}
      <View style={[styles.row, { marginTop: 6 }]}>
        {used && idea.sessionId ? (
          <Button label="Open its prep" icon="feather" compact variant="outline" onPress={() => router.push(`/session/${idea.sessionId}`)} />
        ) : (
          <Button label="Prep this case" icon="feather" compact variant="outline" onPress={() => router.push(`/session/${prep(idea.id)}`)} />
        )}
        <Chip label={used ? 'Used' : 'Open'} active={!used} onPress={() => update(idea.id, { status: used ? 'open' : 'used' })} />
      </View>
    </View>
  );
}

function TableCard({ table }: { table: RandomTable }) {
  const createIdea = useStore((s) => s.createIdea);
  const update = useStore((s) => s.updateTable);
  const remove = useStore((s) => s.deleteTable);
  const [result, setResult] = useState<{ roll: number; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(table.entries.length === 0);
  const [title, setTitle] = useState(table.title);
  const [text, setText] = useState(tableToText(table.entries, table.die));

  const roll = () => {
    const r = rollOn(table.entries, table.die);
    setResult({ roll: r.roll, text: r.entry?.text ?? 'Nothing on the table for that number.' });
  };

  if (editing) {
    const parsed = parseTable(text);
    return (
      <View style={styles.card}>
        <Field label="Table name" value={title} onChangeText={setTitle} placeholder="e.g. Next case" />
        <T v="caption" style={{ marginBottom: 6 }}>
          One entry per line, starting with its number or range: “01 The Sourdough…” or “02–05 The Clockwork Pigeon”.
        </T>
        <Input value={text} onChangeText={setText} multiline style={{ minHeight: 180 }} accessibilityLabel="Table entries" />
        <T v="caption" style={{ marginTop: 6 }}>
          {parsed.length} entries, rolled with a d{dieFor(parsed)}.
        </T>
        <View style={[styles.row, { marginTop: 8 }]}>
          <Button label="Delete" compact variant="danger" onPress={() => confirm(`Delete ${table.title || 'this table'}?`, '', 'Delete', () => remove(table.id))} />
          <View style={{ flex: 1 }} />
          {table.entries.length ? <Button label="Cancel" compact onPress={() => setEditing(false)} /> : null}
          <Button
            label="Save"
            compact
            variant="primary"
            disabled={!title.trim() || parsed.length === 0}
            onPress={() => {
              update(table.id, { title: title.trim(), entries: parsed, die: dieFor(parsed) });
              setEditing(false);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <T v="heading">{table.title}</T>
          <T v="caption">
            d{table.die}, {table.entries.length} entries
          </T>
        </View>
        <IconButton icon="pencil-outline" label={`Edit ${table.title}`} size={18} onPress={() => setEditing(true)} />
        <Button label={`Roll d${table.die}`} icon="dice-multiple" variant="primary" compact onPress={roll} />
      </View>
      {result ? (
        <View style={styles.result} accessibilityLiveRegion="polite">
          <T style={styles.rollNumber}>{result.roll}</T>
          <InlineText text={result.text} style={{ flex: 1 }} />
        </View>
      ) : null}
      {result ? (
        <Button
          label="Add to casebook"
          icon="plus"
          compact
          style={{ alignSelf: 'flex-start' }}
          onPress={() => {
            const [name, ...rest] = result.text.replace(/\*\*/g, '').split(/\s+[—–-]\s+/);
            createIdea({ title: name.trim(), hook: rest.join(' — ').trim() });
            setResult(null);
          }}
        />
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={styles.toggle}>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} tint={color.verdigris} />
        <T v="small" tint={color.verdigris}>
          {open ? 'Hide entries' : 'Show entries'}
        </T>
      </Pressable>
      {open
        ? table.entries.map((e, i) => (
            <View key={i} style={[styles.entry, result && entryFor([e], result.roll) && styles.entryHit]}>
              <T v="small" style={styles.entryNum}>
                {e.from === e.to ? e.from : `${e.from}–${e.to}`}
              </T>
              <InlineText text={e.text} style={{ flex: 1, fontSize: 15 }} />
            </View>
          ))
        : null}
    </View>
  );
}

function Casebook() {
  const ideas = useIdeas();
  const tables = useTables();
  const createIdea = useStore((s) => s.createIdea);
  const createTable = useStore((s) => s.createTable);
  const open = ideas.filter((i) => i.status === 'open');
  const used = ideas.filter((i) => i.status === 'used');

  return (
    <Screen>
      <T muted>Potential cases to pick from, and random tables to roll on when you need the next one.</T>

      <SectionHeader title={`Potential cases (${open.length})`} action={<Button label="Add" icon="plus" compact onPress={() => createIdea()} />} />
      {open.length === 0 ? <T muted italic>No open cases. Add one, or roll on a table.</T> : null}
      {open.map((i) => (
        <IdeaCard key={i.id} idea={i} />
      ))}

      <SectionHeader title="Random tables" action={<Button label="Add" icon="plus" compact onPress={() => createTable('', 100, [])} />} />
      {tables.length === 0 ? <T muted italic>No tables yet.</T> : null}
      {tables.map((t) => (
        <TableCard key={t.id} table={t} />
      ))}

      {used.length ? (
        <>
          <SectionHeader title={`Used (${used.length})`} />
          {used.map((i) => (
            <IdeaCard key={i.id} idea={i} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

export default function CasebookScreen() {
  return (
    <NeedsCampaign>
      <Casebook />
    </NeedsCampaign>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.vellum, borderRadius: radius.m, padding: 14, gap: 6, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  truth: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  result: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: radius.s, backgroundColor: color.ink },
  rollNumber: { fontFamily: font.displayBold, fontSize: 28, color: color.verdigris, minWidth: 44, textAlign: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, alignSelf: 'flex-start' },
  entry: { flexDirection: 'row', gap: 10, paddingVertical: 4, paddingHorizontal: 4, borderRadius: 4 },
  entryHit: { backgroundColor: color.verdigrisDeep },
  entryNum: { width: 46, color: color.ash, fontFamily: font.medium },
});
