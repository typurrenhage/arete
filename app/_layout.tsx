import { useFonts } from 'expo-font';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { Colors } from '@/src/constants/theme';
import { ServicesProvider, useServices } from '@/src/services/ServicesContext';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_700Bold,
    GeistMono_400Regular,
  });

  if (!fontsLoaded) return null;

  const lightHeader = {
    headerShown: true,
    headerStyle: { backgroundColor: Colors.background },
    headerTintColor: Colors.ink,
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ServicesProvider>
        <UnseenMatchPusher />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat/[id]" options={lightHeader} />
          <Stack.Screen name="profile/[id]" options={{ ...lightHeader, headerTitle: 'Profile' }} />
          <Stack.Screen name="introduce/[id]" options={lightHeader} />
          <Stack.Screen name="circle/create" options={lightHeader} />
          <Stack.Screen name="circle/[id]" options={lightHeader} />
          <Stack.Screen name="circle-invite/[id]" options={lightHeader} />
          <Stack.Screen name="report/[id]" options={lightHeader} />
          <Stack.Screen name="blocked" options={lightHeader} />
          <Stack.Screen name="match" options={{ presentation: 'modal', gestureEnabled: false }} />
        </Stack>
        <StatusBar style="dark" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}

// Watches the unseen-match queue and pushes the match overlay route when one
// appears AND the user isn't already on a match-related screen. Always opens
// the oldest unseen match first.
function UnseenMatchPusher() {
  const { unseenMatches, authReady, currentUser } = useServices();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (!authReady || !currentUser) return;
    if (unseenMatches.length === 0) return;
    if (segments[0] === 'match') return;
    if (segments[0] === 'onboarding') return;
    const next = unseenMatches[0];
    router.push(`/match/${next.id}` as never);
  }, [authReady, currentUser, unseenMatches, segments, router]);

  return null;
}
