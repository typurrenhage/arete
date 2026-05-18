import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { ConversationRow } from '@/src/features/conversations/ConversationRow';
import type { Conversation } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function Connections() {
  const router = useRouter();
  const { messaging, currentUser, allUsers } = useServices();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!currentUser) return;
      messaging.fetchConversations(currentUser.id).then((c) => {
        setConvs(c);
        setLoaded(true);
      });
    }, [messaging, currentUser]),
  );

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
