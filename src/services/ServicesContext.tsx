import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Match, StandingQuestion, User } from '@/src/models/types';
import type {
  AuthService,
  CirclesService,
  ContentService,
  MatchingService,
  MessagingService,
  ModerationService,
} from './types';
import { SupabaseAuth, rowToUser } from './supabaseAuth';
import { SupabaseMatching } from './supabaseMatching';
import { SupabaseMessaging } from './supabaseMessaging';
import { SupabaseModeration } from './supabaseModeration';
import { SupabaseContent } from './contentService';
import { SupabaseCircles } from './supabaseCircles';
import { registerForPushNotifications } from './pushNotifications';
import { supabase } from './supabase';

interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  moderation: ModerationService;
  content: ContentService;
  circles: CirclesService;
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;
  authReady: boolean;
  authUserID: string | null;
  createConversationForMatch(participantIDs: string[], conversationID: string, prompts: string[]): void;
  allUsers: User[];
  refreshAllUsers: () => Promise<void>;
  // Standing-question cache. Null until the first successful fetch.
  standingQuestion: StandingQuestion | null;
  // Match overlays the current user has not yet dismissed. Oldest first.
  unseenMatches: Match[];
  // Removes the given match from the local unseen queue. Marking seen on the
  // server is the responsibility of the screen that dismissed the overlay.
  consumeUnseenMatch: (matchID: string) => void;
  // Force a refetch of unseenMatches (e.g. after an AppState foreground change).
  refreshUnseenMatches: () => Promise<void>;
}

const ServicesCtx = createContext<ServicesValue | null>(null);

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const authRef = useRef<SupabaseAuth>(new SupabaseAuth());
  const matchingRef = useRef<SupabaseMatching>(new SupabaseMatching());
  const messagingRef = useRef<SupabaseMessaging>(new SupabaseMessaging());
  const moderationRef = useRef<SupabaseModeration>(new SupabaseModeration());
  const contentRef = useRef<SupabaseContent>(new SupabaseContent());
  const circlesRef = useRef<SupabaseCircles>(new SupabaseCircles());

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUserID, setAuthUserID] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [standingQuestion, setStandingQuestion] = useState<StandingQuestion | null>(null);
  const [unseenMatches, setUnseenMatches] = useState<Match[]>([]);

  const refreshAllUsers = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').eq('is_active', true);
    if (data) setAllUsers(data.map(rowToUser));
  }, []);

  const refreshUnseenMatches = useCallback(async () => {
    const uid = authRef.current.getCurrentUser()?.id;
    if (!uid) {
      setUnseenMatches([]);
      return;
    }
    try {
      const matches = await matchingRef.current.getUnseenMatches(uid);
      setUnseenMatches(matches);
    } catch (e) {
      console.warn('refreshUnseenMatches failed', e);
    }
  }, []);

  const consumeUnseenMatch = useCallback((matchID: string) => {
    setUnseenMatches((prev) => prev.filter((m) => m.id !== matchID));
  }, []);

  // Initial auth resolve + standing question + unseen-match fetch.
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
      // Standing question is safe to fetch even if not signed in (RLS allows
      // authenticated reads — if no session, this throws and we leave it null).
      try {
        const q = await contentRef.current.fetchActiveStandingQuestion();
        setStandingQuestion(q);
      } catch {}
      if (uid) await refreshUnseenMatches();
    })();

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const uid = session?.user?.id ?? null;
      setAuthUserID(uid);
      if (!uid) {
        authRef.current.setCurrentUser(null);
        setCurrentUser(null);
        setUnseenMatches([]);
        return;
      }
      const profile = await authRef.current.fetchProfile(uid);
      if (profile) {
        authRef.current.setCurrentUser(profile);
        setCurrentUser(profile);
        await refreshUnseenMatches();
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [refreshAllUsers, refreshUnseenMatches]);

  // Refresh unseen matches whenever the app comes back to foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshUnseenMatches();
    });
    return () => sub.remove();
  }, [refreshUnseenMatches]);

  useEffect(() => {
    if (!currentUser) return;
    registerForPushNotifications(currentUser.id).catch((e) => {
      console.warn('Push registration failed', e);
    });
  }, [currentUser]);

  const value = useMemo<ServicesValue>(
    () => ({
      auth: authRef.current,
      matching: matchingRef.current,
      messaging: messagingRef.current,
      moderation: moderationRef.current,
      content: contentRef.current,
      circles: circlesRef.current,
      currentUser,
      setCurrentUser: (u) => {
        authRef.current.setCurrentUser(u);
        setCurrentUser(u);
      },
      authReady,
      authUserID,
      createConversationForMatch: () => {},
      allUsers,
      refreshAllUsers,
      standingQuestion,
      unseenMatches,
      consumeUnseenMatch,
      refreshUnseenMatches,
    }),
    [
      currentUser,
      authReady,
      authUserID,
      allUsers,
      standingQuestion,
      unseenMatches,
      refreshAllUsers,
      consumeUnseenMatch,
      refreshUnseenMatches,
    ],
  );

  return <ServicesCtx.Provider value={value}>{children}</ServicesCtx.Provider>;
}

export function useServices(): ServicesValue {
  const v = useContext(ServicesCtx);
  if (!v) throw new Error('useServices must be used inside <ServicesProvider>');
  return v;
}
