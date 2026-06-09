import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { FeatureFlags } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ChatContextCard } from '@/src/features/conversations/ChatContextCard';
import { MeetNudge } from '@/src/features/conversations/MeetNudge';
import { ConversationPromptCard } from '@/src/features/conversations/ConversationPromptCard';
import { ReactionBar } from '@/src/features/conversations/ReactionBar';
import { MeetCard } from '@/src/features/conversations/MeetCard';
import { useChat } from '@/src/features/conversations/useChat';
import type { Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, allUsers, standingQuestion } = useServices();
  const chat = useChat(id);
  const listRef = useRef<FlatList<Message>>(null);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [reactingTo, setReactingTo] = useState<string | null>(null);

  useEffect(() => {
    if (chat.messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
  }, [chat.messages.length]);

  if (!currentUser) return null;

  // Gating: if the match has loaded but the current user has no unlock answer,
  // route them to the unlock prompt for this match first.
  if (chat.match && chat.myUnlockAnswer == null) {
    return <Redirect href={`/match/${chat.match.id}/unlock` as never} />;
  }

  const partnerID = chat.conversation?.participantIDs.find((p) => p !== currentUser.id);
  const partner = allUsers.find((u) => u.id === partnerID);

  const matchAgeMs =
    chat.matchCreatedAt != null ? Date.now() - chat.matchCreatedAt : null;
  const showNudge =
    FeatureFlags.SHOW_MEET_NUDGE &&
    !nudgeDismissed &&
    matchAgeMs != null &&
    matchAgeMs >= THREE_DAYS_MS;

  const showContextCard =
    chat.myUnlockAnswer != null && chat.theirUnlockAnswer != null && partner != null;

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
          ListHeaderComponent={
            showContextCard ? (
              <ChatContextCard
                myAnswer={chat.myUnlockAnswer ?? ''}
                theirAnswer={chat.theirUnlockAnswer ?? ''}
                theirName={partner!.name}
              />
            ) : null
          }
          renderItem={({ item }) => {
            const myReaction =
              chat.reactions.find((r) => r.messageID === item.id && r.userID === currentUser.id)?.emoji ?? null;
            const partnerReaction =
              chat.reactions.find((r) => r.messageID === item.id && r.userID !== currentUser.id)?.emoji ?? null;
            return (
              <MessageBubble
                msg={item}
                isMe={item.senderID === currentUser.id}
                myReaction={myReaction}
                partnerReaction={partnerReaction}
                barOpen={reactingTo === item.id}
                onLongPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setReactingTo((prev) => (prev === item.id ? null : item.id));
                }}
                onPick={(emoji) => {
                  chat.toggleReaction(item.id, emoji);
                  setReactingTo(null);
                }}
              />
            );
          }}
        />

        {(chat.bothWantMeet || chat.warm) && (
          <View style={styles.promptStack}>
            <MeetCard
              state={chat.bothWantMeet ? 'mutual' : chat.myMeetIntent != null ? 'waiting' : 'available'}
              partnerName={partner?.name ?? 'They'}
              onExpress={chat.expressMeetIntent}
            />
          </View>
        )}

        {standingQuestion && (
          <View style={styles.promptStack}>
            <ConversationPromptCard
              question={standingQuestion.text}
              savedAnswer={currentUser.savedAnswer}
              variant={chat.messages.length === 0 ? 'opener' : 'beat'}
              onUseAnswer={(a) => chat.setInput(a)}
              onWriteAnswer={() =>
                chat.match
                  ? router.push(`/match/${chat.match.id}/unlock` as never)
                  : undefined
              }
            />
          </View>
        )}

        {showNudge && <MeetNudge onDismiss={() => setNudgeDismissed(true)} />}

        <View style={styles.inputRow}>
          <TextInput
            value={chat.input}
            onChangeText={chat.setInput}
            placeholder="Reply…"
            placeholderTextColor={Colors.inkSoft}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={() => chat.send()}
            disabled={chat.input.trim().length === 0}
            style={styles.sendBtn}>
            <Text style={[styles.sendIcon, chat.input.trim().length === 0 && { color: Colors.inkSoft }]}>
              ↑
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MessageBubble({
  msg,
  isMe,
  myReaction,
  partnerReaction,
  barOpen,
  onLongPress,
  onPick,
}: {
  msg: Message;
  isMe: boolean;
  myReaction: string | null;
  partnerReaction: string | null;
  barOpen: boolean;
  onLongPress: () => void;
  onPick: (emoji: string) => void;
}) {
  const reactions = [partnerReaction, myReaction].filter(Boolean) as string[];
  return (
    <View style={[styles.bubbleRow, isMe ? styles.alignRight : styles.alignLeft]}>
      <View style={{ alignItems: isMe ? 'flex-end' : 'flex-start' }}>
        {barOpen && <ReactionBar onPick={onPick} />}
        <Pressable onLongPress={onLongPress} delayLongPress={250}>
          <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
            <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{msg.text}</Text>
          </View>
        </Pressable>
        {reactions.length > 0 && (
          <View style={styles.reactionPill}>
            <Text style={styles.reactionText}>{reactions.join(' ')}</Text>
          </View>
        )}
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
  bubbleText: { ...Type.body(), color: Colors.ink },
  bubbleTextMe: { color: Colors.surface },
  promptStack: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xs,
    gap: Spacing.xs,
  },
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
    color: Colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Type.body(),
  },
  sendBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: Colors.accent, fontSize: 28, fontWeight: '700' },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitleText: { ...Type.label(), color: Colors.ink, fontSize: 17 },
  reactionPill: {
    backgroundColor: Colors.surface,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: -6,
  },
  reactionText: { fontSize: 13 },
});
