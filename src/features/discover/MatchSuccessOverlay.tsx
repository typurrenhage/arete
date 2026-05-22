import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { Match, User } from '@/src/models/types';

interface Props {
  match: Match;
  allUsers: User[];
  currentUserID: string;
  onDismiss: () => void;
}

export function MatchSuccessOverlay({ match, allUsers, currentUserID, onDismiss }: Props) {
  const router = useRouter();
  const partnerID = match.userIDs.find((id) => id !== currentUserID);
  const partner = allUsers.find((u) => u.id === partnerID);
  const me = allUsers.find((u) => u.id === currentUserID);

  if (!partner) {
    // Defensive: render nothing rather than a broken overlay.
    return null;
  }

  const myTags = new Set(me?.tags ?? []);
  const sharedTags = partner.tags.filter((t) => myTags.has(t));
  const weeklyCount = me?.weeklyMatchCount ?? 0;
  const total = MatchingConfig.weeklyLimit;

  const startConversation = () => {
    onDismiss();
    router.push(`/chat/${match.conversationID}` as never);
  };

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.iconDisk}>
            <Check color={Colors.surface} size={32} strokeWidth={2} />
          </View>

          <Text style={styles.headline}>You connected.</Text>
          <Text style={styles.subline} numberOfLines={2}>
            You and {partner.name} both chose to connect.
          </Text>

          {sharedTags.length > 0 && (
            <View style={styles.commonBlock}>
              <Text style={styles.commonLabel}>IN COMMON</Text>
              <FlowWrap spacing={6}>
                {sharedTags.map((t) => (
                  <TagChip key={t} tag={t} shared />
                ))}
              </FlowWrap>
            </View>
          )}

          <View style={styles.capPill}>
            <Text style={styles.capPillText}>
              <Text style={styles.capPillCount}>{weeklyCount}</Text>
              <Text> of {total} connections this week. Resets Wed.</Text>
            </Text>
          </View>

          <Pressable style={styles.primaryCta} onPress={startConversation}>
            <Text style={styles.primaryCtaText}>Start the conversation</Text>
          </Pressable>

          <Pressable onPress={onDismiss} hitSlop={8}>
            <Text style={styles.secondaryCta}>Keep discovering</Text>
          </Pressable>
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
  sheet: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconDisk: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  headline: {
    ...Type.headline(28),
    color: Colors.ink,
    textAlign: 'center',
  },
  subline: {
    ...Type.body(16),
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: -Spacing.xs / 2,
    maxWidth: 280,
  },
  commonBlock: {
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  commonLabel: {
    ...Type.micro(),
    color: Colors.inkSoft,
    letterSpacing: 1,
  },
  capPill: {
    backgroundColor: Colors.surface2,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: Spacing.xs,
  },
  capPillText: {
    ...Type.body(14),
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  capPillCount: {
    color: Colors.accent,
    fontWeight: '700',
  },
  primaryCta: {
    width: '100%',
    backgroundColor: Colors.ink,
    paddingVertical: 16,
    borderRadius: Radius.button,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  primaryCtaText: {
    ...Type.label(),
    fontSize: 16,
    color: Colors.surface,
  },
  secondaryCta: {
    ...Type.body(14),
    color: Colors.ink,
    textDecorationLine: 'underline',
    marginTop: Spacing.xs,
  },
});
