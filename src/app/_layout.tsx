// Import each weight on its own so only these seven font files ship with the app.
import { Alegreya_400Regular_Italic } from '@expo-google-fonts/alegreya/400Regular_Italic';
import { Alegreya_600SemiBold } from '@expo-google-fonts/alegreya/600SemiBold';
import { Alegreya_800ExtraBold } from '@expo-google-fonts/alegreya/800ExtraBold';
import { AlegreyaSans_400Regular } from '@expo-google-fonts/alegreya-sans/400Regular';
import { AlegreyaSans_400Regular_Italic } from '@expo-google-fonts/alegreya-sans/400Regular_Italic';
import { AlegreyaSans_500Medium } from '@expo-google-fonts/alegreya-sans/500Medium';
import { AlegreyaSans_700Bold } from '@expo-google-fonts/alegreya-sans/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { color, font } from '@/components/theme';
import { sampleCampaign } from '@/lib/seed';
import { useStore } from '@/lib/store';
import { PortalOverlay } from '@/components/Portal';
import { SyncAgent } from '@/components/SyncAgent';

// Pages opened from a link (or a reload) still get the tabs underneath, so Back works.
export const unstable_settings = { initialRouteName: '(tabs)' };

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: color.verdigris,
    background: color.ink,
    card: color.ink,
    text: color.bone,
    border: color.rule,
  },
};

function useHydrated() {
  const [hydrated, setHydrated] = useState(() => useStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Alegreya_400Regular_Italic,
    Alegreya_600SemiBold,
    Alegreya_800ExtraBold,
    AlegreyaSans_400Regular,
    AlegreyaSans_400Regular_Italic,
    AlegreyaSans_500Medium,
    AlegreyaSans_700Bold,
  });
  const hydrated = useHydrated();

  // First launch: load the sample campaign once.
  useEffect(() => {
    if (!hydrated) return;
    const s = useStore.getState();
    if (!s.seeded) {
      if (s.campaigns.length === 0) s.importData(sampleCampaign());
      s.markSeeded();
    }
  }, [hydrated]);

  if (!fontsLoaded || !hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={color.verdigris} />
      </View>
    );
  }

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: color.ink }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.ink },
          headerTintColor: color.verdigris,
          headerTitleStyle: { fontFamily: font.display, color: color.bone },
          headerShadowVisible: false,
          headerTransparent: false,
          contentStyle: { backgroundColor: color.ink },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="entity/[id]" options={{ title: '' }} />
        <Stack.Screen name="edit/[id]" options={{ presentation: 'modal', title: 'Edit' }} />
        <Stack.Screen name="session/[id]" options={{ title: 'Session prep' }} />
        <Stack.Screen name="secrets" options={{ title: 'Secrets & clues' }} />
        <Stack.Screen name="campaigns" options={{ presentation: 'modal', title: 'Realms' }} />
        <Stack.Screen name="table" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="zero" options={{ title: 'Session Zero' }} />
        <Stack.Screen name="casebook" options={{ title: 'Casebook' }} />
        <Stack.Screen name="catalogue" options={{ title: 'Vault catalogue' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal', title: 'AI helper' }} />
        <Stack.Screen name="describe/[id]" options={{ presentation: 'modal', title: 'Describe this place' }} />
        <Stack.Screen name="sync" options={{ presentation: 'modal', title: 'Sync between devices' }} />
      </Stack>
      <PortalOverlay />
      <SyncAgent />
      </View>
    </ThemeProvider>
  );
}
