import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { ConversationRow } from '@/src/features/conversations/ConversationRow';
import { IntroductionCard } from '@/src/features/introductions/IntroductionCard';
import type { Conversation, Introduction } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { supabase } from '@/src/services/supabase';

const COOLING_MS = 5 * 24 * 60 * 60 * 1000;

export default function Connections() {
  const router = useRouter();
  const { messaging, matching, currentUser, allUsers, refreshAllUsers, refreshUnseenMatches } = useServices();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [intros, setIntros] = useState<Introduction[]>([]);
  const [loaded, setLoaded] = useState(false);

  const currentUserId = currentUser?.id;

  const load = useCallback(async () => {
    if (!currentUserId) return;
    const c = await messaging.fetchConversations(currentUserId);
    setConvs(c);
    setLoaded(true);
  }, [messaging, currentUserId]);

  const loadIntros = useCallback(async () => {
    if (!currentUserId) return;
    const i = await matching.fetchIncomingIntroductions(currentUserId);
    setIntros(i);
  }, [matching, currentUserId]);

  const onAcceptIntro = async (introID: string) => {
    const convID = await matching.acceptIntroduction(introID);
    await loadIntros();
    if (convID) {
      await refreshUnseenMatches();
      await load();
    }
  };

  const onPassIntro = async (introID: string) => {
    await matching.declineIntroduction(introID);
    await loadIntros();
  };

  // Keep latest handlers in refs so the realtime subscription doesn't tear down/rebuild
  // every time `load` or `refreshAllUsers` change identity.
  const loadRef = useRef(load);
  const refreshAllUsersRef = useRef(refreshAllUsers);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);
  useEffect(() => {
    refreshAllUsersRef.current = refreshAllUsers;
  }, [refreshAllUsers]);

  // Refetch when the tab gains focus.
  useFocusEffect(
    useCallback(() => {
      load();
      loadIntros();
    }, [load, loadIntros]),
  );

  // Realtime: listen for new matches involving the current user. RLS ensures we only
  // receive insert events for matches we're allowed to read (where we're user_a or user_b).
  // Refetch when one arrives so the new chat shows up live without needing to navigate.
  // Dep on `currentUserId` only — handlers are called via refs to keep the subscription stable.
  useEffect(() => {
    if (!currentUserId) return;
    const channel = supabase
      .channel(`matches-listen:${currentUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'matches' },
        () => {
          loadRef.current();
          refreshAllUsersRef.current();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.root}>
      <Text style={styles.title}>Friends</Text>
      {convs.length > 0 && (
        <Text style={styles.subtitle}>
          {convs.length} {convs.length === 1 ? 'connection' : 'connections'} · tend the ones that matter
        </Text>
      )}
      {intros.length > 0 && (
        <View style={styles.introSection}>
          {intros.map((intro) => {
            const other = allUsers.find((u) => u.id === intro.otherInviteeID);
            const introducer = allUsers.find((u) => u.id === intro.introducerID);
            if (!other) return null;
            return (
              <IntroductionCard
                key={intro.id}
                introducerName={introducer?.name ?? 'A connection'}
                other={other}
                note={intro.note}
                onAccept={() => onAcceptIntro(intro.id)}
                onPass={() => onPassIntro(intro.id)}
              />
            );
          })}
        </View>
      )}
      {loaded && convs.length === 0 && intros.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No friends yet</Text>
          <Text style={styles.emptySub}>Start swiping to find your people.</Text>
        </View>
      ) : (
        <FlatList
          data={[...convs].sort((a, b) => {
            const aTurn = a.lastMessage === '' || a.lastMessageSenderID !== currentUser.id;
            const bTurn = b.lastMessage === '' || b.lastMessageSenderID !== currentUser.id;
            if (aTurn !== bTurn) return aTurn ? -1 : 1;
            return b.lastMessageTimestamp - a.lastMessageTimestamp;
          })}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const partnerID = item.participantIDs.find((id) => id !== currentUser.id);
            const partner = allUsers.find((u) => u.id === partnerID);
            if (!partner) return null;
            const isNew = item.lastMessage === '';
            const yourTurn = isNew || item.lastMessageSenderID !== currentUser.id;
            const cooling = !isNew && Date.now() - item.lastMessageTimestamp > COOLING_MS;
            return (
              <Pressable onPress={() => router.push(`/chat/${item.id}`)}>
                <ConversationRow
                  conversation={item}
                  partner={partner}
                  yourTurn={yourTurn}
                  isNew={isNew}
                  cooling={cooling}
                />
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  title: { ...Type.headline(32), color: Colors.ink, marginTop: Spacing.sm, marginBottom: Spacing.sm },
  subtitle: { ...Type.body(13), color: Colors.inkSoft, marginBottom: Spacing.sm },
  introSection: { gap: 8, marginBottom: Spacing.sm },
  list: { paddingBottom: Spacing.lg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyTitle: { ...Type.headline(22), color: Colors.ink },
  emptySub: { ...Type.body(), color: Colors.inkSoft },
});
