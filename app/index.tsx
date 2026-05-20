import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Colors } from '@/src/constants/theme';
import { useServices } from '@/src/services/ServicesContext';

export default function Index() {
  const router = useRouter();
  const { authReady, authUserID, currentUser } = useServices();

  useEffect(() => {
    if (!authReady) return;
    if (!authUserID) {
      router.replace('/signin');
    } else if (!currentUser) {
      // Signed in but no profile row yet → finish onboarding.
      router.replace('/onboarding/welcome');
    } else {
      router.replace('/(tabs)/discover');
    }
  }, [authReady, authUserID, currentUser, router]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <ActivityIndicator color={Colors.accent} />
    </View>
  );
}
