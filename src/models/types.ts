export interface User {
  id: string;
  name: string;
  profileImageURLs: string[];
  bio: string;
  tags: string[];
  weeklyMatchCount: number;
  matchedUserIDs: string[];
  passedUserIDs: string[];
  isActive: boolean;
  savedAnswer: string | null;
  savedAnswerQuestionID: string | null;
}

export interface Match {
  id: string;
  userIDs: string[];
  createdAt: number; // epoch ms
  conversationID: string;
  // Keyed by user id. null/undefined means that participant has not yet unlocked.
  unlockAnswers: Record<string, string | null>;
  // Keyed by user id. null/undefined means that participant has not yet seen the
  // match celebration overlay.
  seenAt: Record<string, number | null>;
}

export interface Message {
  id: string;
  senderID: string;
  text: string;
  timestamp: number;
  isPrompt: boolean;
}

export interface Conversation {
  id: string;
  participantIDs: string[];
  lastMessage: string;
  lastMessageTimestamp: number;
  lastMessageSenderID: string | null;
  assignedPrompts: string[];
}

export interface StandingQuestion {
  id: string;
  text: string;
}

export interface Introduction {
  id: string;
  introducerID: string;
  // The other person I'd be connected to (resolve name/profile via allUsers).
  otherInviteeID: string;
  note: string;
}

export interface Circle {
  id: string;
  name: string;
  topic: string | null;
  createdBy: string;
  createdAt: number;
}

export interface CircleInvite {
  id: string;
  circleID: string;
  circleName: string;
  inviterID: string;
}

export interface CircleMessage {
  id: string;
  circleID: string;
  senderID: string;
  text: string;
  timestamp: number;
}

export interface Reaction {
  messageID: string;
  userID: string;
  emoji: string;
}
