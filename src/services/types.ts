import type { Conversation, Match, Message, User } from '@/src/models/types';

export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): void;
}

export interface MatchingService {
  // Insert or replace the user in the matching service's internal user list.
  // Called after onboarding so subsequent swipes can resolve mutual likes against the seeded "I like you" pre-likes.
  registerCurrentUser(user: User): void;

  fetchCandidates(forUser: User): Promise<User[]>;

  // Returns a Match if both users have right-swiped each other AND neither is at the match cap.
  // Returns null and skips recording the swipe if currentUser is already at the cap (right-swipes blocked).
  // Returns null but records the swipe if candidate is at the cap (queued for next reset).
  // On a successful match, increments both users' weeklyMatchCount.
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;

  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;

  // Number of users who right-swiped on this user AND this user hasn't swiped on them yet.
  // Used for the "X people are waiting" retention hook.
  getPendingLikeCount(userID: string): number;
}

export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  addConversation(conversation: Conversation): void;
}
