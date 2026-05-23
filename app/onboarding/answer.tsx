import { useRouter } from 'expo-router';
import { Keyboard, StyleSheet, Text, TextInput, TouchableWithoutFeedback, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { SavedAnswerConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';
import { useServices } from '@/src/services/ServicesContext';

export default function Answer() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const { standingQuestion } = useServices();
  const remaining = SavedAnswerConfig.maxLength - state.savedAnswer.length;
  const isValid = state.savedAnswer.trim().length > 0;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <OnboardingProgress step={4} />
        <Text style={styles.title}>{standingQuestion?.text ?? ' '}</Text>
        <Text style={styles.helper}>
          This appears at the top of every chat you unlock. You can edit it anytime.
        </Text>
        <TextInput
          value={state.savedAnswer}
          onChangeText={(t) => update({ savedAnswer: t.slice(0, SavedAnswerConfig.maxLength) })}
          placeholder="What you're building, what you can't stop thinking about…"
          placeholderTextColor={Colors.inkSoft}
          style={styles.input}
          multiline
          textAlignVertical="top"
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }} />
          <Text style={[styles.micro, remaining < 30 && { color: Colors.warning }]}>{remaining}</Text>
        </View>
        <View style={styles.spacer} />
        <PrimaryButton
          title="Continue"
          onPress={() => router.push('/onboarding/preview' as never)}
          disabled={!isValid}
        />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  title: { ...Type.headline(), color: Colors.ink, marginTop: Spacing.sm },
  helper: { ...Type.micro(), color: Colors.inkSoft, marginTop: Spacing.xs },
  input: {
    ...Type.body(),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    minHeight: 160,
    marginTop: Spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  micro: { ...Type.micro(), color: Colors.inkSoft },
  spacer: { flex: 1 },
});
