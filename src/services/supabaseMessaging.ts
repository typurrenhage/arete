import type { Conversation, Message } from '@/src/models/types';
import type { MessagingService } from './types';
import { supabase } from './supabase';

export class SupabaseMessaging implements MessagingService {
  async fetchConversations(userID: string): Promise<Conversation[]> {
    const [matchesRes, blocksRes] = await Promise.all([
      supabase
        .from('matches')
        .select('user_a_id, user_b_id, conversation_id, conversations(*)')
        .or(`user_a_id.eq.${userID},user_b_id.eq.${userID}`),
      supabase.from('blocks').select('blocker_id, blocked_id'),
    ]);

    if (matchesRes.error) throw matchesRes.error;
    if (blocksRes.error) throw blocksRes.error;

    const blockedIDs = new Set<string>();
    for (const row of blocksRes.data ?? []) {
      if (row.blocker_id === userID) blockedIDs.add(row.blocked_id);
      if (row.blocked_id === userID) blockedIDs.add(row.blocker_id);
    }

    return (matchesRes.data ?? [])
      .map((row: any): Conversation | null => {
        const c = row.conversations;
        if (!c) return null;
        const partnerID = row.user_a_id === userID ? row.user_b_id : row.user_a_id;
        if (blockedIDs.has(partnerID)) return null;
        return {
          id: c.id,
          participantIDs: [row.user_a_id, row.user_b_id],
          lastMessage: c.last_message ?? '',
          lastMessageTimestamp: new Date(c.last_message_timestamp).getTime(),
          assignedPrompts: c.assigned_prompts ?? [],
        };
      })
      .filter((c): c is Conversation => c !== null)
      .sort((a, b) => b.lastMessageTimestamp - a.lastMessageTimestamp);
  }

  async fetchMessages(conversationID: string): Promise<Message[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationID)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToMessage);
  }

  async sendMessage(text: string, conversationID: string, senderID: string): Promise<Message> {
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationID, sender_id: senderID, text })
      .select()
      .single();
    if (error) throw error;
    return rowToMessage(data);
  }

  subscribeToMessages(
    conversationID: string,
    onMessage: (m: Message) => void,
  ): () => void {
    const channel = supabase
      .channel(`messages:${conversationID}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationID}`,
        },
        (payload) => {
          onMessage(rowToMessage(payload.new));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  async fetchMatchCreatedAt(conversationID: string): Promise<number | null> {
    const { data, error } = await supabase
      .from('matches')
      .select('created_at')
      .eq('conversation_id', conversationID)
      .maybeSingle();
    if (error) throw error;
    if (!data?.created_at) return null;
    return new Date(data.created_at).getTime();
  }
}

function rowToMessage(row: any): Message {
  return {
    id: row.id,
    senderID: row.sender_id,
    text: row.text,
    timestamp: new Date(row.created_at).getTime(),
    isPrompt: false,
  };
}
