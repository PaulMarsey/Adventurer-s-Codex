import { useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { Portrait } from '@/components/Portrait';
import { Button, Chip, Empty, Icon, IconButton, Input, T } from '@/components/ui';
import { color, gutter, radius } from '@/components/theme';
import { useIsDm, useVisibleEntities } from '@/lib/hooks';
import { ENTITY_TYPES, typeInfo } from '@/lib/templates';
import type { EntityType } from '@/lib/types';

function NewArticleSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + gutter }]}>
        <T v="heading" style={{ marginBottom: 8 }}>
          New article
        </T>
        {ENTITY_TYPES.map((t) => (
          <Pressable
            key={t.type}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              router.push({ pathname: '/edit/[id]', params: { id: 'new', type: t.type } });
            }}
            style={({ pressed }) => [styles.sheetItem, pressed && { backgroundColor: color.vellumHi }]}
          >
            <Icon name={t.icon} tint={color.verdigris} />
            <T>{t.label}</T>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

function Wiki() {
  const router = useRouter();
  const navigation = useNavigation();
  const isDm = useIsDm();
  const entities = useVisibleEntities();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<EntityType | 'all'>('all');
  const [sheet, setSheet] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <IconButton icon="plus" label="New article" tint={color.verdigris} onPress={() => setSheet(true)} />
      ),
    });
  }, [navigation]);

  const counts = useMemo(() => {
    const c: Partial<Record<EntityType, number>> = {};
    for (const e of entities) c[e.type] = (c[e.type] ?? 0) + 1;
    return c;
  }, [entities]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entities
      .filter((e) => filter === 'all' || e.type === filter)
      .filter(
        (e) =>
          !q ||
          e.title.toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q)) ||
          e.body.toLowerCase().includes(q),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [entities, filter, query]);

  return (
    <View style={{ flex: 1, backgroundColor: color.ink }}>
      <View style={styles.top}>
        <Input
          placeholder="Search the wiki"
          value={query}
          onChangeText={setQuery}
          accessibilityLabel="Search the wiki"
          clearButtonMode="while-editing"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Chip label={`All ${entities.length}`} active={filter === 'all'} onPress={() => setFilter('all')} />
          {ENTITY_TYPES.filter((t) => counts[t.type]).map((t) => (
            <Chip
              key={t.type}
              icon={t.icon}
              label={`${t.plural} ${counts[t.type]}`}
              active={filter === t.type}
              onPress={() => setFilter(t.type)}
            />
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={items}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Empty
            text={query ? 'Nothing matches that search.' : 'The wiki is empty. Add people, places and lore as you go.'}
            action={
              !query ? <Button label="New article" icon="plus" variant="primary" onPress={() => setSheet(true)} /> : undefined
            }
          />
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${typeInfo(item.type).label}${item.visibility === 'dm' ? ', DM only' : ''}`}
            onPress={() => router.push(`/entity/${item.id}`)}
            style={({ pressed }) => [styles.item, pressed && { backgroundColor: color.vellum }]}
          >
            <Portrait entity={item} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <T numberOfLines={1}>{item.title || 'Untitled'}</T>
              <T v="caption" numberOfLines={2}>
                {item.summary || typeInfo(item.type).label}
              </T>
            </View>
            {isDm ? (
              <Icon
                name={item.visibility === 'dm' ? 'seal' : 'eye'}
                size={18}
                tint={item.visibility === 'dm' ? color.waxText : color.verdigris}
              />
            ) : null}
          </Pressable>
        )}
      />
      <NewArticleSheet visible={sheet} onClose={() => setSheet(false)} />
    </View>
  );
}

export default function WikiScreen() {
  return (
    <NeedsCampaign>
      <Wiki />
    </NeedsCampaign>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: gutter, paddingTop: 8, gap: 10, width: '100%', maxWidth: 752, alignSelf: 'center' },
  filters: { gap: 8, paddingBottom: 8 },
  list: { paddingHorizontal: gutter, paddingBottom: 48, width: '100%', maxWidth: 752, alignSelf: 'center' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(8, 11, 16, 0.6)' },
  sheet: {
    backgroundColor: color.vellum,
    borderTopLeftRadius: radius.m,
    borderTopRightRadius: radius.m,
    padding: gutter,
    gap: 2,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 48,
    paddingHorizontal: 8,
    borderRadius: radius.s,
  },
});
