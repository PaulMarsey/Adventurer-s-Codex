import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { NeedsCampaign } from '@/components/NeedsCampaign';
import { Portrait } from '@/components/Portrait';
import { InlineText } from '@/components/RichText';
import { Button, Chip, Empty, Screen, T } from '@/components/ui';
import { color, radius } from '@/components/theme';
import { useIsDm, useVisibleEntities } from '@/lib/hooks';
import { CURIO_STATUSES, field } from '@/lib/templates';

const statusTint = (status: string) =>
  /large|missing|loose/i.test(status) ? color.waxText : /loan/i.test(status) ? color.hpLow : /destroy/i.test(status) ? color.dim : color.verdigris;

/** Catalogue what you learn: every curio's rule and how to handle it safely. */
function Catalogue() {
  const router = useRouter();
  const isDm = useIsDm();
  const items = useVisibleEntities('item');
  const [filter, setFilter] = useState<string>('all');

  const list = useMemo(
    () =>
      items
        .filter((e) => filter === 'all' || field(e.fields, 'Status').toLowerCase() === filter.toLowerCase())
        .sort((a, b) => a.title.localeCompare(b.title)),
    [items, filter],
  );

  return (
    <Screen>
      <T muted>Each curio’s rule and how to handle it safely. Invoke an old file for advantage on one relevant check.</T>
      <View style={styles.filters}>
        <Chip label={`All ${items.length}`} active={filter === 'all'} onPress={() => setFilter('all')} />
        {CURIO_STATUSES.map((s) => (
          <Chip key={s} label={s} active={filter === s} onPress={() => setFilter(s)} />
        ))}
      </View>
      {list.length === 0 ? (
        <Empty
          text={items.length ? 'No curios with that status.' : 'Nothing catalogued yet.'}
          action={
            isDm && !items.length ? (
              <Button
                label="Catalogue a curio"
                icon="plus"
                variant="primary"
                onPress={() => router.push({ pathname: '/edit/[id]', params: { id: 'new', type: 'item' } })}
              />
            ) : undefined
          }
        />
      ) : null}
      {list.map((e) => {
        const rule = field(e.fields, 'Rule');
        const handling = field(e.fields, 'Safe handling');
        const status = field(e.fields, 'Status');
        const custodian = field(e.fields, 'Custodian') || field(e.fields, 'Held by');
        return (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            onPress={() => router.push(`/entity/${e.id}`)}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.head}>
              <Portrait entity={e} size={40} />
              <View style={{ flex: 1 }}>
                <T v="heading">{e.title}</T>
                {e.summary ? <T v="caption" numberOfLines={2}>{e.summary}</T> : null}
              </View>
              {status ? (
                <T v="caption" tint={statusTint(status)} style={styles.status}>
                  {status}
                </T>
              ) : null}
            </View>
            {rule ? <InlineText text={`**Rule:** ${rule}`} style={{ fontSize: 15 }} /> : null}
            {handling ? <InlineText text={`**Handling:** ${handling}`} style={{ fontSize: 15 }} /> : null}
            {custodian ? <InlineText text={`**With:** ${custodian}`} style={{ fontSize: 15, color: color.ash }} /> : null}
          </Pressable>
        );
      })}
    </Screen>
  );
}

export default function CatalogueScreen() {
  return (
    <NeedsCampaign>
      <Catalogue />
    </NeedsCampaign>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  card: { backgroundColor: color.vellum, borderRadius: radius.m, padding: 14, gap: 6, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  status: { borderWidth: 1, borderColor: color.rule, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
});
