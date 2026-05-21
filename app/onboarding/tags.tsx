import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlowWrap } from '@/src/components/FlowWrap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ProfileConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';

const SUGGESTIONS = [
  'Mindset', 'Philosophy', 'AI', 'Startups', 'Fitness', 'Writing',
  'Investing', 'Meditation', 'Design', 'Marketing', 'Psychology',
  'Productivity', 'Web3', 'Leadership', 'Creativity', 'Reading',
  'Running', 'Coffee', 'Travel', 'Music', 'Engineering', 'Sales',
  'Strategy', 'Data', 'Climate', 'Health', 'Fintech', 'Devtools',
  'Stoicism', 'Self-Improvement', 'Climbing', 'Yoga', 'Sports',
  'Photography', 'Cooking',
];

export default function Tags() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const [input, setInput] = useState('');
  const isValid = state.tags.length >= ProfileConfig.minTags;

  const addTag = (raw: string) => {
    const t = raw.trim();
    if (!t || state.tags.includes(t) || state.tags.length >= ProfileConfig.maxTags) return;
    update({ tags: [...state.tags, t] });
    setInput('');
  };

  const removeTag = (t: string) => update({ tags: state.tags.filter((x) => x !== t) });

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={2} />
      <ScrollView
        contentContainerStyle={styles.scrollPad}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.title}>What are you into?</Text>
        <Text style={styles.micro}>Be specific. &apos;AI x healthcare&apos; beats &apos;technology&apos;</Text>

        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => addTag(input)}
            placeholder="Add a tag"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            returnKeyType="done"
          />
          <Pressable onPress={() => addTag(input)}>
            <Text style={styles.addBtn}>Add</Text>
          </Pressable>
        </View>

        <Text style={styles.counter}>{state.tags.length}/{ProfileConfig.maxTags} tags</Text>

        <FlowWrap>
          {state.tags.map((t) => (
            <TagChip key={t} tag={t} onRemove={() => removeTag(t)} />
          ))}
        </FlowWrap>

        {state.tags.length >= 3 && (
          <Text style={styles.affirmation}>You&apos;re exactly the kind of person this is built for.</Text>
        )}

        <Text style={[styles.micro, { marginTop: Spacing.sm }]}>Popular tags</Text>
        <FlowWrap>
          {SUGGESTIONS.filter((s) => !state.tags.includes(s)).map((s) => (
            <Pressable key={s} onPress={() => addTag(s)}>
              <TagChip tag={s} />
            </Pressable>
          ))}
        </FlowWrap>

        <View style={{ height: Spacing.lg }} />
        <PrimaryButton title="Continue" onPress={() => router.push('/onboarding/bio' as never)} disabled={!isValid} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  scrollPad: { paddingBottom: Spacing.lg, gap: Spacing.xs },
  title: { ...Type.headline(), color: Colors.textPrimary, marginTop: Spacing.sm },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    paddingHorizontal: 14, marginTop: Spacing.sm,
  },
  input: { flex: 1, ...Type.body(), color: Colors.textPrimary, paddingVertical: 14 },
  addBtn: { ...Type.label(), color: Colors.accent, paddingHorizontal: 8 },
  counter: { ...Type.micro(), color: Colors.textSecondary, marginTop: Spacing.xs },
  affirmation: { ...Type.micro(), color: Colors.success, marginTop: Spacing.xs },
});
