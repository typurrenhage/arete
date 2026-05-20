import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { IntentCategoryIcons, IntentCategoryLabels } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { supabase } from '@/src/services/supabase';

export default function Profile() {
  const router = useRouter();
  const { auth, currentUser, setCurrentUser } = useServices();
  const [deleting, setDeleting] = useState(false);
  if (!currentUser) return null;

  const confirmSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in any time with the same email.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    router.replace('/');
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your profile, photos, swipes, matches, and conversations. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete forever', style: 'destructive', onPress: deleteAccount },
      ],
    );
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await auth.deleteAccount();
      setCurrentUser(null);
      router.replace('/');
    } catch (e: any) {
      setDeleting(false);
      Alert.alert('Could not delete account', e?.message ?? 'Try again.');
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => router.push('/edit-profile' as never)}>
            <Text style={styles.editLink}>Edit</Text>
          </Pressable>
        </View>
        <Avatar name={currentUser.name} size={100} imageURL={currentUser.profileImageURLs[0] ?? null} />
        <Text style={styles.name}>{currentUser.name}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {IntentCategoryIcons[currentUser.intentCategory]} {IntentCategoryLabels[currentUser.intentCategory]}
          </Text>
        </View>
        <Text style={styles.bio}>{currentUser.bio}</Text>
        <FlowWrap>
          {currentUser.tags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </FlowWrap>
        <View style={styles.stats}>
          <Stat label="Matches" value={String(currentUser.matchedUserIDs.length)} />
          <Stat label="This week" value={`${currentUser.weeklyMatchCount}/3`} />
        </View>
        <View style={styles.footer}>
          <PrimaryButton
            title="Blocked users"
            onPress={() => router.push('/blocked' as never)}
            variant="outlined"
          />
          <PrimaryButton title="Sign out" onPress={confirmSignOut} variant="outlined" />
          {deleting ? (
            <ActivityIndicator color={Colors.accentSecondary} />
          ) : (
            <Pressable onPress={confirmDelete} hitSlop={8}>
              <Text style={styles.deleteLink}>Delete account</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, alignItems: 'center', gap: Spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: Spacing.xs },
  editLink: { ...Type.label(), color: Colors.accent },
  name: { ...Type.headline(28), color: Colors.textPrimary, marginTop: Spacing.sm },
  badge: { backgroundColor: 'rgba(108, 99, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.chip },
  badgeText: { ...Type.micro(), color: Colors.accent },
  bio: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.md },
  stat: { alignItems: 'center', gap: 4 },
  statValue: { ...Type.headline(22), color: Colors.textPrimary },
  statLabel: { ...Type.micro(), color: Colors.textSecondary },
  footer: { width: '100%', marginTop: Spacing.lg, gap: Spacing.md, alignItems: 'center' },
  deleteLink: { ...Type.micro(), color: Colors.accentSecondary, textDecorationLine: 'underline' },
});
