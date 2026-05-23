import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { SavedAnswerConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useUnlock } from '@/src/features/match/useUnlock';
import { useServices } from '@/src/services/ServicesContext';
import type { Match } from '@/src/models/types';

export default function UnlockRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, unseenMatches, allUsers, standingQuestion, matching } = useServices();
  const { submit, submitting, error } = useUnlock(id);

  // Resolve the match: try the unseen queue first; if not present (e.g. user
  // navigated here from Friends tab post-dismissal), fetch it asynchronously.
  const [resolvedMatch, setResolvedMatch] = useState<Match | null>(
    () => unseenMatches.find((m) => m.id === id) ?? null,
  );

  useEffect(() => {
    if (resolvedMatch) return;
    if (!currentUser) return;
    let cancelled = false;
    (async () => {
      try {
        const all = await matching.getUnseenMatches(currentUser.id);
        if (cancelled) return;
        const m = all.find((x) => x.id === id) ?? null;
        if (m) setResolvedMatch(m);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [resolvedMatch, currentUser, id, matching]);

  const partner = useMemo(() => {
    if (!resolvedMatch || !currentUser) return null;
    const partnerID = resolvedMatch.userIDs.find((u) => u !== currentUser.id) ?? null;
    return partnerID ? allUsers.find((u) => u.id === partnerID) ?? null : null;
  }, [resolvedMatch, currentUser, allUsers]);

  const [answer, setAnswer] = useState<string>(() => currentUser?.savedAnswer ?? '');

  const canSubmit = answer.trim().length > 0 && !submitting;

  const onSubmit = async () => {
    if (!canSubmit) return;
    const result = await submit(answer.trim());
    if (result) {
      router.replace(`/chat/${result.conversationID}` as never);
    }
  };

  if (!currentUser || !partner) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <View style={styles.headerRow}>
          <Avatar name={partner.name} size={48} imageURL={partner.profileImageURLs[0] ?? null} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerName}>{partner.name}</Text>
            <Text style={styles.headerSub}>Waiting on your answer</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.sectionLabel}>BEFORE YOU START</Text>
          <Text style={styles.question}>{standingQuestion?.text ?? ''}</Text>

          <TextInput
            value={answer}
            onChangeText={(t) => setAnswer(t.slice(0, SavedAnswerConfig.maxLength))}
            placeholder="What you're building, what you can't stop thinking about…"
            placeholderTextColor={Colors.inkSoft}
            style={styles.input}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.editLine}>
            <Text>Your saved answer — </Text>
            <Text style={styles.editLink}>edit</Text>
          </Text>

          <View style={styles.infoPillWrap}>
            <Text style={styles.infoPill}>
              {partner.name} sees this when the chat opens. You&apos;ll see theirs too.
            </Text>
          </View>

          {error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          {submitting ? (
            <ActivityIndicator color={Colors.accent} />
          ) : (
            <Pressable
              style={[styles.primaryCta, !canSubmit && styles.disabled]}
              onPress={onSubmit}
              disabled={!canSubmit}>
              <Text style={styles.primaryAlpha}>α</Text>
              <Text style={styles.primaryCtaText}>Send & open chat</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerName: { ...Type.headline(20), color: Colors.ink },
  headerSub: { ...Type.body(14), color: Colors.inkSoft, marginTop: 2 },
  scroll: { padding: Spacing.sm, gap: Spacing.xs, paddingBottom: Spacing.lg },
  sectionLabel: {
    ...Type.micro(),
    color: Colors.accent,
    letterSpacing: 1,
    marginTop: Spacing.sm,
  },
  question: { ...Type.headline(22), color: Colors.ink, marginTop: Spacing.xs },
  input: {
    ...Type.body(),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    borderWidth: 1,
    borderColor: Colors.divider,
    padding: 14,
    minHeight: 140,
    marginTop: Spacing.sm,
  },
  editLine: { ...Type.micro(), color: Colors.inkSoft, marginTop: 6 },
  editLink: { color: Colors.accent },
  infoPillWrap: { alignItems: 'center', marginTop: Spacing.md, paddingHorizontal: Spacing.sm },
  infoPill: { ...Type.micro(), color: Colors.inkSoft, textAlign: 'center', maxWidth: 320 },
  error: { ...Type.micro(), color: Colors.warning, textAlign: 'center', marginTop: Spacing.sm },
  footer: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Platform.OS === 'ios' ? Spacing.md : Spacing.sm,
  },
  primaryCta: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: Colors.ink,
    paddingVertical: 16,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  primaryAlpha: {
    color: Colors.accent,
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 22,
  },
  primaryCtaText: { ...Type.label(), fontSize: 16, color: Colors.surface },
  disabled: { opacity: 0.4 },
});
