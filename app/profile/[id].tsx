import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import type { User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { rowToUser } from '@/src/services/supabaseAuth';
import { supabase } from '@/src/services/supabase';

export default function PublicProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { allUsers, moderation, currentUser, matching } = useServices();
  const [user, setUser] = useState<User | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [connectionIDs, setConnectionIDs] = useState<string[]>([]);

  useEffect(() => {
    if (!id) return;
    const cached = allUsers.find((u) => u.id === id);
    if (cached) {
      setUser(cached);
      return;
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setUser(rowToUser(data));
        else setNotFound(true);
      });
  }, [id, allUsers]);

  useEffect(() => {
    if (!currentUser) return;
    matching.fetchMyConnectionIDs(currentUser.id).then(setConnectionIDs).catch(() => {});
  }, [currentUser, matching]);

  const confirmBlock = () => {
    if (!user) return;
    Alert.alert(
      `Block ${user.name}?`,
      'They will no longer appear in your deck or conversations, and you won’t appear in theirs. Any existing match between you will be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              await moderation.blockUser(user.id);
              router.replace('/(tabs)/connections');
            } catch (e: any) {
              Alert.alert('Could not block', e?.message ?? 'Try again.');
            }
          },
        },
      ],
    );
  };

  const openReport = () => {
    if (!user) return;
    router.push(`/report/${user.id}` as never);
  };

  if (notFound) {
    return (
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Profile' }} />
        <View style={styles.center}>
          <Text style={styles.title}>Profile not available</Text>
          <Text style={styles.sub}>This account may have been deleted.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Profile' }} />
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const isSelf = currentUser?.id === user.id;
  const isConnection = connectionIDs.includes(user.id);

  return (
    <SafeAreaView style={styles.root}>
      <Stack.Screen options={{ title: user.name }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <DiscoverCard user={user} />
        {isConnection && !isSelf && (
          <View style={styles.introAction}>
            <PrimaryButton
              title={`Introduce ${user.name}…`}
              onPress={() => router.push(`/introduce/${user.id}` as never)}
            />
          </View>
        )}
        {!isSelf && (
          <View style={styles.modActions}>
            <PrimaryButton title={`Block ${user.name}`} onPress={confirmBlock} variant="outlined" />
            <Text style={styles.reportLink} onPress={openReport}>
              Report this user
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: Spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  title: { ...Type.headline(22), color: Colors.ink },
  sub: { ...Type.body(), color: Colors.inkSoft, textAlign: 'center' },
  introAction: { marginTop: Spacing.md },
  modActions: { marginTop: Spacing.lg, gap: Spacing.md, alignItems: 'center' },
  reportLink: { ...Type.micro(), color: Colors.warning, textDecorationLine: 'underline' },
});
