export type IntentCategory =
  | 'cofounder'
  | 'brainstorm'
  | 'accountability'
  | 'justChat'
  | 'friends'
  | 'collaboration';

export const IntentCategoryLabels: Record<IntentCategory, string> = {
  cofounder: 'Looking for a Cofounder',
  brainstorm: 'Brainstorming Partner',
  accountability: 'Accountability Partner',
  justChat: 'Just Chatting',
  friends: 'High-Performing Friends',
  collaboration: 'Collaboration',
};

export const IntentCategoryIcons: Record<IntentCategory, string> = {
  cofounder: '🚀',
  brainstorm: '💡',
  accountability: '🎯',
  justChat: '💬',
  friends: '⚡',
  collaboration: '🤝',
};

export const ALL_INTENT_CATEGORIES: IntentCategory[] = [
  'cofounder',
  'brainstorm',
  'accountability',
  'friends',
  'collaboration',
  'justChat',
];

export interface User {
  id: string;
  name: string;
  profileImageURL: string | null;
  bio: string;
  tags: string[];
  intent: string;
  intentCategory: IntentCategory;
  weeklyMatchCount: number;
  matchedUserIDs: string[];
  passedUserIDs: string[];
  isActive: boolean;
}

export interface Match {
  id: string;
  userIDs: string[];
  createdAt: number; // epoch ms
  conversationID: string;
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
  assignedPrompts: string[];
}
