import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { newId } from '@/lib/id';
import type { CheckItem } from '@/lib/types';
import { InlineText } from './RichText';
import { Icon, IconButton, Input } from './ui';
import { color } from './theme';

/** A tick-off list used for scenes and rewards. */
export function CheckList({
  items,
  onChange,
  placeholder,
  editable = true,
}: {
  items: CheckItem[];
  onChange: (items: CheckItem[]) => void;
  placeholder: string;
  editable?: boolean;
}) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (!t) return;
    onChange([...items, { id: newId(), text: t, done: false }]);
    setText('');
  };

  return (
    <View>
      {items.map((item) => (
        <View key={item.id} style={styles.row}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.done }}
            accessibilityLabel={item.text}
            hitSlop={8}
            onPress={() => onChange(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
            style={styles.box}
          >
            <Icon
              name={item.done ? 'checkbox-marked' : 'checkbox-blank-outline'}
              tint={item.done ? color.verdigris : color.ash}
            />
          </Pressable>
          <InlineText
            text={item.text}
            style={{ flex: 1, ...(item.done ? { color: color.dim, textDecorationLine: 'line-through' } : null) }}
          />
          {editable ? (
            <IconButton
              icon="close"
              size={18}
              tint={color.dim}
              label={`Remove ${item.text}`}
              onPress={() => onChange(items.filter((i) => i.id !== item.id))}
            />
          ) : null}
        </View>
      ))}
      {editable ? (
        <Input
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          onBlur={add}
          returnKeyType="done"
          submitBehavior="submit"
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          style={{ marginTop: 6 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  box: { width: 32, alignItems: 'center' },
});
