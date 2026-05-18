import { Modal, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { Match, User } from '@/src/models/types';

interface Props {
  match: Match;
  allUsers: User[];
  currentUserID: string;
  onDismiss: () => void;
}

export function MatchSuccessOverlay({ match, allUsers, currentUserID, onDismiss }: Props) {
  const partnerID = match.userIDs.find((id) => id !== currentUserID);
  const partner = allUsers.find((u) => u.id === partnerID);

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <Text style={styles.title}>🎉 You matched!</Text>
          {partner && (
            <>
              <View style={styles.avatarRow}>
                <Avatar name="You" size={80} />
                <Text style={styles.heart}>♥</Text>
                <Avatar name={partner.name} size={80} />
              </View>
              <Text style={styles.sub}>You matched with {partner.name}!</Text>
            </>
          )}
          <View style={{ height: Spacing.sm }} />
          <PrimaryButton title="Keep Swiping" onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  content: { width: '100%', gap: Spacing.sm, alignItems: 'center' },
  title: { ...Type.headline(32), color: Colors.textPrimary, textAlign: 'center' },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  heart: { color: Colors.accentSecondary, fontSize: 32 },
  sub: { ...Type.headline(20), color: Colors.textPrimary, textAlign: 'center', marginTop: Spacing.sm },
});
