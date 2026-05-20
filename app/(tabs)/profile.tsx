import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  const { currentUser, setCurrentUser } = useServices();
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

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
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
        <View style={styles.signOutWrap}>
          <PrimaryButton title="Sign out" onPress={confirmSignOut} variant="outlined" />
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
  name: { ...Type.headline(28), color: Colors.textPrimary, marginTop: Spacing.sm },
  badge: { backgroundColor: 'rgba(108, 99, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.chip },
  badgeText: { ...Type.micro(), color: Colors.accent },
  bio: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.md },
  stat: { alignItems: 'center', gap: 4 },
  statValue: { ...Type.headline(22), color: Colors.textPrimary },
  statLabel: { ...Type.micro(), color: Colors.textSecondary },
  signOutWrap: { width: '100%', marginTop: Spacing.lg },
});
