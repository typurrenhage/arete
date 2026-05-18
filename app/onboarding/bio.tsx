import { useRouter } from 'expo-router';
import { Keyboard, StyleSheet, Text, TextInput, TouchableWithoutFeedback, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

export default function Bio() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const isValid = state.bio.trim().length >= ProfileConfig.minBioLength;
  const remaining = ProfileConfig.maxBioLength - state.bio.length;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <OnboardingProgress step={4} />
        <Text style={styles.title}>Who are you and what are you working on?</Text>
        <Text style={styles.urgent}>This is the part most people skip. Don&apos;t.</Text>
        <TextInput
          value={state.bio}
          onChangeText={(t) => update({ bio: t.slice(0, ProfileConfig.maxBioLength) })}
          placeholder="e.g., I'm a designer turned founder building a mental health app…"
          placeholderTextColor={Colors.textSecondary}
          style={styles.input}
          multiline
          textAlignVertical="top"
        />
        <View style={styles.row}>
          {state.bio.trim().length < ProfileConfig.minBioLength && (
            <Text style={styles.warn}>Minimum {ProfileConfig.minBioLength} characters</Text>
          )}
          <View style={{ flex: 1 }} />
          <Text style={[styles.micro, remaining < 50 && { color: Colors.accentSecondary }]}>{remaining}</Text>
        </View>
        <Text style={styles.micro}>This is your hook. What would make someone want to match with you?</Text>
        <View style={styles.spacer} />
        <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/preview')} disabled={!isValid} />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.sm },
  urgent: { ...Type.micro(), color: Colors.accentSecondary, marginTop: Spacing.xs },
  input: {
    ...Type.body(), color: Colors.textPrimary,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, minHeight: 180, marginTop: Spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  warn: { ...Type.micro(), color: Colors.accentSecondary },
  micro: { ...Type.micro(), color: Colors.textSecondary, marginTop: 4 },
  spacer: { flex: 1 },
});
