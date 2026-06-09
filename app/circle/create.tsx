import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useServices } from '@/src/services/ServicesContext';

export default function CreateCircle() {
  const router = useRouter();
  const { circles } = useServices();
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = name.trim().length > 0 && !submitting;

  const onCreate = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const cid = await circles.createCircle(name.trim(), topic.trim());
      router.replace(`/circle/${cid}` as never);
    } catch (e: any) {
      Alert.alert('Could not create', e?.message ?? 'Try again.');
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen options={{ title: 'New circle' }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>NAME</Text>
        <TextInput
          value={name}
          onChangeText={(t) => setName(t.slice(0, 40))}
          placeholder="NYC builders"
          placeholderTextColor={Colors.inkSoft}
          style={styles.input}
        />
        <Text style={styles.label}>WHAT&apos;S IT FOR? (optional)</Text>
        <TextInput
          value={topic}
          onChangeText={(t) => setTopic(t.slice(0, 80))}
          placeholder="Monthly hangouts for people building in NYC"
          placeholderTextColor={Colors.inkSoft}
          style={styles.input}
        />
        <Text style={styles.hint}>
          Circles are invite-only. After you create it, invite a few connections.
        </Text>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton
          title={submitting ? 'Creating…' : 'Create circle'}
          onPress={onCreate}
          disabled={!canSubmit}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: 6, paddingBottom: Spacing.lg },
  label: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 0.5, marginTop: Spacing.sm },
  input: {
    ...Type.body(),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    borderWidth: 1,
    borderColor: Colors.divider,
    padding: 14,
  },
  hint: { ...Type.micro(), color: Colors.inkSoft, marginTop: Spacing.md },
  footer: { padding: Spacing.sm },
});
