import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { Conversation, User } from '@/src/models/types';
import { timeAgo } from '@/src/utils/time';

interface Props {
  conversation: Conversation;
  partner: User;
  /** True when the next move is the current user's (partner messaged last, or no messages yet). */
  yourTurn: boolean;
  /** True when there are no messages yet. */
  isNew: boolean;
  /** True when the last message is older than the cooling threshold. */
  cooling: boolean;
}

export function ConversationRow({ conversation, partner, yourTurn, isNew, cooling }: Props) {
  return (
    <View style={[styles.row, cooling && styles.rowCooling]}>
      <Avatar name={partner.name} size={50} imageURL={partner.profileImageURLs[0] ?? null} />
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{partner.name}</Text>
          {yourTurn && !isNew && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Your turn</Text>
            </View>
          )}
        </View>
        <Text style={[styles.last, cooling && styles.lastCooling]} numberOfLines={1}>
          {isNew ? 'Say hello!' : conversation.lastMessage}
        </Text>
      </View>
      {!isNew && <Text style={styles.time}>{timeAgo(conversation.lastMessageTimestamp)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 10, paddingHorizontal: Spacing.sm, backgroundColor: Colors.surface, borderRadius: 12, marginBottom: 8 },
  rowCooling: { opacity: 0.6 },
  text: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { ...Type.label(), color: Colors.ink },
  badge: { backgroundColor: Colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { ...Type.micro(), color: Colors.surface, fontWeight: '700' },
  last: { ...Type.body(14), color: Colors.inkSoft, marginTop: 2 },
  lastCooling: { fontStyle: 'italic' },
  time: { ...Type.micro(), color: Colors.inkSoft },
});
