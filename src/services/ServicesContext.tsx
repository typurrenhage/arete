import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import type { Conversation, User } from '@/src/models/types';
import type { AuthService, MatchingService, MessagingService } from './types';
import { MockAuth } from './mockAuth';
import { MockMatching } from './mockMatching';
import { MockMessaging } from './mockMessaging';
import { seedConversations, seedMessages, seedUsers } from './mockData';

interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;
  // Helper: when matching service produces a Match, the caller invokes this
  // to seed the conversation in the messaging service.
  createConversationForMatch(participantIDs: string[], conversationID: string, prompts: string[]): void;
  // For the discover screen — exposes the matching service's seed users so
  // overlay can look up partner profile by ID without re-querying.
  allUsers: User[];
}

const ServicesCtx = createContext<ServicesValue | null>(null);

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const authRef = useRef<MockAuth>(new MockAuth());
  const matchingRef = useRef<MockMatching>(new MockMatching());
  const messagingRef = useRef<MockMessaging>(
    new MockMessaging(seedConversations, seedMessages),
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const value = useMemo<ServicesValue>(
    () => ({
      auth: authRef.current,
      matching: matchingRef.current,
      messaging: messagingRef.current,
      currentUser,
      setCurrentUser,
      createConversationForMatch: (participantIDs, conversationID, prompts) => {
        const conv: Conversation = {
          id: conversationID,
          participantIDs,
          lastMessage: '',
          lastMessageTimestamp: Date.now(),
          assignedPrompts: prompts,
        };
        messagingRef.current.addConversation(conv);
      },
      allUsers: seedUsers,
    }),
    [currentUser],
  );

  return <ServicesCtx.Provider value={value}>{children}</ServicesCtx.Provider>;
}

export function useServices(): ServicesValue {
  const v = useContext(ServicesCtx);
  if (!v) throw new Error('useServices must be used inside <ServicesProvider>');
  return v;
}
