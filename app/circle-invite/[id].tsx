import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function CircleInviteScreen() {
  // `id` is the circle id.
  const { id } = useLocalSearchParams<{ id: string }>();
  const { circles, matching, allUsers, currentUser } = useServices();
  const [connectionIDs, setConnectionIDs] = useState<string[] | null>(null);
  const [memberIDs, setMemberIDs] = useState<string[]>([]);
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    matching.fetchMyConnectionIDs(currentUser.id).then(setConnectionIDs).catch(() => setConnectionIDs([]));
    circles.fetchMemberIDs(id).then(setMemberIDs).catch(() => {});
  }, [currentUser, matching, circles, id]);

  const candidates = useMemo(() => {
    if (!connectionIDs) return [];
    const members = new Set(memberIDs);
    return connectionIDs
      .filter((cid) => !members.has(cid))
      .map((cid) => allUsers.find((u) => u.id === cid))
      .filter((u): u is User => !!u);
  }, [connectionIDs, memberIDs, allUsers]);

  const onInvite = async (userID: string) => {
    setBusy(userID);
    try {
      await circles.inviteToCircle(id, userID);
      setInvited((prev) => new Set(prev).add(userID));
    } catch (e: any) {
      Alert.alert('Could not invite', e?.message ?? 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Invite to circle' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.intro}>Invite your connections. They join only if they accept.</Text>
        {connectionIDs === null ? (
          <ActivityIndicator color={Colors.accent} />
        ) : candidates.length === 0 ? (
          <Text style={styles.empty}>No connections left to invite.</Text>
        ) : (
          candidates.map((c) => {
            const done = invited.has(c.id);
            return (
              <View key={c.id} style={styles.row}>
                <Avatar name={c.name} size={40} imageURL={c.profileImageURLs[0] ?? null} />
                <Text style={styles.name}>{c.name}</Text>
                {done ? (
                  <Text style={styles.invited}>Invited</Text>
                ) : (
                  <Pressable
                    style={styles.inviteBtn}
                    onPress={() => onInvite(c.id)}
                    disabled={busy === c.id}>
                    <Text style={styles.inviteBtnText}>{busy === c.id ? '…' : 'Invite'}</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: Spacing.xs },
  intro: { ...Type.body(14), color: Colors.inkSoft, marginBottom: Spacing.xs },
  empty: { ...Type.body(), color: Colors.inkSoft, marginTop: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: 12,
  },
  name: { ...Type.label(), color: Colors.ink, flex: 1 },
  inviteBtn: { backgroundColor: Colors.ink, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: 999 },
  inviteBtnText: { ...Type.label(), fontSize: 13, color: Colors.surface },
  invited: { ...Type.label(), fontSize: 13, color: Colors.inkSoft },
});
