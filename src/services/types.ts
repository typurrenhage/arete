import type { Conversation, Match, Message, User } from '@/src/models/types';

export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): Promise<void>;
}

export interface MatchingService {
  registerCurrentUser(user: User): Promise<void>;
  fetchCandidates(forUser: User): Promise<User[]>;
  // Returns a Match if both users have right-swiped each other AND neither is at the cap.
  // Returns null and skips recording the swipe if currentUser is at cap.
  // Returns null but records the swipe if candidate is at cap (queued for next reset).
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;
  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;
  // Number of users who right-swiped on this user AND this user hasn't responded yet.
  getPendingLikeCount(userID: string): Promise<number>;
}

export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  // Subscribes to new messages in this conversation. Returns an unsubscribe function.
  subscribeToMessages(conversationID: string, onMessage: (m: Message) => void): () => void;
}
