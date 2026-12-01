import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVisibleEntities } from '@/lib/hooks';
import { typeInfo } from '@/lib/templates';
import type { Entity, EntityType } from '@/lib/types';
import { Portrait } from './Portrait';
import { Button, Icon, Input, T } from './ui';
import { color, gutter } from './theme';

/**
 * Choose one or more wiki articles. With `multiple`, taps toggle and Done
 * returns the selection; without it, the first tap returns.
 */
export function EntityPicker({
  visible,
  onClose,
  onDone,
  types,
  selected = [],
  multiple = false,
  title,
  onCreate,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: (ids: string[]) => void;
  types?: EntityType[];
  selected?: string[];
  multiple?: boolean;
  title: string;
  /**
   * Offer to create a new article with the search text. Return the new id to
   * have it ticked in a multiple picker (or picked straight away in a single one).
   */
  onCreate?: (title: string) => string | void;
}) {
  const insets = useSafeAreaInsets();
  const all = useVisibleEntities();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>(selected);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((e) => !types || types.includes(e.type))
      .filter((e) => !q || e.title.toLowerCase().includes(q) || e.summary.toLowerCase().includes(q))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [all, types, query]);

  const q = query.trim();
  const exact = items.some((e) => e.title.trim().toLowerCase() === q.toLowerCase());
  const create = () => {
    if (!onCreate || !q) return;
    const id = onCreate(q);
    if (!id) return;
    if (multiple) {
      setPicked((p) => [...p, id]);
      setQuery('');
    } else onDone([id]);
  };
  const createButton =
    onCreate && q && !exact ? (
      <Button label={`Add “${q}” as new`} icon="plus" variant="outline" style={{ alignSelf: 'flex-start', marginVertical: 8 }} onPress={create} />
    ) : null;

  const toggle = (e: Entity) => {
    if (!multiple) {
      onDone([e.id]);
      return;
    }
    setPicked((p) => (p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id]));
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      onShow={() => {
        setPicked(selected);
        setQuery('');
      }}
    >
      <View style={[styles.sheet, { paddingTop: Math.max(insets.top, gutter), paddingBottom: insets.bottom + gutter }]}>
        <View style={styles.header}>
          <T v="heading" style={{ flex: 1 }}>
            {title}
          </T>
          <Button label="Cancel" compact onPress={onClose} />
          {multiple ? <Button label="Done" variant="primary" compact onPress={() => onDone(picked)} /> : null}
        </View>
        <Input placeholder="Search" value={query} onChangeText={setQuery} autoFocus accessibilityLabel="Search articles" />
        <FlatList
          data={items}
          keyExtractor={(e) => e.id}
          keyboardShouldPersistTaps="handled"
          style={{ marginTop: 8 }}
          ListHeaderComponent={items.length && createButton ? createButton : undefined}
          ListEmptyComponent={
            <View style={{ paddingVertical: 20, gap: 10 }}>
              <T muted>No matching articles.</T>
              {createButton}
            </View>
          }
          renderItem={({ item }) => {
            const on = picked.includes(item.id);
            return (
              <Pressable
                accessibilityRole={multiple ? 'checkbox' : 'button'}
                accessibilityState={multiple ? { checked: on } : undefined}
                onPress={() => toggle(item)}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: color.vellum }]}
              >
                <Portrait entity={item} size={36} />
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{item.title || 'Untitled'}</T>
                  <T v="caption" numberOfLines={1}>
                    {typeInfo(item.type).label}
                    {item.summary ? `. ${item.summary}` : ''}
                  </T>
                </View>
                {multiple ? (
                  <Icon
                    name={on ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    tint={on ? color.verdigris : color.dim}
                  />
                ) : null}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: color.ink, paddingHorizontal: gutter, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
});
