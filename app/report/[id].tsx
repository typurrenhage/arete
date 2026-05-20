import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useServices } from '@/src/services/ServicesContext';

type Category = 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'other';

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'spam', label: 'Spam or scam' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'harassment', label: 'Harassment or threats' },
  { value: 'fake', label: 'Fake profile' },
  { value: 'other', label: 'Other' },
];

export default function ReportUser() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { moderation } = useServices();
  const [category, setCategory] = useState<Category | null>(null);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!id || !category) return;
    setSubmitting(true);
    try {
      await moderation.reportUser(id, category, text.trim());
      Alert.alert('Thanks for letting us know', 'We’ll review this report.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      setSubmitting(false);
      Alert.alert('Could not submit', e?.message ?? 'Try again.');
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Report user' }} />
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <Text style={styles.section}>Why are you reporting this user?</Text>
          {CATEGORIES.map((c) => {
            const sel = category === c.value;
            return (
              <Pressable
                key={c.value}
                onPress={() => setCategory(c.value)}
                style={[styles.card, sel && styles.cardSelected]}>
                <Text style={[styles.cardLabel, sel && { color: '#FFFFFF' }]}>{c.label}</Text>
                {sel && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          })}
          <Text style={styles.section}>Anything else? (optional)</Text>
          <TextInput
            value={text}
            onChangeText={(t) => setText(t.slice(0, 500))}
            placeholder="Add context to help us review the report"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            multiline
            textAlignVertical="top"
          />
          <View style={{ height: Spacing.lg }} />
          {submitting ? (
            <ActivityIndicator color={Colors.accent} />
          ) : (
            <PrimaryButton title="Submit report" onPress={submit} disabled={!category} />
          )}
        </ScrollView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: Spacing.xs },
  section: { ...Type.label(), color: Colors.textSecondary, marginTop: Spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardSelected: { backgroundColor: 'rgba(108, 99, 255, 0.2)', borderColor: Colors.accent },
  cardLabel: { ...Type.body(), color: Colors.textPrimary, flex: 1 },
  check: { color: Colors.accent, fontSize: 18, fontWeight: '700' },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    minHeight: 120,
  },
});
