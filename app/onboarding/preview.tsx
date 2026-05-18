import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import { useOnboarding, markOnboardingDone } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';
import { useServices } from '@/src/services/ServicesContext';
import type { User } from '@/src/models/types';

export default function Preview() {
  const router = useRouter();
  const { state, reset } = useOnboarding();
  const { auth, matching, setCurrentUser } = useServices();

  const previewUser: User = {
    id: 'preview',
    name: state.name,
    profileImageURLs: state.profileImageURLs,
    bio: state.bio,
    tags: state.tags,
    intent: state.intent,
    intentCategory: state.intentCategory ?? 'justChat',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  };

  const submit = async () => {
    // Use the seed "user_0" slot so the pre-likes from Sam/Riley/Morgan/Casey
    // resolve as mutual matches when the user right-swipes them. Internal-only;
    // the user only ever sees their own submitted name/bio/photos.
    const real: User = { ...previewUser, id: 'user_0' };
    auth.updateCurrentUser(real);
    matching.registerCurrentUser(real);
    setCurrentUser(real);
    await markOnboardingDone();
    await reset();
    router.replace('/(tabs)/discover');
  };

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={5} />
      <Text style={styles.helper}>This is how you&apos;ll appear to others</Text>
      <View style={styles.cardWrap}>
        <DiscoverCard user={previewUser} />
      </View>
      <Text style={styles.cue}>People with complete profiles get 3x more matches.</Text>
      <View style={{ flex: 1 }} />
      <View style={{ gap: Spacing.xs }}>
        <PrimaryButton title="Looks good →" onPress={submit} />
        <PrimaryButton title="Edit" onPress={() => router.back()} variant="outlined" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  helper: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'center', marginVertical: Spacing.sm },
  cardWrap: { },
  cue: { ...Type.micro(), color: Colors.accent, textAlign: 'center', marginTop: Spacing.sm },
});
