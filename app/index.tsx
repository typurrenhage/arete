import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Colors } from '@/src/constants/theme';
import { ONBOARDING_DONE_KEY, readOnboardingDone } from '@/src/features/onboarding/useOnboarding';
import { useServices } from '@/src/services/ServicesContext';

// In dev, always re-onboard so reloads use your real submitted profile
// instead of the seed user. Production builds keep the persisted flag.
const FORCE_REONBOARD_IN_DEV = true;

export default function Index() {
  const router = useRouter();
  const { auth, setCurrentUser } = useServices();

  useEffect(() => {
    (async () => {
      if (__DEV__ && FORCE_REONBOARD_IN_DEV) {
        await AsyncStorage.multiRemove([ONBOARDING_DONE_KEY, 'onboarding_v1']);
        router.replace('/onboarding/welcome');
        return;
      }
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
