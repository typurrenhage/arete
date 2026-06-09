import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { Circle, CircleInvite } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function Circles() {
  const router = useRouter();
  const { circles, currentUser, allUsers } = useServices();
  const [myCircles, setMyCircles] = useState<Circle[]>([]);
  const [invites, setInvites] = useState<CircleInvite[]>([]);
  const [loaded, setLoaded] = useState(false);
  const uid = currentUser?.id;

  const load = useCallback(async () => {
    if (!uid) return;
    const [c, i] = await Promise.all([
      circles.fetchMyCircles(uid),
      circles.fetchIncomingInvites(uid),
    ]);
    setMyCircles(c);
    setInvites(i);
    setLoaded(true);
  }, [circles, uid]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onAccept = async (inviteID: string) => {
    const cid = await circles.acceptInvite(inviteID);
    await load();
    if (cid) router.push(`/circle/${cid}` as never);
  };
  const onDecline = async (inviteID: string) => {
    await circles.declineInvite(inviteID);
    await load();
  };

  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Circles</Text>
        <Pressable style={styles.createBtn} onPress={() => router.push('/circle/create')} hitSlop={6}>
          <Text style={styles.createText}>+ New</Text>
        </Pressable>
      </View>

      {invites.length > 0 && (
        <View style={styles.invites}>
          {invites.map((inv) => {
            const inviter = allUsers.find((u) => u.id === inv.inviterID);
            return (
              <View key={inv.id} style={styles.inviteCard}>
                <Text style={styles.inviteText}>
                  {inviter?.name ?? 'A connection'} invited you to {inv.circleName}
                </Text>
                <View style={styles.inviteActions}>
                  <Pressable onPress={() => onDecline(inv.id)} hitSlop={6}>
                    <Text style={styles.pass}>Pass</Text>
                  </Pressable>
                  <Pressable style={styles.join} onPress={() => onAccept(inv.id)}>
                    <Text style={styles.joinText}>Join</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {loaded && myCircles.length === 0 && invites.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No circles yet</Text>
          <Text style={styles.emptySub}>Start one and invite a couple of connections.</Text>
        </View>
      ) : (
        <FlatList
          data={myCircles}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable style={styles.circleRow} onPress={() => router.push(`/circle/${item.id}` as never)}>
              <Text style={styles.circleName}>{item.name}</Text>
              {item.topic ? <Text style={styles.circleTopic}>{item.topic}</Text> : null}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.sm, marginBottom: Spacing.sm },
  title: { ...Type.headline(32), color: Colors.ink },
  createBtn: { backgroundColor: Colors.ink, paddingHorizontal: Spacing.sm, paddingVertical: 8, borderRadius: Radius.button },
  createText: { ...Type.label(), fontSize: 13, color: Colors.surface },
  invites: { gap: 8, marginBottom: Spacing.sm },
  inviteCard: { backgroundColor: Colors.surface, borderRadius: Radius.card, borderLeftWidth: 3, borderLeftColor: Colors.accent, padding: Spacing.sm, gap: Spacing.xs },
  inviteText: { ...Type.body(15), color: Colors.ink },
  inviteActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: Spacing.sm },
  pass: { ...Type.label(), fontSize: 13, color: Colors.inkSoft, paddingHorizontal: Spacing.sm, paddingVertical: 8 },
  join: { backgroundColor: Colors.ink, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.button },
  joinText: { ...Type.label(), fontSize: 13, color: Colors.surface },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyTitle: { ...Type.headline(22), color: Colors.ink },
  emptySub: { ...Type.body(), color: Colors.inkSoft, textAlign: 'center' },
  list: { paddingBottom: Spacing.lg },
  circleRow: { backgroundColor: Colors.surface, borderRadius: 12, padding: Spacing.sm, marginBottom: 8, gap: 2 },
  circleName: { ...Type.label(), color: Colors.ink, fontSize: 16 },
  circleTopic: { ...Type.body(14), color: Colors.inkSoft },
});
