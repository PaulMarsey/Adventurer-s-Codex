import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui';
import { color, font } from '@/components/theme';
import { useDmTools } from '@/lib/hooks';

const tabIcon =
  (name: string) =>
  ({ color: tint, size }: { color: ColorValue; size: number }) => <Icon name={name} size={size} tint={String(tint)} />;

export default function TabsLayout() {
  // Prep where you run the realm; a journal where you visit one, or preview as a player.
  const isDm = useDmTools();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: color.ink },
        headerTitleStyle: { fontFamily: font.display, color: color.bone, fontSize: 20 },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: color.ink,
          borderTopColor: color.rule,
          height: 60 + insets.bottom,
          paddingTop: 4,
        },
        tabBarActiveTintColor: color.verdigris,
        tabBarInactiveTintColor: color.dim,
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12, lineHeight: 15 },
        sceneStyle: { backgroundColor: color.ink },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Realm', headerShown: false, tabBarIcon: tabIcon('book-open-page-variant') }} />
      <Tabs.Screen
        name="prep"
        options={{ title: isDm ? 'Prep' : 'Journal', tabBarIcon: tabIcon(isDm ? 'feather' : 'script-text') }}
      />
      <Tabs.Screen name="wiki" options={{ title: 'Wiki', tabBarIcon: tabIcon('bookshelf') }} />
      <Tabs.Screen name="combat" options={{ title: 'Combat', tabBarIcon: tabIcon('sword-cross') }} />
      <Tabs.Screen name="dice" options={{ title: 'Dice', tabBarIcon: tabIcon('dice-d20') }} />
    </Tabs>
  );
}
