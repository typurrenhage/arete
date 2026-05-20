import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useChat } from '@/src/features/conversations/useChat';
import type { Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, allUsers } = useServices();
  const chat = useChat(id);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    if (chat.messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
  }, [chat.messages.length]);

  if (!currentUser) return null;

  const partnerID = chat.conversation?.participantIDs.find((p) => p !== currentUser.id);
  const partner = allUsers.find((u) => u.id === partnerID);

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle: () =>
            partner ? (
              <Pressable
                onPress={() => router.push(`/profile/${partner.id}` as never)}
                style={styles.headerTitle}>
                <Avatar name={partner.name} size={32} imageURL={partner.profileImageURLs[0] ?? null} />
                <Text style={styles.headerTitleText}>{partner.name}</Text>
              </Pressable>
            ) : (
              <Text style={styles.headerTitleText}>Chat</Text>
            ),
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={listRef}
          data={chat.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <MessageBubble msg={item} isMe={item.senderID === currentUser.id} />}
        />
        {chat.showPrompts && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prompts}>
            {chat.prompts.map((p) => (
              <Pressable key={p} onPress={() => chat.setInput(p)}>
                <View style={styles.promptChip}>
                  <Text style={styles.promptText} numberOfLines={2}>
                    {p}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <View style={styles.inputRow}>
          <TextInput
            value={chat.input}
            onChangeText={chat.setInput}
            placeholder="Message…"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={() => chat.send()}
            disabled={chat.input.trim().length === 0}
            style={styles.sendBtn}>
            <Text style={[styles.sendIcon, chat.input.trim().length === 0 && { color: Colors.textSecondary }]}>
              ↑
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MessageBubble({ msg, isMe }: { msg: Message; isMe: boolean }) {
  return (
    <View style={[styles.bubbleRow, isMe ? styles.alignRight : styles.alignLeft]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
        <Text style={styles.bubbleText}>{msg.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  list: { padding: Spacing.sm, gap: Spacing.xs },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  alignRight: { justifyContent: 'flex-end' },
  alignLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '75%', paddingHorizontal: Spacing.sm, paddingVertical: 10, borderRadius: 16 },
  bubbleMe: { backgroundColor: Colors.accent },
  bubbleThem: { backgroundColor: Colors.surface },
  bubbleText: { ...Type.body(), color: Colors.textPrimary },
  prompts: { padding: Spacing.xs, gap: Spacing.xs },
  promptChip: {
    backgroundColor: 'rgba(108, 99, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.chip,
    maxWidth: 220,
  },
  promptText: { ...Type.micro(), color: Colors.accent },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    color: Colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Type.body(),
  },
  sendBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: Colors.accent, fontSize: 28, fontWeight: '700' },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitleText: { ...Type.label(), color: Colors.textPrimary, fontSize: 17 },
});
