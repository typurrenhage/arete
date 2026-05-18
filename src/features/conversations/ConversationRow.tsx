import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { Conversation, User } from '@/src/models/types';
import { timeAgo } from '@/src/utils/time';

interface Props {
  conversation: Conversation;
  partner: User;
}

export function ConversationRow({ conversation, partner }: Props) {
  return (
    <View style={styles.row}>
      <Avatar name={partner.name} size={50} imageURL={partner.profileImageURLs[0] ?? null} />
      <View style={styles.text}>
        <Text style={styles.name}>{partner.name}</Text>
        <Text style={styles.last} numberOfLines={1}>
          {conversation.lastMessage || 'Say hello!'}
        </Text>
      </View>
      <Text style={styles.time}>{timeAgo(conversation.lastMessageTimestamp)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 10, paddingHorizontal: Spacing.sm, backgroundColor: Colors.surface, borderRadius: 12, marginBottom: 8 },
  text: { flex: 1 },
  name: { ...Type.label(), color: Colors.textPrimary },
  last: { ...Type.body(14), color: Colors.textSecondary, marginTop: 2 },
  time: { ...Type.micro(), color: Colors.textSecondary },
});
