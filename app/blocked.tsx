import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function BlockedUsers() {
  const router = useRouter();
  const { moderation } = useServices();
  const [blocked, setBlocked] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [unblockingID, setUnblockingID] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await moderation.fetchMyBlocks();
      setBlocked(list);
    } catch (e: any) {
      Alert.alert('Could not load blocked users', e?.message ?? 'Try again.');
    } finally {
      setLoading(false);
    }
  }, [moderation]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmUnblock = (user: User) => {
    Alert.alert(
      `Unblock ${user.name}?`,
      'They may appear in your deck again, and they’ll be able to see your profile.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unblock',
          onPress: async () => {
            setUnblockingID(user.id);
            try {
              await moderation.unblockUser(user.id);
              setBlocked((prev) => prev.filter((u) => u.id !== user.id));
            } catch (e: any) {
              Alert.alert('Could not unblock', e?.message ?? 'Try again.');
            } finally {
              setUnblockingID(null);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.root}>
      <Stack.Screen options={{ title: 'Blocked users' }} />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      ) : blocked.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No blocked users</Text>
          <Text style={styles.emptySub}>Anyone you block will appear here.</Text>
        </View>
      ) : (
        <FlatList
          data={blocked}
          keyExtractor={(u) => u.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable
                onPress={() => router.push(`/profile/${item.id}` as never)}
                style={styles.identity}>
                <Avatar
                  name={item.name}
                  size={44}
                  imageURL={item.profileImageURLs[0] ?? null}
                />
                <Text style={styles.name}>{item.name}</Text>
              </Pressable>
              {unblockingID === item.id ? (
                <ActivityIndicator color={Colors.accent} />
              ) : (
                <Pressable onPress={() => confirmUnblock(item)} style={styles.unblockBtn}>
                  <Text style={styles.unblockText}>Unblock</Text>
                </Pressable>
              )}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.xs },
  emptyTitle: { ...Type.headline(22), color: Colors.textPrimary },
  emptySub: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  list: { padding: Spacing.sm, gap: Spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: Spacing.sm,
    gap: Spacing.sm,
  },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { ...Type.label(), color: Colors.textPrimary, fontSize: 16 },
  unblockBtn: {
    borderWidth: 1.5,
    borderColor: Colors.accent,
    borderRadius: Radius.button,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  unblockText: { ...Type.label(), color: Colors.accent },
});
