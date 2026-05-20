import type { Conversation, Message } from '@/src/models/types';
import type { MessagingService } from './types';
import { supabase } from './supabase';

export class SupabaseMessaging implements MessagingService {
  async fetchConversations(userID: string): Promise<Conversation[]> {
    // Conversations the user is part of, joined via matches.
    const { data, error } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id, conversation_id, conversations(*)')
      .or(`user_a_id.eq.${userID},user_b_id.eq.${userID}`);
    if (error) throw error;
    if (!data) return [];

    return data
      .map((row: any): Conversation | null => {
        const c = row.conversations;
        if (!c) return null;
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
