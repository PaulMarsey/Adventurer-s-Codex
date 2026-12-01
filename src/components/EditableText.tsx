import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type TextInput } from 'react-native';
import { RichText } from './RichText';
import { Button, IconButton, Input, T } from './ui';
import { color, radius } from './theme';

const SAVE_AFTER_MS = 600;
// The editor grows with the text up to this height, then scrolls.
const MAX_EDITOR_HEIGHT = 480;

type Caret = { setSelection?: (start: number, end: number) => void; setSelectionRange?: (start: number, end: number) => void };

/**
 * Shows formatted text with working [[links]]; tap it, or the pencil, to edit.
 * Saves as you type, so leaving the page never loses anything. Undo puts back
 * what was there before you started.
 */
export function EditableText({
  value,
  onSave,
  placeholder,
  editable = true,
  minHeight = 90,
}: {
  value: string;
  onSave: (text: string) => void;
  placeholder: string;
  editable?: boolean;
  minHeight?: number;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const original = useRef(value);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const caretPlaced = useRef(false);
  const [height, setHeight] = useState(0);
  const latest = useRef({ draft, value, editing, onSave });
  latest.current = { draft, value, editing, onSave };

  // Save a moment after typing stops.
  useEffect(() => {
    if (!editing) return;
    const t = setTimeout(() => {
      const { draft: d, value: v, onSave: save } = latest.current;
      if (d.trim() !== v.trim()) save(d.trim());
    }, SAVE_AFTER_MS);
    return () => clearTimeout(t);
  }, [draft, editing]);

  // And straight away if the page closes mid-edit.
  useEffect(
    () => () => {
      const { draft: d, value: v, editing: e, onSave: save } = latest.current;
      if (e && d.trim() !== v.trim()) save(d.trim());
    },
    [],
  );

  const start = () => {
    original.current = value;
    caretPlaced.current = false;
    setDraft(value);
    setEditing(true);
  };

  // Open with the cursor after the last word, where you usually carry on writing.
  // The editor can take focus before its ref is attached, so try the focus event's
  // own element first.
  const caretToEnd = (e?: { target?: unknown }) => {
    if (caretPlaced.current) return;
    caretPlaced.current = true;
    const end = draft.length;
    const place = (node: unknown) => {
      const n = node as Caret | null | undefined;
      if (n?.setSelectionRange) n.setSelectionRange(end, end);
      else if (n?.setSelection) n.setSelection(end, end);
      else return false;
      return true;
    };
    if (!place(e?.target) && !place(input.current)) setTimeout(() => place(input.current), 0);
  };

  const done = () => {
    if (draft.trim() !== value.trim()) onSave(draft.trim());
    setEditing(false);
  };

  if (editing) {
    const changed = draft.trim() !== original.current.trim();
    return (
      <View style={{ gap: 8 }}>
        <Input
          ref={input}
          multiline
          autoFocus
          value={draft}
          onChangeText={setDraft}
          onFocus={caretToEnd}
          onContentSizeChange={(e) => setHeight(Math.ceil(e.nativeEvent.contentSize.height))}
          onBlur={() => {
            if (draft.trim() !== value.trim()) onSave(draft.trim());
          }}
          placeholder={placeholder}
          style={{ minHeight, height: Math.min(Math.max(height, minHeight), MAX_EDITOR_HEIGHT) }}
        />
        <View style={styles.actions}>
          <T v="caption" style={{ flex: 1 }}>
            Saves as you type. [[Name]] links an article.
          </T>
          {changed ? (
            <Button
              label="Undo"
              compact
              onPress={() => {
                setDraft(original.current);
                onSave(original.current.trim());
                setEditing(false);
              }}
            />
          ) : null}
          <Button label="Done" variant="primary" compact onPress={done} />
        </View>
      </View>
    );
  }

  const empty = !value.trim();
  if (empty || !editable) {
    return (
      <Pressable
        disabled={!editable}
        accessibilityRole={editable ? 'button' : undefined}
        accessibilityHint={editable ? 'Write here' : undefined}
        onPress={start}
        style={({ pressed }) => [styles.view, empty && styles.empty, pressed && { opacity: 0.8 }]}
      >
        {empty ? (
          <T muted italic>
            {editable ? placeholder : 'Nothing yet.'}
          </T>
        ) : (
          <RichText text={value} />
        )}
      </Pressable>
    );
  }

  return (
    <View style={styles.filled}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Edit this text"
        onPress={start}
        style={({ pressed }) => [styles.view, { flex: 1 }, pressed && { opacity: 0.8 }]}
      >
        <RichText text={value} />
      </Pressable>
      <IconButton icon="pencil-outline" size={18} tint={color.dim} label="Edit" onPress={start} />
    </View>
  );
}

const styles = StyleSheet.create({
  view: { paddingVertical: 4 },
  filled: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.rule,
    borderRadius: radius.s,
    padding: 12,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
