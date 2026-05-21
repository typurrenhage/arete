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
  const me = allUsers.find((u) => u.id === currentUserID);

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {partner && (
            <>
              <View style={styles.avatarRow}>
                <Avatar
                  name={me?.name ?? 'You'}
                  size={88}
                  imageURL={me?.profileImageURLs[0] ?? null}
                />
                <Avatar
                  name={partner.name}
                  size={88}
                  imageURL={partner.profileImageURLs[0] ?? null}
                />
              </View>
              <Text style={styles.headline}>You and {partner.name}.</Text>
            </>
          )}
          <View style={{ height: Spacing.sm }} />
          <PrimaryButton title="Say hello" onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  sheet: { width: '100%', gap: Spacing.sm, alignItems: 'center' },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  headline: { ...Type.headline(28), color: Colors.ink, textAlign: 'center', marginTop: Spacing.sm },
});
