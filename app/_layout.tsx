import { useFonts } from 'expo-font';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { Colors } from '@/src/constants/theme';
import { ServicesProvider } from '@/src/services/ServicesContext';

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
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat/[id]" options={lightHeader} />
          <Stack.Screen name="profile/[id]" options={{ ...lightHeader, headerTitle: 'Profile' }} />
          <Stack.Screen name="report/[id]" options={lightHeader} />
          <Stack.Screen name="blocked" options={lightHeader} />
        </Stack>
        <StatusBar style="dark" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}
