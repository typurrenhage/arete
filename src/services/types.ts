import type { Circle, CircleInvite, CircleMessage, Conversation, Introduction, Match, Message, Reaction, StandingQuestion, User } from '@/src/models/types';

export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): Promise<void>;
  // Permanently deletes the calling user's profile, all related rows (swipes, matches,
  // messages via cascading FKs), and their auth.users row. After this resolves, the
  // session is invalid — caller should navigate to /signin.
  deleteAccount(): Promise<void>;
  updateSavedAnswer(userID: string, answer: string, questionID: string): Promise<void>;
}

export interface MatchingService {
  registerCurrentUser(user: User): Promise<void>;
  fetchCandidates(forUser: User): Promise<User[]>;
  connect(candidateID: string, currentUserID: string): Promise<Match | null>;
  pass(candidateID: string, currentUserID: string): Promise<void>;
  getPendingLikeCount(userID: string): Promise<number>;
  // Matches where this user has not yet seen the celebration overlay. Oldest first.
  getUnseenMatches(userID: string): Promise<Match[]>;
  // Stamp this user's seen-at column for the match row.
  markMatchSeen(matchID: string, userID: string): Promise<void>;
  // Persist the user's unlock-prompt answer on the match row + stamp seen.
  submitUnlockAnswer(matchID: string, userID: string, answer: string): Promise<Match>;
  // Locate the match backing a conversation (used for chat unlock gating).
  fetchMatchByConversation(conversationID: string): Promise<Match | null>;
  // IDs of users the given user is matched with (their connections).
  fetchMyConnectionIDs(userID: string): Promise<string[]>;
  // Introductions awaiting this user's response (not yet accepted/declined/resolved).
  fetchIncomingIntroductions(userID: string): Promise<Introduction[]>;
  // Introduce two of your connections. Validated server-side; doesn't burn the weekly cap.
  createIntroduction(inviteeAID: string, inviteeBID: string, note: string): Promise<void>;
  // Accept an introduction. Returns the new conversation id if this makes it mutual, else null.
  acceptIntroduction(introID: string): Promise<string | null>;
  // Silently decline an introduction (the other party is never told).
  declineIntroduction(introID: string): Promise<void>;
}

export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  // Subscribes to new messages in this conversation. Returns an unsubscribe function.
  subscribeToMessages(conversationID: string, onMessage: (m: Message) => void): () => void;
  // Returns epoch ms of when the match for this conversation was created, or null if no
  // matching row exists. Used by the chat screen to compute match age for the meet nudge.
  fetchMatchCreatedAt(conversationID: string): Promise<number | null>;
  // All reactions in a conversation (RLS-scoped to participants).
  fetchReactions(conversationID: string): Promise<Reaction[]>;
  // Upsert the caller's reaction on a message (replaces any prior emoji).
  setReaction(messageID: string, conversationID: string, userID: string, emoji: string): Promise<void>;
  // Remove the caller's reaction from a message.
  clearReaction(messageID: string, userID: string): Promise<void>;
  // Fires onChange() on any reaction insert/update/delete in the conversation. Returns unsubscribe.
  subscribeToReactions(conversationID: string, onChange: () => void): () => void;
}

export interface ModerationService {
  // Inserts a block row AND deletes any existing match/conversation between the two users.
  // After this resolves, the blocked user no longer appears in deck or conversations.
  blockUser(targetID: string): Promise<void>;

  // Removes a block row I created. The user becomes eligible to appear in my deck again
  // (unless I previously right-swiped them — that swipe row persists).
  unblockUser(targetID: string): Promise<void>;

  // Returns ids of users either I blocked OR who blocked me. Used to filter candidates
  // and conversations client-side.
  fetchBlockedUserIDs(): Promise<string[]>;

  // Returns full profiles of users I have personally blocked. Powers the blocked-users
  // management screen.
  fetchMyBlocks(): Promise<User[]>;

  // Submits a report. Reports go to the `reports` table for manual review via the dashboard.
  reportUser(
    targetID: string,
    category: 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'other',
    text: string,
  ): Promise<void>;
}

export interface ContentService {
  // Returns the currently active global standing question. Throws if none active.
  fetchActiveStandingQuestion(): Promise<StandingQuestion>;
}

export interface CirclesService {
  // Circles the user is a member of.
  fetchMyCircles(userID: string): Promise<Circle[]>;
  // Pending circle invites for this user.
  fetchIncomingInvites(userID: string): Promise<CircleInvite[]>;
  // Create a circle (caller becomes the first member). Returns the new circle id.
  createCircle(name: string, topic: string): Promise<string>;
  // Invite one of your connections to a circle you belong to.
  inviteToCircle(circleID: string, inviteeID: string): Promise<void>;
  // Accept an invite -> join. Returns the circle id.
  acceptInvite(inviteID: string): Promise<string>;
  // Decline an invite (silently).
  declineInvite(inviteID: string): Promise<void>;
  fetchCircle(circleID: string): Promise<Circle | null>;
  fetchMemberIDs(circleID: string): Promise<string[]>;
  fetchMessages(circleID: string): Promise<CircleMessage[]>;
  sendMessage(circleID: string, senderID: string, text: string): Promise<CircleMessage>;
  // Subscribes to new circle messages. Returns an unsubscribe function.
  subscribeToMessages(circleID: string, onMessage: (m: CircleMessage) => void): () => void;
}
