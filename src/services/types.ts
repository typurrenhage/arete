import type { Conversation, Match, Message, User } from '@/src/models/types';

export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): void;
}

export interface MatchingService {
  fetchCandidates(forUser: User): Promise<User[]>;
  // Returns a Match if mutual, null otherwise. Increments the current user's weeklyMatchCount.
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;
  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;
}

export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  addConversation(conversation: Conversation): void;
}
