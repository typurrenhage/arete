import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import type { User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { rowToUser } from '@/src/services/supabaseAuth';
import { supabase } from '@/src/services/supabase';

export default function PublicProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { allUsers } = useServices();
  const [user, setUser] = useState<User | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    // Try the cached profiles list first — usually a hit since allUsers is refreshed on
    // sign-in and on each new match.
    const cached = allUsers.find((u) => u.id === id);
    if (cached) {
      setUser(cached);
      return;
    }
    // Fall back to a direct DB lookup so deep links to a profile still work.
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

  return (
    <SafeAreaView style={styles.root}>
      <Stack.Screen options={{ title: user.name }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <DiscoverCard user={user} />
        {user.intent.length > 0 && (
          <>
            <Text style={styles.section}>Looking for</Text>
            <Text style={styles.body}>{user.intent}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: Spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  title: { ...Type.headline(22), color: Colors.textPrimary },
  sub: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  section: { ...Type.label(), color: Colors.textSecondary, marginTop: Spacing.sm },
  body: { ...Type.body(), color: Colors.textPrimary },
});
