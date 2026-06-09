import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { Conversation, Match, Message, Reaction } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export function useChat(conversationID: string) {
  const { messaging, matching, currentUser } = useServices();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [match, setMatch] = useState<Match | null>(null);
  const [matchCreatedAt, setMatchCreatedAt] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!currentUser) return;
    messaging.fetchConversations(currentUser.id).then((all) => {
      const conv = all.find((c) => c.id === conversationID) ?? null;
      setConversation(conv);
    });
    messaging.fetchMessages(conversationID).then(setMessages);
    messaging.fetchMatchCreatedAt(conversationID).then(setMatchCreatedAt);
    matching.fetchMatchByConversation(conversationID).then(setMatch);
  }, [conversationID, currentUser, messaging, matching]);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = messaging.subscribeToMessages(conversationID, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
    return unsub;
  }, [conversationID, currentUser, messaging]);

  useEffect(() => {
    if (!currentUser) return;
    const refetch = () => messaging.fetchReactions(conversationID).then(setReactions);
    refetch();
    const unsub = messaging.subscribeToReactions(conversationID, refetch);
    return unsub;
  }, [conversationID, currentUser, messaging]);

  const send = async (text?: string) => {
    if (!currentUser || sendingRef.current) return;
    const content = (text ?? input).trim();
    if (!content) return;
    sendingRef.current = true;
    setInput('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const msg = await messaging.sendMessage(content, conversationID, currentUser.id);
    setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
    sendingRef.current = false;
  };

  const toggleReaction = async (messageID: string, emoji: string) => {
    if (!currentUser) return;
    const mine = reactions.find((r) => r.messageID === messageID && r.userID === currentUser.id);
    if (mine && mine.emoji === emoji) {
      setReactions((prev) =>
        prev.filter((r) => !(r.messageID === messageID && r.userID === currentUser.id)),
      );
      await messaging.clearReaction(messageID, currentUser.id);
    } else {
      setReactions((prev) => [
        ...prev.filter((r) => !(r.messageID === messageID && r.userID === currentUser.id)),
        { messageID, userID: currentUser.id, emoji },
      ]);
      await messaging.setReaction(messageID, conversationID, currentUser.id, emoji);
    }
  };

  const showPrompts = messages.filter((m) => !m.isPrompt).length === 0;
  const prompts = conversation?.assignedPrompts ?? [];

  // Unlock-answer accessors keyed by the current user.
  const myUnlockAnswer = currentUser ? (match?.unlockAnswers[currentUser.id] ?? null) : null;
  const partnerID = currentUser ? match?.userIDs.find((u) => u !== currentUser.id) ?? null : null;
  const theirUnlockAnswer = partnerID ? (match?.unlockAnswers[partnerID] ?? null) : null;

  return {
    conversation,
    messages,
    input,
    setInput,
    send,
    showPrompts,
    prompts,
    matchCreatedAt,
    match,
    myUnlockAnswer,
    theirUnlockAnswer,
    reactions,
    toggleReaction,
  };
}
