import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function IntroduceScreen() {
  // `id` is the person being introduced (B). We pick another connection (C) to meet them.
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { matching, allUsers, currentUser } = useServices();
  const [connectionIDs, setConnectionIDs] = useState<string[] | null>(null);
  const [selectedID, setSelectedID] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const personB = allUsers.find((u) => u.id === id) ?? null;

  useEffect(() => {
    if (!currentUser) return;
    matching.fetchMyConnectionIDs(currentUser.id).then(setConnectionIDs).catch(() => setConnectionIDs([]));
  }, [currentUser, matching]);

  const candidates = useMemo(() => {
    if (!connectionIDs) return [];
    return connectionIDs
      .filter((cid) => cid !== id)
      .map((cid) => allUsers.find((u) => u.id === cid))
      .filter((u): u is User => !!u);
  }, [connectionIDs, allUsers, id]);

  const onSubmit = async () => {
    if (!selectedID || !personB || submitting) return;
    setSubmitting(true);
    try {
      await matching.createIntroduction(personB.id, selectedID, note.trim());
      Alert.alert('Introduction sent', `If you both say yes, ${personB.name} and they get connected.`);
      router.back();
    } catch (e: any) {
      Alert.alert('Could not send', e?.message ?? 'Try again.');
      setSubmitting(false);
    }
  };

  if (!personB) {
    return (
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Introduce' }} />
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen options={{ title: `Introduce ${personB.name}` }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>Who should {personB.name} meet?</Text>

        {connectionIDs === null ? (
          <ActivityIndicator color={Colors.accent} />
        ) : candidates.length === 0 ? (
          <Text style={styles.empty}>
            You need at least one other connection to make an introduction.
          </Text>
        ) : (
          candidates.map((c) => {
            const selected = c.id === selectedID;
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedID(c.id)}
                style={[styles.candidate, selected && styles.candidateSelected]}>
                <Avatar name={c.name} size={40} imageURL={c.profileImageURLs[0] ?? null} />
                <Text style={styles.candidateName}>{c.name}</Text>
                {selected && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          })
        )}

        {selectedID && (
          <View style={styles.noteWrap}>
            <Text style={styles.noteLabel}>Why should they meet? (optional)</Text>
            <TextInput
              value={note}
              onChangeText={(t) => setNote(t.slice(0, 200))}
              placeholder="You're both deep in climate tech…"
              placeholderTextColor={Colors.inkSoft}
              style={styles.noteInput}
              multiline
              textAlignVertical="top"
            />
          </View>
        )}
      </ScrollView>

      {selectedID && (
        <View style={styles.footer}>
          <PrimaryButton
            title={submitting ? 'Sending…' : 'Send introduction'}
            onPress={onSubmit}
            disabled={submitting}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.sm, gap: Spacing.xs, paddingBottom: Spacing.lg },
  intro: { ...Type.headline(22), color: Colors.ink, marginBottom: Spacing.xs },
  empty: { ...Type.body(), color: Colors.inkSoft, marginTop: Spacing.sm },
  candidate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  candidateSelected: { borderColor: Colors.accent },
  candidateName: { ...Type.label(), color: Colors.ink, flex: 1 },
  check: { ...Type.label(), color: Colors.accent, fontSize: 18 },
  noteWrap: { marginTop: Spacing.sm, gap: 6 },
  noteLabel: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 0.5 },
  noteInput: {
    ...Type.body(),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    borderWidth: 1,
    borderColor: Colors.divider,
    padding: 14,
    minHeight: 90,
  },
  footer: { padding: Spacing.sm },
});
