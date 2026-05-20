import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@/src/models/types';
import type { AuthService, MatchingService, MessagingService } from './types';
import { SupabaseAuth, rowToUser } from './supabaseAuth';
import { SupabaseMatching } from './supabaseMatching';
import { SupabaseMessaging } from './supabaseMessaging';
import { supabase } from './supabase';

interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;
  authReady: boolean;
  authUserID: string | null;
  // Helper kept for source compatibility — conversation creation now happens server-side.
  createConversationForMatch(participantIDs: string[], conversationID: string, prompts: string[]): void;
  // Active profiles cached at first load. Used by MatchSuccessOverlay etc.
  allUsers: User[];
  refreshAllUsers: () => Promise<void>;
}

const ServicesCtx = createContext<ServicesValue | null>(null);

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const authRef = useRef<SupabaseAuth>(new SupabaseAuth());
  const matchingRef = useRef<SupabaseMatching>(new SupabaseMatching());
  const messagingRef = useRef<SupabaseMessaging>(new SupabaseMessaging());

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUserID, setAuthUserID] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);

  const refreshAllUsers = async () => {
    const { data } = await supabase.from('profiles').select('*').eq('is_active', true);
    if (data) {
      setAllUsers(data.map(rowToUser));
    }
  };

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      setAuthUserID(uid);
      if (uid) {
        const profile = await authRef.current.fetchProfile(uid);
        if (profile) {
          authRef.current.setCurrentUser(profile);
          setCurrentUser(profile);
        }
      }
      setAuthReady(true);
      await refreshAllUsers();
    })();

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const uid = session?.user?.id ?? null;
      setAuthUserID(uid);
      if (!uid) {
        authRef.current.setCurrentUser(null);
        setCurrentUser(null);
        return;
      }
      const profile = await authRef.current.fetchProfile(uid);
      if (profile) {
        authRef.current.setCurrentUser(profile);
        setCurrentUser(profile);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<ServicesValue>(
    () => ({
      auth: authRef.current,
      matching: matchingRef.current,
      messaging: messagingRef.current,
      currentUser,
      setCurrentUser: (u) => {
        authRef.current.setCurrentUser(u);
        setCurrentUser(u);
      },
      authReady,
      authUserID,
      createConversationForMatch: () => {
        // Server-side now. Kept as a no-op so existing callers don't need changes.
      },
      allUsers,
      refreshAllUsers,
    }),
    [currentUser, authReady, authUserID, allUsers],
  );

  return <ServicesCtx.Provider value={value}>{children}</ServicesCtx.Provider>;
}

export function useServices(): ServicesValue {
  const v = useContext(ServicesCtx);
  if (!v) throw new Error('useServices must be used inside <ServicesProvider>');
  return v;
}
