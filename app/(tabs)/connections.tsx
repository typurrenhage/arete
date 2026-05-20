import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { ConversationRow } from '@/src/features/conversations/ConversationRow';
import type { Conversation } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { supabase } from '@/src/services/supabase';

export default function Connections() {
  const router = useRouter();
  const { messaging, currentUser, allUsers, refreshAllUsers } = useServices();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!currentUser) return;
    const c = await messaging.fetchConversations(currentUser.id);
    setConvs(c);
    setLoaded(true);
  }, [messaging, currentUser]);

  // Refetch when the tab gains focus.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Realtime: listen for new matches involving the current user. RLS ensures we only
  // receive insert events for matches we're allowed to read (where we're user_a or user_b).
  // Refetch when one arrives so the new chat shows up live without needing to navigate.
  useEffect(() => {
    if (!currentUser) return;
    const channel = supabase
      .channel(`matches-listen:${currentUser.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'matches' },
        () => {
          load();
          // The partner is a real user whose profile we may not have cached; refresh the
          // global user list so ConversationRow can find them.
          refreshAllUsers();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser, load, refreshAllUsers]);

  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.root}>
      <Text style={styles.title}>Connections</Text>
      {loaded && convs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>💬</Text>
          <Text style={styles.emptyTitle}>No connections yet</Text>
          <Text style={styles.emptySub}>Start swiping to find your people.</Text>
        </View>
      ) : (
        <FlatList
          data={convs}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const partnerID = item.participantIDs.find((id) => id !== currentUser.id);
            const partner = allUsers.find((u) => u.id === partnerID);
            if (!partner) return null;
            return (
              <Pressable onPress={() => router.push(`/chat/${item.id}`)}>
                <ConversationRow conversation={item} partner={partner} />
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
  title: { ...Type.headline(32), color: Colors.textPrimary, marginTop: Spacing.sm, marginBottom: Spacing.sm },
  list: { paddingBottom: Spacing.lg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyIcon: { fontSize: 60 },
  emptyTitle: { ...Type.headline(22), color: Colors.textPrimary },
  emptySub: { ...Type.body(), color: Colors.textSecondary },
});
