import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { Conversation, Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export function useChat(conversationID: string) {
  const { messaging, currentUser } = useServices();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [matchCreatedAt, setMatchCreatedAt] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!currentUser) return;
    messaging.fetchConversations(currentUser.id).then((all) => {
      const conv = all.find((c) => c.id === conversationID) ?? null;
      setConversation(conv);
    });
    messaging.fetchMessages(conversationID).then(setMessages);
    messaging.fetchMatchCreatedAt(conversationID).then(setMatchCreatedAt);
  }, [conversationID, currentUser, messaging]);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = messaging.subscribeToMessages(conversationID, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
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

  const showPrompts = messages.filter((m) => !m.isPrompt).length === 0;
  const prompts = conversation?.assignedPrompts ?? [];

  return { conversation, messages, input, setInput, send, showPrompts, prompts, matchCreatedAt };
}
