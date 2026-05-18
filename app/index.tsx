import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Colors } from '@/src/constants/theme';
import { readOnboardingDone } from '@/src/features/onboarding/useOnboarding';
import { useServices } from '@/src/services/ServicesContext';

export default function Index() {
  const router = useRouter();
  const { auth, setCurrentUser } = useServices();

  useEffect(() => {
    (async () => {
      const done = await readOnboardingDone();
      if (done) {
        const user = await auth.signIn();
        setCurrentUser(user);
        router.replace('/(tabs)/discover');
      } else {
        router.replace('/onboarding/welcome');
      }
    })();
  }, [auth, router, setCurrentUser]);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={Colors.accent} />
    </View>
  );
}
