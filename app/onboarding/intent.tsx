import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import {
  ALL_INTENT_CATEGORIES,
  IntentCategoryIcons,
  IntentCategoryLabels,
  type IntentCategory,
} from '@/src/models/types';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

export default function Intent() {
  const router = useRouter();
  const { state, update } = useOnboarding();

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={3} />
      <ScrollView
        contentContainerStyle={styles.scrollPad}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.title}>What are you here for?</Text>
        <Text style={styles.micro}>Optional — helps us tune your matches. Pick one or skip.</Text>
        {ALL_INTENT_CATEGORIES.map((cat) => (
          <IntentCard key={cat} cat={cat} selected={state.intentCategory === cat} onPress={() => update({ intentCategory: cat })} />
        ))}
        <Text style={[styles.label, { marginTop: Spacing.sm }]}>Anything specific? (optional)</Text>
        <TextInput
          value={state.intent}
          onChangeText={(t) => update({ intent: t.slice(0, ProfileConfig.maxIntentLength) })}
          placeholder="e.g., a technical cofounder for my health app…"
          placeholderTextColor={Colors.textSecondary}
          style={styles.input}
          multiline
          textAlignVertical="top"
        />
        <Text style={styles.counterRight}>{state.intent.length}/{ProfileConfig.maxIntentLength}</Text>
        <View style={{ height: Spacing.lg }} />
        <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/bio')} />
      </ScrollView>
    </SafeAreaView>
  );
}

function IntentCard({ cat, selected, onPress }: { cat: IntentCategory; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.card, selected && styles.cardSelected]}>
      <Text style={styles.icon}>{IntentCategoryIcons[cat]}</Text>
      <Text style={[styles.cardLabel, selected && { color: '#FFFFFF' }]}>{IntentCategoryLabels[cat]}</Text>
      {selected && <Text style={styles.check}>✓</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  scrollPad: { paddingBottom: Spacing.lg, gap: Spacing.xs },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.sm },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  label: { ...Type.label(), color: Colors.textSecondary },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, marginTop: Spacing.xs,
    borderWidth: 1.5, borderColor: 'transparent',
  },
  cardSelected: { backgroundColor: 'rgba(108, 99, 255, 0.2)', borderColor: Colors.accent },
  icon: { fontSize: 22 },
  cardLabel: { ...Type.body(), color: Colors.textPrimary, flex: 1 },
  check: { color: Colors.accent, fontSize: 18, fontWeight: '700' },
  input: {
    ...Type.body(), color: Colors.textPrimary,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, minHeight: 80,
  },
  counterRight: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'right' },
});
