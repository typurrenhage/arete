import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { ServicesProvider } from '@/src/services/ServicesContext';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ServicesProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0A0A0A' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="chat/[id]"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: '#0A0A0A' },
              headerTintColor: '#FFFFFF',
            }}
          />
          <Stack.Screen
            name="profile/[id]"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: '#0A0A0A' },
              headerTintColor: '#FFFFFF',
              headerTitle: 'Profile',
            }}
          />
          <Stack.Screen
            name="report/[id]"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: '#0A0A0A' },
              headerTintColor: '#FFFFFF',
            }}
          />
          <Stack.Screen
            name="blocked"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: '#0A0A0A' },
              headerTintColor: '#FFFFFF',
            }}
          />
        </Stack>
        <StatusBar style="light" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}
