import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Starfield } from '@/components/Ambient';
import { EntityPicker } from '@/components/EntityPicker';
import { RichText } from '@/components/RichText';
import { Button, T } from '@/components/ui';
import { color, font } from '@/components/theme';
import { useCampaign, useEntity, useIsDm } from '@/lib/hooks';
import { stripSecrets } from '@/lib/richtext';
import { onExternalChange } from '@/lib/storage';
import { useStore } from '@/lib/store';

/** On web, a second window (on the TV) follows changes made in the first. */
function useCrossWindowSync() {
  useEffect(
    () =>
      onExternalChange((name) => {
        if (name === 'adventurers-codex') void useStore.persist.rehydrate();
      }),
    [],
  );
}

export default function TableScreen() {
  useKeepAwake();
  useCrossWindowSync();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isDm = useIsDm();
  const campaign = useCampaign();
  const show = useStore((s) => s.tableShow);
  const showOnTable = useStore((s) => s.showOnTable);
  const entity = useEntity(show?.kind === 'entity' ? show.id : undefined);
  const passage = show?.kind === 'text' ? show : null;
  const [controls, setControls] = useState(true);
  const [picker, setPicker] = useState(false);

  const wide = width > height && width > 700;
  const portraitSize = Math.min(wide ? height * 0.7 : width * 0.8, 560);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.root}>
      <Starfield />
      <Pressable
        style={{ flex: 1 }}
        onPress={() => setControls((c) => !c)}
        accessibilityLabel="Table screen. Tap to show or hide controls."
      >
        <ScrollView
          contentContainerStyle={[
            styles.stage,
            wide && styles.stageWide,
            { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 48 },
          ]}
        >
          {entity ? (
            <>
              {entity.portrait ? (
                <Image
                  source={{ uri: entity.portrait }}
                  style={{ width: portraitSize, height: portraitSize, borderRadius: 16 }}
                  resizeMode="cover"
                  accessibilityLabel={`Portrait of ${entity.title}`}
                />
              ) : null}
              <View style={[styles.words, wide && entity.portrait ? { maxWidth: width * 0.4 } : null]}>
                <T style={[styles.name, { fontSize: wide ? 64 : 44, lineHeight: wide ? 70 : 50 }]}>{entity.title}</T>
                {entity.summary ? (
                  <T style={[styles.summary, { fontSize: wide ? 28 : 22, lineHeight: wide ? 36 : 30 }]}>
                    {entity.summary}
                  </T>
                ) : null}
                {!entity.portrait && entity.body ? (
                  <View style={{ marginTop: 16, maxWidth: 720 }}>
                    <RichText text={stripSecrets(entity.body)} forPlayers interactive={false} />
                  </View>
                ) : null}
              </View>
            </>
          ) : passage ? (
            <View style={[styles.words, { maxWidth: 900, width: '100%' }]}>
              {passage.title ? (
                <T style={[styles.summary, { fontSize: wide ? 24 : 18, lineHeight: wide ? 30 : 24 }]}>{passage.title}</T>
              ) : null}
              <RichText text={passage.text} forPlayers interactive={false} large />
            </View>
          ) : (
            <View style={styles.words}>
              <T style={[styles.name, { fontSize: wide ? 72 : 46, lineHeight: wide ? 78 : 52, textAlign: 'center' }]}>
                {campaign?.name ?? 'Adventurer’s Codex'}
              </T>
            </View>
          )}
        </ScrollView>
      </Pressable>

      {controls ? (
        <View style={[styles.controls, { top: insets.top + 8 }]}>
          <Button label="Close" icon="close" compact onPress={close} />
          <View style={{ flex: 1 }} />
          {isDm ? <Button label="Choose" icon="bookshelf" compact onPress={() => setPicker(true)} /> : null}
          {show ? <Button label="Clear" compact onPress={() => showOnTable(null)} /> : null}
          {Platform.OS === 'web' ? (
            <Button
              label="New window"
              icon="television"
              compact
              accessibilityLabel="Open the table screen in a new window for the TV"
              onPress={() => window.open(window.location.href, 'codex-table', 'popup')}
            />
          ) : null}
        </View>
      ) : null}

      <EntityPicker
        visible={picker}
        title="Show on the table"
        onClose={() => setPicker(false)}
        onDone={(ids) => {
          showOnTable(ids[0] ?? null);
          setPicker(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink },
  stage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 32 },
  stageWide: { flexDirection: 'row', gap: 56 },
  words: { gap: 10, alignItems: 'center' },
  name: { fontFamily: font.display, color: color.bone, textAlign: 'center' },
  summary: { fontFamily: font.displayItalic, color: color.ash, textAlign: 'center', maxWidth: 760 },
  controls: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
});
