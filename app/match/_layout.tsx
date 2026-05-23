import { Stack } from 'expo-router';
import { Colors } from '@/src/constants/theme';

export default function MatchLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'modal',
        contentStyle: { backgroundColor: Colors.background },
        gestureEnabled: false,
      }}
    />
  );
}
