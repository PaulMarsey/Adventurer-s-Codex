import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { RichText } from './RichText';
import { Button, Input, T } from './ui';
import { color, radius } from './theme';

/**
 * Shows formatted text with working [[links]]; tap Edit to change it.
 * Saves when the person taps Done.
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

  if (editing) {
    return (
      <View style={{ gap: 8 }}>
        <Input
          multiline
          autoFocus
          value={draft}
          onChangeText={setDraft}
          placeholder={placeholder}
          style={{ minHeight }}
        />
        <View style={styles.actions}>
          <T v="caption" style={{ flex: 1 }}>
            [[Name]] links an article
          </T>
          <Button label="Cancel" compact onPress={() => setEditing(false)} />
          <Button
            label="Done"
            variant="primary"
            compact
            onPress={() => {
              onSave(draft.trim());
              setEditing(false);
            }}
          />
        </View>
      </View>
    );
  }

  const empty = !value.trim();
  return (
    <Pressable
      disabled={!editable}
      accessibilityRole={editable ? 'button' : undefined}
      accessibilityHint={editable ? 'Edit this text' : undefined}
      onPress={() => {
        setDraft(value);
        setEditing(true);
      }}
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

const styles = StyleSheet.create({
  view: { paddingVertical: 4 },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.rule,
    borderRadius: radius.s,
    padding: 12,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
