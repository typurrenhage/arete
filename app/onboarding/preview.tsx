import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';
import { useServices } from '@/src/services/ServicesContext';
import { uploadPhotos } from '@/src/services/photoUpload';
import type { User } from '@/src/models/types';

export default function Preview() {
  const router = useRouter();
  const { state, reset } = useOnboarding();
  const { auth, setCurrentUser, authUserID, refreshAllUsers, standingQuestion } = useServices();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUser: User = {
    id: authUserID ?? 'preview',
    name: state.name,
    profileImageURLs: state.profileImageURLs,
    bio: state.bio,
    tags: state.tags,
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
    savedAnswer: null,
    savedAnswerQuestionID: null,
  };

  const submit = async () => {
    if (!authUserID) {
      setError('Not signed in. Please restart the app.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const uploadedURLs = await uploadPhotos(state.profileImageURLs, authUserID);
      const real: User = {
        ...previewUser,
        id: authUserID,
        profileImageURLs: uploadedURLs,
        savedAnswer: state.savedAnswer.trim(),
        savedAnswerQuestionID: standingQuestion?.id ?? null,
      };
      await auth.updateCurrentUser(real);
      setCurrentUser(real);
      await refreshAllUsers();
      await reset();
      router.replace('/(tabs)/discover');
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong.');
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={5} />
      <Text style={styles.helper}>This is how you&apos;ll appear to others</Text>
      <View style={styles.cardWrap}>
        <DiscoverCard user={previewUser} />
      </View>
      <Text style={styles.cue}>People with complete profiles get 3x more matches.</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={{ flex: 1 }} />
      <View style={{ gap: Spacing.xs }}>
        {submitting ? (
          <ActivityIndicator color={Colors.accent} />
        ) : (
          <>
            <PrimaryButton title="Looks good →" onPress={submit} />
            <PrimaryButton title="Edit" onPress={() => router.back()} variant="outlined" />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  helper: { ...Type.micro(), color: Colors.inkSoft, textAlign: 'center', marginVertical: Spacing.sm },
  cardWrap: {},
  cue: { ...Type.micro(), color: Colors.accent, textAlign: 'center', marginTop: Spacing.sm },
  error: { ...Type.micro(), color: Colors.warning, textAlign: 'center', marginTop: Spacing.sm },
});
