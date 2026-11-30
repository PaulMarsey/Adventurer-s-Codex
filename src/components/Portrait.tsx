import { Image, StyleSheet, View } from 'react-native';
import { typeInfo } from '@/lib/templates';
import type { Entity } from '@/lib/types';
import { Icon } from './ui';
import { color, radius } from './theme';

export function Portrait({ entity, size = 40 }: { entity: Pick<Entity, 'portrait' | 'type' | 'title'>; size?: number }) {
  const round = entity.type === 'pc' || entity.type === 'npc';
  const shape = { width: size, height: size, borderRadius: round ? size / 2 : radius.s };
  if (entity.portrait) {
    return (
      <Image
        source={{ uri: entity.portrait }}
        style={[styles.img, shape]}
        accessibilityLabel={`Portrait of ${entity.title}`}
      />
    );
  }
  return (
    <View style={[styles.placeholder, shape]} accessibilityElementsHidden importantForAccessibility="no">
      <Icon name={typeInfo(entity.type).icon} size={size * 0.5} tint={color.ash} />
    </View>
  );
}

const styles = StyleSheet.create({
  img: { backgroundColor: color.vellum },
  placeholder: {
    backgroundColor: color.vellum,
    borderWidth: 1,
    borderColor: color.rule,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
