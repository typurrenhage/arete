import type { Conversation, Message } from '@/src/models/types';
import type { MessagingService } from './types';
import { seedConversations, seedMessages } from './mockData';

export class MockMessaging implements MessagingService {
  private conversations: Conversation[];
  private messages: Map<string, Message[]>;

  constructor(
    conversations: Conversation[] = seedConversations,
    messages: Record<string, Message[]> = seedMessages,
  ) {
    this.conversations = [...conversations];
    this.messages = new Map(Object.entries(messages).map(([k, v]) => [k, [...v]]));
  }

  async fetchConversations(userID: string): Promise<Conversation[]> {
    return this.conversations
      .filter((c) => c.participantIDs.includes(userID))
      .sort((a, b) => b.lastMessageTimestamp - a.lastMessageTimestamp);
  }

  async fetchMessages(conversationID: string): Promise<Message[]> {
    const msgs = this.messages.get(conversationID) ?? [];
    return [...msgs].sort((a, b) => a.timestamp - b.timestamp);
  }

  async sendMessage(text: string, conversationID: string, senderID: string): Promise<Message> {
    const msg: Message = {
      id: `msg_${Math.random().toString(36).slice(2, 10)}`,
      senderID,
      text,
      timestamp: Date.now(),
      isPrompt: false,
    };
    if (!this.messages.has(conversationID)) this.messages.set(conversationID, []);
    this.messages.get(conversationID)!.push(msg);

    const idx = this.conversations.findIndex((c) => c.id === conversationID);
    if (idx >= 0) {
      this.conversations[idx] = {
        ...this.conversations[idx],
        lastMessage: text,
        lastMessageTimestamp: Date.now(),
      };
    }
    return msg;
  }

  addConversation(conversation: Conversation): void {
    if (this.conversations.some((c) => c.id === conversation.id)) return;
    this.conversations.unshift(conversation);
  }
}
