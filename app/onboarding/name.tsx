import { useRouter } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

export default function Name() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const isValid = state.name.trim().length >= 2;

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={1} />
      <Text style={styles.title}>What&apos;s your name?</Text>
      <View style={styles.avatarRow}>
        <View style={styles.avatarPlaceholder}>
          <Text style={styles.cameraIcon}>📷</Text>
        </View>
      </View>
      <Text style={styles.micro}>People are 4x more likely to connect when they can see who they&apos;re talking to.</Text>
      <TextInput
        value={state.name}
        onChangeText={(t) => update({ name: t.slice(0, ProfileConfig.maxNameLength) })}
        placeholder="First name"
        placeholderTextColor={Colors.textSecondary}
        style={styles.input}
      />
      <View style={styles.spacer} />
      <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/tags')} disabled={!isValid} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingBottom: Spacing.lg },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.md },
  avatarRow: { alignItems: 'center', marginVertical: Spacing.md },
  avatarPlaceholder: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
  cameraIcon: { fontSize: 32 },
  micro: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'center' },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    marginTop: Spacing.md,
  },
  spacer: { flex: 1 },
});
