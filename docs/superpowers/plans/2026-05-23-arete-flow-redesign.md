# Arete Interaction Flow Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the immediate match overlay with a deferred connect → match → unlock → chat flow anchored on a versioned global standing question, with a saved-answer profile field and a pinned context card in chat.

**Architecture:** New `standing_questions` table + `saved_answer*` columns on `profiles` + `unlock_answers*` and `*_seen_at` columns on `matches`. Match celebration deferred to next app open via an unseen-match queue in `ServicesContext`. Two new routes (`/match/[id]`, `/match/[id]/unlock`) and one new required onboarding step. Existing per-conversation prompt system and `MeetNudge` hidden behind feature flags (kept dormant).

**Tech Stack:** Expo SDK 54, React Native 0.81, React 19, expo-router (file-based), Supabase JS SDK, TypeScript. No test framework — verification is manual on simulator.

**Specification source:** [docs/superpowers/specs/2026-05-22-arete-flow-redesign-design.md](docs/superpowers/specs/2026-05-22-arete-flow-redesign-design.md). Read this before starting.

**Operating notes for the implementer:**
- This project has **no automated test framework**. The "verify" step on every task is launching the Expo dev server (`npx expo start`) and exercising the change on a simulator/Expo Go.
- Migrations in this repo live as **numbered SQL files at `supabase/` root** (e.g. `01_schema.sql`, `16_drop_intent.sql`). The new migration file should be `17_*.sql`. There is no `supabase/migrations/` subdirectory.
- Existing user must re-run their account through the new onboarding flow after the migration. There is one developer-user; deleting the account + signing in fresh is the workflow.
- `await` Supabase calls return `{ data, error }` — always destructure and throw `error` rather than swallowing. Existing services follow this pattern; match it.
- Commit at the end of every task. Branch is `feat/ui-goals-2026-05-22`.

---

## File Structure

**New files (10):**
- `supabase/17_redesign_reset_and_standing_question.sql`
- `src/services/contentService.ts` — `fetchActiveStandingQuestion`
- `src/features/match/useUnlock.ts` — unlock submit hook
- `src/features/discover/DiscoverActionBar.tsx` — pass/connect button bar
- `src/features/discover/MatchOverlayScreen.tsx` — overlay body component
- `src/features/conversations/ChatContextCard.tsx` — pinned card body
- `app/match/_layout.tsx` — modal-style stack for match routes
- `app/match/[id]/index.tsx` — overlay route
- `app/match/[id]/unlock.tsx` — unlock route
- `app/onboarding/answer.tsx` — new onboarding step

**Modified files (~14):**
- `src/constants/config.ts` — `FeatureFlags`, `SavedAnswerConfig`
- `src/models/types.ts` — extend `User`, `Match`, add `StandingQuestion`
- `src/services/supabaseAuth.ts` — `rowToUser` extended, `updateSavedAnswer` method
- `src/services/supabaseMatching.ts` — `getUnseenMatches`, `markMatchSeen`, `submitUnlockAnswer`, extended Match mapping
- `src/services/types.ts` — interface additions
- `src/services/ServicesContext.tsx` — unseen-match queue, standing question cache, AppState listener
- `src/features/onboarding/useOnboarding.ts` — add `savedAnswer` to state
- `src/features/onboarding/OnboardingProgress.tsx` — bump `TOTAL` from 4 to 5
- `app/onboarding/bio.tsx` — route forward to `/onboarding/answer`
- `app/onboarding/preview.tsx` — submit `saved_answer` along with profile
- `app/edit-profile.tsx` — saved-answer field
- `app/_layout.tsx` — register `match` route
- `app/(tabs)/discover.tsx` — swap to `DiscoverActionBar`, drop overlay rendering
- `src/features/discover/useDiscover.ts` — drop `newMatch`/`dismissMatch`, return last match for ack line
- `app/chat/[id].tsx` — gating redirect, render `ChatContextCard`, respect feature flags

**Deleted (1):**
- `src/features/discover/MatchSuccessOverlay.tsx`

---

## Task 1: SQL migration — schema additions, seed, and data wipe

**Files:**
- Create: `supabase/17_redesign_reset_and_standing_question.sql`

- [ ] **Step 1: Write the migration file**

Create `supabase/17_redesign_reset_and_standing_question.sql`:

```sql
-- 17_redesign_reset_and_standing_question.sql
-- Adds standing_questions table, saved_answer fields on profiles, unlock-answer +
-- seen-timestamp fields on matches, then wipes all match/conversation/message/swipe
-- state so every existing flow starts fresh against the new schema.

-- 1) Standing questions: pool of global prompts. Exactly one row has active = true.
create table public.standing_questions (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  created_at timestamptz not null default now(),
  active boolean not null default false
);

-- Enforce "at most one active question" via partial unique index.
create unique index standing_questions_one_active_idx
  on public.standing_questions ((true)) where active;

-- Seed: the v1 standing question.
insert into public.standing_questions (text, active) values
  ('What problem are you most obsessed with right now?', true);

-- 2) profiles: saved answer + FK to the question version it was written against.
alter table public.profiles
  add column saved_answer text,
  add column saved_answer_question_id uuid references public.standing_questions(id);

alter table public.profiles
  add constraint saved_answer_length
  check (saved_answer is null or char_length(saved_answer) <= 280);

-- 3) matches: each participant's unlock answer + seen timestamp.
alter table public.matches
  add column user_a_unlock_answer text,
  add column user_b_unlock_answer text,
  add column user_a_seen_at timestamptz,
  add column user_b_seen_at timestamptz;

-- 4) Wipe interaction state. Profiles/blocks/reports preserved.
delete from public.messages;
delete from public.conversations;
delete from public.matches;
delete from public.swipes;

update public.profiles
   set weekly_match_count = 0
 where weekly_match_count <> 0;

-- 5) RLS additions: anyone authenticated can read standing_questions; only service
-- role can write. Add to the existing RLS scheme rather than disabling RLS.
alter table public.standing_questions enable row level security;

create policy standing_questions_read_all
  on public.standing_questions
  for select
  to authenticated
  using (true);

grant select on public.standing_questions to authenticated;

-- profiles.saved_answer column is covered by the existing profiles RLS — users can
-- already update their own row. No new policy needed.

-- matches.user_*_unlock_answer + *_seen_at columns are covered by existing matches
-- RLS — both participants can read/update the match row. No new policy needed.
```

- [ ] **Step 2: Apply the migration**

Run the SQL against the project's Supabase instance. The exact command depends on how the developer runs migrations in this repo; existing files were applied by hand via the SQL editor at https://supabase.com/dashboard, so this one should be applied the same way. Paste the file contents, run.

Expected output: each statement returns `Success. No rows returned` (the DELETE statements may show `Success. N rows deleted`).

- [ ] **Step 3: Verify the schema**

In the Supabase SQL editor, run:

```sql
select column_name, data_type from information_schema.columns
 where table_name = 'profiles' and column_name like 'saved_answer%';
-- expect: saved_answer text, saved_answer_question_id uuid

select column_name from information_schema.columns
 where table_name = 'matches'
   and column_name in ('user_a_unlock_answer','user_b_unlock_answer','user_a_seen_at','user_b_seen_at');
-- expect: all four rows present

select text, active from public.standing_questions;
-- expect: one row, "What problem are you most obsessed with right now?", active=true

select count(*) from public.matches;
select count(*) from public.swipes;
select count(*) from public.messages;
-- expect: 0, 0, 0
```

- [ ] **Step 4: Commit**

```bash
git add supabase/17_redesign_reset_and_standing_question.sql
git commit -m "feat(db): add standing_questions, saved_answer, unlock_answer fields; wipe interaction state"
```

---

## Task 2: Type model updates

**Files:**
- Modify: `src/models/types.ts`

- [ ] **Step 1: Extend the type definitions**

Replace `src/models/types.ts` entirely with:

```typescript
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
  assignedPrompts: string[];
}

export interface StandingQuestion {
  id: string;
  text: string;
}
```

- [ ] **Step 2: Run typecheck to see callers that break**

```bash
npx tsc --noEmit
```

Expect failures in `supabaseAuth.ts` (rowToUser doesn't set new fields), `supabaseMatching.ts` (swipeRight doesn't set new Match fields), and `app/onboarding/preview.tsx` (constructs a User literal without new fields). These will be fixed in later tasks — note them and continue.

- [ ] **Step 3: Commit**

```bash
git add src/models/types.ts
git commit -m "feat(types): extend User/Match with saved-answer + unlock-answer + seenAt"
```

---

## Task 3: Feature flags and saved-answer config

**Files:**
- Modify: `src/constants/config.ts`

- [ ] **Step 1: Add the new config sections**

Replace `src/constants/config.ts` entirely with:

```typescript
export const MatchingConfig = {
  weeklyLimit: 3,
  swipeThreshold: 100,
  maxRotationDeg: 15,
} as const;

export const ProfileConfig = {
  maxTags: 10,
  minTags: 3,
  maxBioLength: 300,
  minBioLength: 50,
  maxNameLength: 30,
  maxPhotos: 10,
} as const;

export const SavedAnswerConfig = {
  maxLength: 280,
} as const;

// Feature flags for legacy chat UI elements that the redesign hides but keeps in
// the codebase. Flip to true only if rolling back this redesign.
export const FeatureFlags = {
  SHOW_LEGACY_PROMPTS: false,
  SHOW_MEET_NUDGE: false,
} as const;
```

- [ ] **Step 2: Commit**

```bash
git add src/constants/config.ts
git commit -m "feat(config): add SavedAnswerConfig and FeatureFlags"
```

---

## Task 4: Extend `rowToUser` and add `updateSavedAnswer` to auth service

**Files:**
- Modify: `src/services/supabaseAuth.ts`
- Modify: `src/services/types.ts`

- [ ] **Step 1: Update `rowToUser` and `updateCurrentUser` for the new columns**

In `src/services/supabaseAuth.ts`, replace the `rowToUser` function with:

```typescript
export function rowToUser(row: any): User {
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    tags: row.tags ?? [],
    profileImageURLs: row.photo_urls ?? [],
    weeklyMatchCount: row.weekly_match_count,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: row.is_active,
    savedAnswer: row.saved_answer ?? null,
    savedAnswerQuestionID: row.saved_answer_question_id ?? null,
  };
}
```

And update `updateCurrentUser` to persist the new fields:

```typescript
async updateCurrentUser(user: User): Promise<void> {
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    name: user.name,
    bio: user.bio,
    tags: user.tags,
    photo_urls: user.profileImageURLs,
    weekly_match_count: user.weeklyMatchCount,
    is_active: user.isActive,
    saved_answer: user.savedAnswer,
    saved_answer_question_id: user.savedAnswerQuestionID,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  this.current = user;
}
```

- [ ] **Step 2: Add `updateSavedAnswer` method**

Inside the `SupabaseAuth` class in `src/services/supabaseAuth.ts`, add this method below `updateCurrentUser`:

```typescript
async updateSavedAnswer(userID: string, answer: string, questionID: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({
      saved_answer: answer,
      saved_answer_question_id: questionID,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userID);
  if (error) throw error;
  if (this.current && this.current.id === userID) {
    this.current = { ...this.current, savedAnswer: answer, savedAnswerQuestionID: questionID };
  }
}
```

- [ ] **Step 3: Declare `updateSavedAnswer` in the `AuthService` interface**

In `src/services/types.ts`, inside `interface AuthService`, add:

```typescript
updateSavedAnswer(userID: string, answer: string, questionID: string): Promise<void>;
```

- [ ] **Step 4: Verify typecheck**

```bash
npx tsc --noEmit
```

Expect remaining errors in `supabaseMatching.ts` and `app/onboarding/preview.tsx`. The `supabaseAuth.ts` errors should be gone.

- [ ] **Step 5: Commit**

```bash
git add src/services/supabaseAuth.ts src/services/types.ts
git commit -m "feat(auth): persist saved_answer fields; add updateSavedAnswer"
```

---

## Task 5: Extend matching service — unseen queue, seen marking, unlock submit

**Files:**
- Modify: `src/services/supabaseMatching.ts`
- Modify: `src/services/types.ts`

- [ ] **Step 1: Add row-to-Match helper and new methods**

Open `src/services/supabaseMatching.ts`. Replace the file contents with:

```typescript
import type { Match, User } from '@/src/models/types';
import type { MatchingService } from './types';
import { rowToUser } from './supabaseAuth';
import { supabase } from './supabase';

export class SupabaseMatching implements MatchingService {
  async registerCurrentUser(_user: User): Promise<void> {
    return;
  }

  async fetchCandidates(forUser: User): Promise<User[]> {
    const [profilesRes, swipesRes, blocksRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('is_active', true).neq('id', forUser.id),
      supabase
        .from('swipes')
        .select('target_id')
        .eq('swiper_id', forUser.id)
        .eq('action', 'like'),
      supabase.from('blocks').select('blocker_id, blocked_id'),
    ]);

    if (profilesRes.error) throw profilesRes.error;
    if (swipesRes.error) throw swipesRes.error;
    if (blocksRes.error) throw blocksRes.error;

    const profiles = profilesRes.data ?? [];
    const liked = new Set((swipesRes.data ?? []).map((s) => s.target_id));

    const blockedIDs = new Set<string>();
    for (const row of blocksRes.data ?? []) {
      if (row.blocker_id === forUser.id) blockedIDs.add(row.blocked_id);
      if (row.blocked_id === forUser.id) blockedIDs.add(row.blocker_id);
    }

    const candidates = profiles
      .filter((p) => !liked.has(p.id) && !blockedIDs.has(p.id))
      .map(rowToUser);

    candidates.sort((a, b) => score(b, forUser) - score(a, forUser));
    return candidates;
  }

  async swipeRight(candidateID: string, _currentUserID: string): Promise<Match | null> {
    const { data, error } = await supabase.rpc('swipe_right', { target: candidateID });
    if (error) throw error;
    if (!data || !data.match) return null;
    return rowToMatch(data.match);
  }

  async swipeLeft(candidateID: string, _currentUserID: string): Promise<void> {
    const { error } = await supabase.rpc('swipe_left', { target: candidateID });
    if (error) throw error;
  }

  async getPendingLikeCount(userID: string): Promise<number> {
    const { data, error } = await supabase.rpc('pending_like_count', { for_user: userID });
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  }

  // Returns matches where the current user's *_seen_at column is null, oldest first.
  async getUnseenMatches(userID: string): Promise<Match[]> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .or(`and(user_a_id.eq.${userID},user_a_seen_at.is.null),and(user_b_id.eq.${userID},user_b_seen_at.is.null)`)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToMatch);
  }

  // Marks the current user's *_seen_at column to now() for this match row.
  async markMatchSeen(matchID: string, userID: string): Promise<void> {
    // Read the match to figure out which side the user is on.
    const { data: match, error: readErr } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id')
      .eq('id', matchID)
      .single();
    if (readErr) throw readErr;
    const col = match.user_a_id === userID ? 'user_a_seen_at' : 'user_b_seen_at';
    const { error } = await supabase
      .from('matches')
      .update({ [col]: new Date().toISOString() })
      .eq('id', matchID);
    if (error) throw error;
  }

  // Writes the user's unlock answer onto the match row + marks seen if not already.
  // Returns the updated Match.
  async submitUnlockAnswer(matchID: string, userID: string, answer: string): Promise<Match> {
    const { data: match, error: readErr } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id, user_a_seen_at, user_b_seen_at')
      .eq('id', matchID)
      .single();
    if (readErr) throw readErr;

    const isA = match.user_a_id === userID;
    const answerCol = isA ? 'user_a_unlock_answer' : 'user_b_unlock_answer';
    const seenCol = isA ? 'user_a_seen_at' : 'user_b_seen_at';
    const currentSeen = isA ? match.user_a_seen_at : match.user_b_seen_at;

    const patch: Record<string, any> = { [answerCol]: answer };
    if (!currentSeen) patch[seenCol] = new Date().toISOString();

    const { data, error } = await supabase
      .from('matches')
      .update(patch)
      .eq('id', matchID)
      .select()
      .single();
    if (error) throw error;
    return rowToMatch(data);
  }

  // Find the match row that backs a given conversation. Used by the chat screen
  // gating check to decide whether to redirect to the unlock screen.
  async fetchMatchByConversation(conversationID: string): Promise<Match | null> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('conversation_id', conversationID)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return rowToMatch(data);
  }
}

function score(candidate: User, current: User): number {
  const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
  return shared * 10;
}

// Build the in-app Match shape from a raw matches row.
export function rowToMatch(row: any): Match {
  return {
    id: row.id,
    userIDs: [row.user_a_id, row.user_b_id],
    createdAt: new Date(row.created_at).getTime(),
    conversationID: row.conversation_id,
    unlockAnswers: {
      [row.user_a_id]: row.user_a_unlock_answer ?? null,
      [row.user_b_id]: row.user_b_unlock_answer ?? null,
    },
    seenAt: {
      [row.user_a_id]: row.user_a_seen_at ? new Date(row.user_a_seen_at).getTime() : null,
      [row.user_b_id]: row.user_b_seen_at ? new Date(row.user_b_seen_at).getTime() : null,
    },
  };
}
```

- [ ] **Step 2: Extend `MatchingService` interface**

In `src/services/types.ts`, replace the `MatchingService` interface with:

```typescript
export interface MatchingService {
  registerCurrentUser(user: User): Promise<void>;
  fetchCandidates(forUser: User): Promise<User[]>;
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;
  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;
  getPendingLikeCount(userID: string): Promise<number>;
  // Matches where this user has not yet seen the celebration overlay. Oldest first.
  getUnseenMatches(userID: string): Promise<Match[]>;
  // Stamp this user's seen-at column for the match row.
  markMatchSeen(matchID: string, userID: string): Promise<void>;
  // Persist the user's unlock-prompt answer on the match row + stamp seen.
  submitUnlockAnswer(matchID: string, userID: string, answer: string): Promise<Match>;
  // Locate the match backing a conversation (used for chat unlock gating).
  fetchMatchByConversation(conversationID: string): Promise<Match | null>;
}
```

- [ ] **Step 3: Verify typecheck**

```bash
npx tsc --noEmit
```

Expect the only remaining failures to be in `app/onboarding/preview.tsx` (constructs a User without new fields) — fixed in Task 9.

- [ ] **Step 4: Commit**

```bash
git add src/services/supabaseMatching.ts src/services/types.ts
git commit -m "feat(matching): unseen-match queue, seen marking, unlock-answer submit"
```

---

## Task 6: Content service — fetch active standing question

**Files:**
- Create: `src/services/contentService.ts`
- Modify: `src/services/types.ts`

- [ ] **Step 1: Create the content service**

Create `src/services/contentService.ts`:

```typescript
import type { StandingQuestion } from '@/src/models/types';
import type { ContentService } from './types';
import { supabase } from './supabase';

export class SupabaseContent implements ContentService {
  async fetchActiveStandingQuestion(): Promise<StandingQuestion> {
    const { data, error } = await supabase
      .from('standing_questions')
      .select('id, text')
      .eq('active', true)
      .limit(1)
      .single();
    if (error) throw error;
    return { id: data.id, text: data.text };
  }
}
```

- [ ] **Step 2: Declare the interface**

In `src/services/types.ts`, at the bottom of the file add:

```typescript
export interface ContentService {
  // Returns the currently active global standing question. Throws if none active.
  fetchActiveStandingQuestion(): Promise<StandingQuestion>;
}
```

Also add to the top imports:

```typescript
import type { Conversation, Match, Message, StandingQuestion, User } from '@/src/models/types';
```

(replacing the existing import line).

- [ ] **Step 3: Verify typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add src/services/contentService.ts src/services/types.ts
git commit -m "feat(services): content service for active standing question"
```

---

## Task 7: ServicesContext — unseen-match queue + standing question cache

**Files:**
- Modify: `src/services/ServicesContext.tsx`

- [ ] **Step 1: Replace the file**

Replace `src/services/ServicesContext.tsx` entirely with:

```tsx
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Match, StandingQuestion, User } from '@/src/models/types';
import type {
  AuthService,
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
import { registerForPushNotifications } from './pushNotifications';
import { supabase } from './supabase';

interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  moderation: ModerationService;
  content: ContentService;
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
```

- [ ] **Step 2: Verify typecheck**

```bash
npx tsc --noEmit
```

Expect only the `app/onboarding/preview.tsx` errors to remain — fixed in Task 9.

- [ ] **Step 3: Commit**

```bash
git add src/services/ServicesContext.tsx
git commit -m "feat(services): unseen-match queue, standing-question cache, AppState refresh"
```

---

## Task 8: Onboarding state — add savedAnswer field

**Files:**
- Modify: `src/features/onboarding/useOnboarding.ts`
- Modify: `src/features/onboarding/OnboardingProgress.tsx`

- [ ] **Step 1: Add `savedAnswer` to onboarding state**

Replace `src/features/onboarding/useOnboarding.ts` entirely with:

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'onboarding_v1';

export interface OnboardingState {
  name: string;
  profileImageURLs: string[];
  tags: string[];
  bio: string;
  savedAnswer: string;
}

const initial: OnboardingState = {
  name: '',
  profileImageURLs: [],
  tags: [],
  bio: '',
  savedAnswer: '',
};

export function useOnboarding() {
  const [state, setState] = useState<OnboardingState>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setState({ ...initial, ...JSON.parse(raw) });
      } catch {}
      setLoaded(true);
    })();
  }, []);

  const update = useCallback((patch: Partial<OnboardingState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const reset = useCallback(async () => {
    setState(initial);
    await AsyncStorage.removeItem(KEY);
  }, []);

  return { state, update, reset, loaded };
}

export const ONBOARDING_DONE_KEY = 'hasCompletedOnboarding_v1';

export async function markOnboardingDone() {
  await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1');
}

export async function readOnboardingDone(): Promise<boolean> {
  const v = await AsyncStorage.getItem(ONBOARDING_DONE_KEY);
  return v === '1';
}
```

- [ ] **Step 2: Bump onboarding step count from 4 to 5**

Replace `src/features/onboarding/OnboardingProgress.tsx` entirely with:

```tsx
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  step: number; // 1..5 — name=1, tags=2, bio=3, answer=4, preview=5
}

const TOTAL = 5;

export function OnboardingProgress({ step }: Props) {
  // Cap at 95% during onboarding. Submit navigates away before 100% would render.
  const pct = Math.min(step / TOTAL, 0.95);
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 3, backgroundColor: Colors.surface2, marginVertical: 6 },
  fill: { height: 3, backgroundColor: Colors.accent },
});
```

- [ ] **Step 3: Commit**

```bash
git add src/features/onboarding/useOnboarding.ts src/features/onboarding/OnboardingProgress.tsx
git commit -m "feat(onboarding): add savedAnswer to onboarding state and progress bar"
```

---

## Task 9: New onboarding screen — saved answer

**Files:**
- Create: `app/onboarding/answer.tsx`
- Modify: `app/onboarding/bio.tsx`
- Modify: `app/onboarding/preview.tsx`

- [ ] **Step 1: Create the saved-answer onboarding screen**

Create `app/onboarding/answer.tsx`:

```tsx
import { useRouter } from 'expo-router';
import { Keyboard, StyleSheet, Text, TextInput, TouchableWithoutFeedback, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { SavedAnswerConfig } from '@/src/constants/config';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';
import { useServices } from '@/src/services/ServicesContext';

export default function Answer() {
  const router = useRouter();
  const { state, update } = useOnboarding();
  const { standingQuestion } = useServices();
  const remaining = SavedAnswerConfig.maxLength - state.savedAnswer.length;
  const isValid = state.savedAnswer.trim().length > 0;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <OnboardingProgress step={4} />
        <Text style={styles.title}>{standingQuestion?.text ?? ' '}</Text>
        <Text style={styles.helper}>
          This appears at the top of every chat you unlock. You can edit it anytime.
        </Text>
        <TextInput
          value={state.savedAnswer}
          onChangeText={(t) => update({ savedAnswer: t.slice(0, SavedAnswerConfig.maxLength) })}
          placeholder="What you're building, what you can't stop thinking about…"
          placeholderTextColor={Colors.inkSoft}
          style={styles.input}
          multiline
          textAlignVertical="top"
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }} />
          <Text style={[styles.micro, remaining < 30 && { color: Colors.warning }]}>{remaining}</Text>
        </View>
        <View style={styles.spacer} />
        <PrimaryButton
          title="Continue"
          onPress={() => router.push('/onboarding/preview' as never)}
          disabled={!isValid}
        />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  title: { ...Type.headline(), color: Colors.ink, marginTop: Spacing.sm },
  helper: { ...Type.micro(), color: Colors.inkSoft, marginTop: Spacing.xs },
  input: {
    ...Type.body(),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    minHeight: 160,
    marginTop: Spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  micro: { ...Type.micro(), color: Colors.inkSoft },
  spacer: { flex: 1 },
});
```

- [ ] **Step 2: Update bio screen to route forward to /onboarding/answer**

In `app/onboarding/bio.tsx`, change the `PrimaryButton` `onPress` from `() => router.push('/onboarding/preview')` to:

```tsx
<PrimaryButton title="Continue" onPress={() => router.push('/onboarding/answer' as never)} disabled={!isValid} />
```

- [ ] **Step 3: Update preview screen to persist the saved answer**

In `app/onboarding/preview.tsx`, replace the `submit` function with:

```tsx
const submit = async () => {
  if (!authUserID) {
    setError('Not signed in. Please restart the app.');
    return;
  }
  setSubmitting(true);
  setError(null);
  try {
    const uploadedURLs = await uploadPhotos(state.profileImageURLs, authUserID);
    const real: User = {
      ...previewUser,
      id: authUserID,
      profileImageURLs: uploadedURLs,
      savedAnswer: state.savedAnswer.trim(),
      savedAnswerQuestionID: standingQuestion?.id ?? null,
    };
    await auth.updateCurrentUser(real);
    setCurrentUser(real);
    await refreshAllUsers();
    await reset();
    router.replace('/(tabs)/discover');
  } catch (e: any) {
    setError(e?.message ?? 'Something went wrong.');
    setSubmitting(false);
  }
};
```

Also update the `previewUser` object literal to include the new User fields:

```tsx
const previewUser: User = {
  id: authUserID ?? 'preview',
  name: state.name,
  profileImageURLs: state.profileImageURLs,
  bio: state.bio,
  tags: state.tags,
  weeklyMatchCount: 0,
  matchedUserIDs: [],
  passedUserIDs: [],
  isActive: true,
  savedAnswer: null,
  savedAnswerQuestionID: null,
};
```

And add `standingQuestion` to the `useServices()` destructure at the top of the component:

```tsx
const { auth, setCurrentUser, authUserID, refreshAllUsers, standingQuestion } = useServices();
```

Also bump the progress step from 4 to 5:

```tsx
<OnboardingProgress step={5} />
```

- [ ] **Step 4: Verify typecheck**

```bash
npx tsc --noEmit
```

Expect no errors at this point.

- [ ] **Step 5: Verify the flow manually**

Run:

```bash
npx expo start
```

Delete the developer account (use the existing delete-account flow in the profile tab), sign in fresh, and walk through onboarding: name → tags → bio → answer (new step) → preview. The progress bar should show 5 steps. Submitting should land on Discover and the answer should be visible in the `profiles` table on Supabase.

- [ ] **Step 6: Commit**

```bash
git add app/onboarding/answer.tsx app/onboarding/bio.tsx app/onboarding/preview.tsx
git commit -m "feat(onboarding): add saved-answer step between bio and preview"
```

---

## Task 10: Edit-profile saved-answer field

**Files:**
- Modify: `app/edit-profile.tsx`

- [ ] **Step 1: Add saved-answer state, input, and persistence**

In `app/edit-profile.tsx`, make these changes:

a) Add new imports (top of file):

```tsx
import { SavedAnswerConfig } from '@/src/constants/config';
```

The file already imports `ProfileConfig` from the same module; keep that import on the same line:

```tsx
import { ProfileConfig, SavedAnswerConfig } from '@/src/constants/config';
```

b) Inside the `EditProfile` component, after `const [bio, setBio] = useState(initial.bio);`, add:

```tsx
const [savedAnswer, setSavedAnswer] = useState(initial.savedAnswer ?? '');
```

c) Add `standingQuestion` to the `useServices()` destructure:

```tsx
const { auth, currentUser, setCurrentUser, refreshAllUsers, authUserID, standingQuestion } = useServices();
```

d) Update the `save` function — replace the `const updated: User = { ... }` block with:

```tsx
const updated: User = {
  ...initial,
  name: name.trim(),
  bio: bio.trim(),
  tags,
  profileImageURLs: uploadedURLs,
  savedAnswer: savedAnswer.trim().length > 0 ? savedAnswer.trim() : null,
  savedAnswerQuestionID:
    savedAnswer.trim().length > 0
      ? (standingQuestion?.id ?? initial.savedAnswerQuestionID ?? null)
      : null,
};
```

e) Add a "Your answer" section to the ScrollView, after the Bio block and before `{error && ...}`:

```tsx
<Text style={styles.section}>Your answer</Text>
{standingQuestion && (
  <Text style={styles.micro}>{standingQuestion.text}</Text>
)}
<TextInput
  value={savedAnswer}
  onChangeText={(t) => setSavedAnswer(t.slice(0, SavedAnswerConfig.maxLength))}
  placeholder="What you're building, what you can't stop thinking about…"
  placeholderTextColor={Colors.inkSoft}
  style={[styles.input, { minHeight: 120 }]}
  multiline
  textAlignVertical="top"
/>
<Text style={styles.micro}>
  {SavedAnswerConfig.maxLength - savedAnswer.length} characters left
</Text>
```

- [ ] **Step 2: Verify manually**

Reload the app, open edit-profile, edit the saved answer, save. Reload edit-profile and confirm it persists. Check Supabase that `saved_answer` updated.

- [ ] **Step 3: Commit**

```bash
git add app/edit-profile.tsx
git commit -m "feat(profile): edit saved answer from profile screen"
```

---

## Task 11: DiscoverActionBar component

**Files:**
- Create: `src/features/discover/DiscoverActionBar.tsx`

- [ ] **Step 1: Create the action bar**

Create `src/features/discover/DiscoverActionBar.tsx`:

```tsx
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useEffect } from 'react';

interface Props {
  candidateName: string;
  // Briefly true after a Connect tap. Animates the button orange and renders the
  // "Sent to {name}" line below. Parent flips it back to false after ~1.5s.
  sent: boolean;
  // The name to display in the ack line — may differ from candidateName if the
  // deck has already advanced. Parent controls this.
  ackName: string | null;
  disabled?: boolean;
  onPass: () => void;
  onConnect: () => void;
}

export function DiscoverActionBar({ candidateName, sent, ackName, disabled, onPass, onConnect }: Props) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(sent ? 1 : 0, { duration: 150 });
  }, [sent, progress]);

  const connectStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [Colors.ink, Colors.accent]),
  }));

  const alphaStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [Colors.accent, Colors.surface]),
  }));

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          onPress={onPass}
          disabled={disabled}
          style={[styles.passBtn, disabled && styles.disabled]}
          accessibilityLabel="Pass"
          hitSlop={6}>
          <X color={Colors.ink} size={20} strokeWidth={2} />
        </Pressable>
        <Pressable
          onPress={onConnect}
          disabled={disabled}
          style={[styles.connectWrap, disabled && styles.disabled]}
          accessibilityLabel={`Connect with ${candidateName}`}
          hitSlop={6}>
          <Animated.View style={[styles.connectBtn, connectStyle]}>
            <Animated.Text style={[styles.alpha, alphaStyle]}>α</Animated.Text>
            <Text style={styles.connectLabel}>Connect</Text>
          </Animated.View>
        </Pressable>
      </View>
      <View style={styles.ackRow}>
        {sent && ackName && <Text style={styles.ackText}>Sent to {ackName}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  passBtn: {
    width: 72,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectWrap: { flex: 1 },
  connectBtn: {
    height: 56,
    borderRadius: 28,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  alpha: {
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 22,
  },
  connectLabel: { ...Type.label(), fontSize: 16, color: Colors.surface },
  disabled: { opacity: 0.4 },
  ackRow: {
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ackText: { ...Type.micro(), color: Colors.accent },
});

// Re-export Radius as a no-op to silence the unused-import lint if other files
// later import from here. (Safe to delete this comment block.)
void Radius;
```

- [ ] **Step 2: Commit**

```bash
git add src/features/discover/DiscoverActionBar.tsx
git commit -m "feat(discover): DiscoverActionBar with animated Connect state"
```

---

## Task 12: Discover screen + useDiscover — wire the new action bar, remove overlay

**Files:**
- Modify: `src/features/discover/useDiscover.ts`
- Modify: `app/(tabs)/discover.tsx`

- [ ] **Step 1: Drop the in-deck overlay state from useDiscover**

Replace `src/features/discover/useDiscover.ts` entirely with:

```typescript
import { useCallback, useState } from 'react';
import type { User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import { useServices } from '@/src/services/ServicesContext';

export function useDiscover() {
  const { matching, currentUser, refreshUnseenMatches } = useServices();
  const [candidates, setCandidates] = useState<User[]>([]);
  const [index, setIndex] = useState(0);
  const [weekly, setWeekly] = useState(currentUser?.weeklyMatchCount ?? 0);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  // The name shown in the "Sent to X" ack line. Cleared by the screen after ~1.5s.
  const [ackName, setAckName] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    setWeekly(currentUser.weeklyMatchCount);
    try {
      const c = await matching.fetchCandidates(currentUser);
      setCandidates(c);
      setIndex(0);
      const n = await matching.getPendingLikeCount(currentUser.id);
      setPendingCount(n);
    } catch {}
    setLoading(false);
  }, [currentUser, matching]);

  const refreshPendingCount = async () => {
    if (!currentUser) return;
    try {
      const n = await matching.getPendingLikeCount(currentUser.id);
      setPendingCount(n);
    } catch {}
  };

  const isAtLimit = weekly >= MatchingConfig.weeklyLimit;
  const isDeckEmpty = !loading && index >= candidates.length;

  const swipeRight = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setAckName(candidate.name);
    setIndex(index + 1);
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      setWeekly((w) => w + 1);
      // Match is server-side; let the deferred overlay handle the celebration on
      // next app foreground. Refresh the unseen queue so the overlay shows
      // immediately on next foreground if user backgrounds the app right now.
      refreshUnseenMatches();
    }
    refreshPendingCount();
  };

  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
    refreshPendingCount();
  };

  const clearAck = () => setAckName(null);

  return {
    candidates,
    index,
    weekly,
    pendingCount,
    loading,
    isAtLimit,
    isDeckEmpty,
    ackName,
    refresh,
    swipeRight,
    swipeLeft,
    clearAck,
  };
}
```

- [ ] **Step 2: Update the Discover screen to use the new action bar**

Replace `app/(tabs)/discover.tsx` entirely with:

```tsx
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { CapProgressHeader } from '@/src/features/discover/CapProgressHeader';
import { DiscoverActionBar } from '@/src/features/discover/DiscoverActionBar';
import { MatchLimitView } from '@/src/features/discover/MatchLimitView';
import { SwipeDeck } from '@/src/features/discover/SwipeDeck';
import { useDiscover } from '@/src/features/discover/useDiscover';

export default function DiscoverScreen() {
  const d = useDiscover();
  const [sentFlash, setSentFlash] = useState(false);
  const ackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      d.refresh();
    }, [d.refresh]),
  );

  useEffect(() => {
    return () => {
      if (ackTimer.current) clearTimeout(ackTimer.current);
    };
  }, []);

  const showLockedFullScreen = d.isAtLimit && d.isDeckEmpty;
  const currentCandidate = d.candidates[d.index];

  const handleConnect = () => {
    if (d.isAtLimit) return;
    Haptics.impactAsync();
    setSentFlash(true);
    d.swipeRight();
    if (ackTimer.current) clearTimeout(ackTimer.current);
    ackTimer.current = setTimeout(() => {
      setSentFlash(false);
      d.clearAck();
    }, 1500);
  };

  const handlePass = () => {
    Haptics.impactAsync();
    d.swipeLeft();
  };

  return (
    <SafeAreaView style={styles.root}>
      <CapProgressHeader
        remaining={Math.max(0, MatchingConfig.weeklyLimit - d.weekly)}
        total={MatchingConfig.weeklyLimit}
        resetDayLabel="Wed"
      />

      {d.loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      ) : showLockedFullScreen ? (
        <MatchLimitView pendingCount={d.pendingCount} />
      ) : d.isDeckEmpty ? (
        <View style={styles.center}>
          <Text style={styles.empty}>You&apos;re all caught up</Text>
          <Text style={styles.emptySub}>
            You&apos;ve seen everyone available right now. Tap below to look again — you might want a second look at someone.
          </Text>
          <View style={{ height: Spacing.md }} />
          <PrimaryButton title="Show me again" onPress={d.refresh} />
        </View>
      ) : (
        <>
          <SwipeDeck
            candidates={d.candidates}
            currentIndex={d.index}
            onSwipeRight={handleConnect}
            onSwipeLeft={handlePass}
          />
          <DiscoverActionBar
            candidateName={currentCandidate?.name ?? ''}
            sent={sentFlash}
            ackName={d.ackName}
            disabled={d.isAtLimit}
            onPass={handlePass}
            onConnect={handleConnect}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  empty: { ...Type.headline(22), color: Colors.ink },
  emptySub: {
    ...Type.body(),
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
```

- [ ] **Step 3: Verify manually**

Reload the app on simulator. The Discover screen should show the new pass/connect bar. Tap Connect on a non-mutual candidate — the button should flash orange, "Sent to {name}" should appear briefly, the deck advances, the line fades. No overlay should appear during browsing.

- [ ] **Step 4: Commit**

```bash
git add src/features/discover/useDiscover.ts app/(tabs)/discover.tsx
git commit -m "feat(discover): new action bar, drop immediate overlay, ack line on connect"
```

---

## Task 13: MatchOverlayScreen and route

**Files:**
- Create: `src/features/discover/MatchOverlayScreen.tsx`
- Create: `app/match/_layout.tsx`
- Create: `app/match/[id]/index.tsx`
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Create the overlay body component**

Create `src/features/discover/MatchOverlayScreen.tsx`:

```tsx
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { Match, User } from '@/src/models/types';

interface Props {
  match: Match;
  currentUser: User;
  partner: User;
  resetDayLabel: string;
  onUnlock: () => void;
  onDismiss: () => void;
}

export function MatchOverlayScreen({ match, currentUser, partner, resetDayLabel, onUnlock, onDismiss }: Props) {
  const myTags = new Set(currentUser.tags);
  const sharedTags = partner.tags.filter((t) => myTags.has(t));
  const weeklyCount = currentUser.weeklyMatchCount;
  const total = MatchingConfig.weeklyLimit;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <View style={styles.disk}>
          <Text style={styles.diskAlpha}>α</Text>
        </View>

        <Text style={styles.headline}>You connected.</Text>
        <Text style={styles.subline} numberOfLines={2}>
          {partner.name} also expressed interest in connecting.
        </Text>

        {sharedTags.length > 0 && (
          <View style={styles.commonBlock}>
            <Text style={styles.commonLabel}>IN COMMON</Text>
            <FlowWrap spacing={6}>
              {sharedTags.map((t) => (
                <TagChip key={t} tag={t} shared />
              ))}
            </FlowWrap>
          </View>
        )}

        <View style={styles.capPill}>
          <Text style={styles.capPillText}>
            <Text style={styles.capPillCount}>{weeklyCount} of {total}</Text>
            <Text> this week · Resets {resetDayLabel}</Text>
          </Text>
        </View>

        <Pressable style={styles.primaryCta} onPress={onUnlock}>
          <Text style={styles.primaryAlpha}>α</Text>
          <Text style={styles.primaryCtaText}>Unlock the chat</Text>
        </Pressable>

        <Pressable onPress={onDismiss} hitSlop={8}>
          <Text style={styles.secondaryCta}>Keep browsing</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  disk: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  diskAlpha: {
    color: Colors.surface,
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 40,
  },
  headline: { ...Type.headline(28), color: Colors.ink, textAlign: 'center' },
  subline: {
    ...Type.body(16),
    color: Colors.inkSoft,
    textAlign: 'center',
    maxWidth: 280,
  },
  commonBlock: { alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xs },
  commonLabel: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 1 },
  capPill: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: Spacing.xs,
  },
  capPillText: { ...Type.body(14), color: Colors.inkSoft, textAlign: 'center' },
  capPillCount: { color: Colors.accent, fontWeight: '700' },
  primaryCta: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: Colors.ink,
    paddingVertical: 16,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  primaryAlpha: {
    color: Colors.accent,
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 22,
  },
  primaryCtaText: { ...Type.label(), fontSize: 16, color: Colors.surface },
  secondaryCta: { ...Type.body(14), color: Colors.accent, marginTop: Spacing.xs },
});
```

- [ ] **Step 2: Create the match layout (modal-style stack)**

Create `app/match/_layout.tsx`:

```tsx
import { Stack } from 'expo-router';
import { Colors } from '@/src/constants/theme';

export default function MatchLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'modal',
        contentStyle: { backgroundColor: Colors.background },
        gestureEnabled: false,
      }}
    />
  );
}
```

- [ ] **Step 3: Create the overlay route**

Create `app/match/[id]/index.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Text, View } from 'react-native';
import { Colors, Type } from '@/src/constants/theme';
import { MatchOverlayScreen } from '@/src/features/discover/MatchOverlayScreen';
import { useServices } from '@/src/services/ServicesContext';

const RESET_DAY_LABEL = 'Wed';

export default function MatchOverlayRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { unseenMatches, consumeUnseenMatch, allUsers, currentUser, matching } = useServices();

  const match = useMemo(() => unseenMatches.find((m) => m.id === id) ?? null, [unseenMatches, id]);
  const partner = useMemo(() => {
    if (!match || !currentUser) return null;
    const partnerID = match.userIDs.find((u) => u !== currentUser.id) ?? null;
    return partnerID ? allUsers.find((u) => u.id === partnerID) ?? null : null;
  }, [match, currentUser, allUsers]);

  // If the match isn't in the queue any more (e.g., user navigated back here),
  // dismiss cleanly.
  useEffect(() => {
    if (!match) router.back();
  }, [match, router]);

  if (!match || !currentUser || !partner) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={Type.body()}>Loading…</Text>
      </View>
    );
  }

  const dismiss = async () => {
    try {
      await matching.markMatchSeen(match.id, currentUser.id);
    } finally {
      consumeUnseenMatch(match.id);
      router.back();
    }
  };

  const goUnlock = () => {
    router.push(`/match/${match.id}/unlock` as never);
  };

  return (
    <MatchOverlayScreen
      match={match}
      currentUser={currentUser}
      partner={partner}
      resetDayLabel={RESET_DAY_LABEL}
      onUnlock={goUnlock}
      onDismiss={dismiss}
    />
  );
}
```

- [ ] **Step 4: Register the route in the root layout**

In `app/_layout.tsx`, add a `<Stack.Screen name="match" />` line inside the root `<Stack>`. The full Stack body becomes:

```tsx
<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
  <Stack.Screen name="index" />
  <Stack.Screen name="onboarding" />
  <Stack.Screen name="(tabs)" />
  <Stack.Screen name="chat/[id]" options={lightHeader} />
  <Stack.Screen name="profile/[id]" options={{ ...lightHeader, headerTitle: 'Profile' }} />
  <Stack.Screen name="report/[id]" options={lightHeader} />
  <Stack.Screen name="blocked" options={lightHeader} />
  <Stack.Screen name="match" options={{ presentation: 'modal', gestureEnabled: false }} />
</Stack>
```

- [ ] **Step 5: Verify manually**

Sign in as user A; mutual-connect with user B (you'll need to seed the data or use the second account flow). Foreground both apps. On reopen, each should show the match overlay. Tap "Keep browsing" → overlay dismisses, `user_a_seen_at` (or `_b_`) is set. Reopen the app → no overlay shown again.

- [ ] **Step 6: Commit**

```bash
git add src/features/discover/MatchOverlayScreen.tsx app/match/_layout.tsx 'app/match/[id]/index.tsx' app/_layout.tsx
git commit -m "feat(match): deferred overlay route + screen body"
```

---

## Task 14: Unlock prompt screen + useUnlock hook

**Files:**
- Create: `src/features/match/useUnlock.ts`
- Create: `app/match/[id]/unlock.tsx`

- [ ] **Step 1: Create the unlock hook**

Create `src/features/match/useUnlock.ts`:

```typescript
import { useState } from 'react';
import { useServices } from '@/src/services/ServicesContext';

export function useUnlock(matchID: string) {
  const { matching, currentUser, standingQuestion, auth, setCurrentUser, refreshUnseenMatches, consumeUnseenMatch } = useServices();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (answer: string): Promise<{ conversationID: string } | null> => {
    if (!currentUser) return null;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await matching.submitUnlockAnswer(matchID, currentUser.id, answer);

      // If the saved profile answer changed, persist it to the profile too.
      if (standingQuestion && answer !== currentUser.savedAnswer) {
        await auth.updateSavedAnswer(currentUser.id, answer, standingQuestion.id);
        setCurrentUser({
          ...currentUser,
          savedAnswer: answer,
          savedAnswerQuestionID: standingQuestion.id,
        });
      }

      consumeUnseenMatch(updated.id);
      await refreshUnseenMatches();
      return { conversationID: updated.conversationID };
    } catch (e: any) {
      setError(e?.message ?? 'Could not send your answer.');
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  return { submit, submitting, error };
}
```

- [ ] **Step 2: Create the unlock route**

Create `app/match/[id]/unlock.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { SavedAnswerConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useUnlock } from '@/src/features/match/useUnlock';
import { useServices } from '@/src/services/ServicesContext';

export default function UnlockRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, unseenMatches, allUsers, standingQuestion, matching } = useServices();
  const { submit, submitting, error } = useUnlock(id);

  // The match might no longer be in the unseen queue (user already seen it but
  // chose to unlock now from Friends). Fall back to a direct fetch in that case.
  const [resolvedMatch, setResolvedMatch] = useState(() =>
    unseenMatches.find((m) => m.id === id) ?? null,
  );
  useMemo(() => {
    if (!resolvedMatch) {
      // Async resolve; rendering shows a loader meanwhile.
      (async () => {
        // matchByID isn't exposed, but we can find it by scanning conversations.
        // The chat redirect path uses fetchMatchByConversation; here we only have
        // the match id directly. Fall back to fetching matches via the unseen
        // call (which returns up to all unseen for the user) and if empty, leave
        // null — UI will show error if we can't resolve.
        const uid = currentUser?.id;
        if (!uid) return;
        try {
          const all = await matching.getUnseenMatches(uid);
          const m = all.find((x) => x.id === id) ?? null;
          if (m) setResolvedMatch(m);
        } catch {}
      })();
    }
    return null;
  }, [resolvedMatch, currentUser?.id, id, matching]);

  const partner = useMemo(() => {
    if (!resolvedMatch || !currentUser) return null;
    const partnerID = resolvedMatch.userIDs.find((u) => u !== currentUser.id) ?? null;
    return partnerID ? allUsers.find((u) => u.id === partnerID) ?? null : null;
  }, [resolvedMatch, currentUser, allUsers]);

  const [answer, setAnswer] = useState<string>(() => currentUser?.savedAnswer ?? '');

  const canSubmit = answer.trim().length > 0 && !submitting;

  const onSubmit = async () => {
    if (!canSubmit) return;
    const result = await submit(answer.trim());
    if (result) {
      router.replace(`/chat/${result.conversationID}` as never);
    }
  };

  if (!currentUser || !partner) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <View style={styles.headerRow}>
          <Avatar name={partner.name} size={48} imageURL={partner.profileImageURLs[0] ?? null} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerName}>{partner.name}</Text>
            <Text style={styles.headerSub}>Waiting on your answer</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.sectionLabel}>BEFORE YOU START</Text>
          <Text style={styles.question}>{standingQuestion?.text ?? ''}</Text>

          <TextInput
            value={answer}
            onChangeText={(t) => setAnswer(t.slice(0, SavedAnswerConfig.maxLength))}
            placeholder="What you're building, what you can't stop thinking about…"
            placeholderTextColor={Colors.inkSoft}
            style={styles.input}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.editLine}>
            <Text>Your saved answer — </Text>
            <Text style={styles.editLink}>edit</Text>
          </Text>

          <View style={styles.infoPillWrap}>
            <Text style={styles.infoPill}>
              {partner.name} sees this when the chat opens. You&apos;ll see theirs too.
            </Text>
          </View>

          {error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          {submitting ? (
            <ActivityIndicator color={Colors.accent} />
          ) : (
            <Pressable
              style={[styles.primaryCta, !canSubmit && styles.disabled]}
              onPress={onSubmit}
              disabled={!canSubmit}>
              <Text style={styles.primaryAlpha}>α</Text>
              <Text style={styles.primaryCtaText}>Send & open chat</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerName: { ...Type.headline(20), color: Colors.ink },
  headerSub: { ...Type.body(14), color: Colors.inkSoft, marginTop: 2 },
  scroll: { padding: Spacing.sm, gap: Spacing.xs, paddingBottom: Spacing.lg },
  sectionLabel: {
    ...Type.micro(),
    color: Colors.accent,
    letterSpacing: 1,
    marginTop: Spacing.sm,
  },
  question: { ...Type.headline(22), color: Colors.ink, marginTop: Spacing.xs },
  input: {
    ...Type.body(),
    color: Colors.ink,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    borderWidth: 1,
    borderColor: Colors.divider,
    padding: 14,
    minHeight: 140,
    marginTop: Spacing.sm,
  },
  editLine: { ...Type.micro(), color: Colors.inkSoft, marginTop: 6 },
  editLink: { color: Colors.accent },
  infoPillWrap: { alignItems: 'center', marginTop: Spacing.md, paddingHorizontal: Spacing.sm },
  infoPill: { ...Type.micro(), color: Colors.inkSoft, textAlign: 'center', maxWidth: 320 },
  error: { ...Type.micro(), color: Colors.warning, textAlign: 'center', marginTop: Spacing.sm },
  footer: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Platform.OS === 'ios' ? Spacing.md : Spacing.sm,
  },
  primaryCta: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: Colors.ink,
    paddingVertical: 16,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  primaryAlpha: {
    color: Colors.accent,
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 22,
  },
  primaryCtaText: { ...Type.label(), fontSize: 16, color: Colors.surface },
  disabled: { opacity: 0.4 },
});
```

- [ ] **Step 2: Verify typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add src/features/match/useUnlock.ts 'app/match/[id]/unlock.tsx'
git commit -m "feat(match): unlock prompt screen + useUnlock hook"
```

---

## Task 15: Root layout — push overlays from the unseen queue

**Files:**
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Add an orchestrator inside `ServicesProvider` that pushes overlays**

Replace `app/_layout.tsx` entirely with:

```tsx
import { useFonts } from 'expo-font';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { Colors } from '@/src/constants/theme';
import { ServicesProvider, useServices } from '@/src/services/ServicesContext';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_700Bold,
    GeistMono_400Regular,
  });

  if (!fontsLoaded) return null;

  const lightHeader = {
    headerShown: true,
    headerStyle: { backgroundColor: Colors.background },
    headerTintColor: Colors.ink,
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ServicesProvider>
        <UnseenMatchPusher />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat/[id]" options={lightHeader} />
          <Stack.Screen name="profile/[id]" options={{ ...lightHeader, headerTitle: 'Profile' }} />
          <Stack.Screen name="report/[id]" options={lightHeader} />
          <Stack.Screen name="blocked" options={lightHeader} />
          <Stack.Screen name="match" options={{ presentation: 'modal', gestureEnabled: false }} />
        </Stack>
        <StatusBar style="dark" />
      </ServicesProvider>
    </GestureHandlerRootView>
  );
}

// Watches the unseen-match queue and pushes the match overlay route when one
// appears AND the user isn't already on a match-related screen. Always opens
// the oldest unseen match first.
function UnseenMatchPusher() {
  const { unseenMatches, authReady, currentUser } = useServices();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (!authReady || !currentUser) return;
    if (unseenMatches.length === 0) return;
    // Don't push if we're already on a match route (already showing one).
    if (segments[0] === 'match') return;
    // Don't push during onboarding.
    if (segments[0] === 'onboarding') return;
    const next = unseenMatches[0];
    router.push(`/match/${next.id}` as never);
  }, [authReady, currentUser, unseenMatches, segments, router]);

  return null;
}
```

- [ ] **Step 2: Verify manually**

Force-quit the app, mutual-connect from the other account, reopen. Overlay should auto-push to `/match/[id]`. Dismiss with "Keep browsing" → if there's another unseen match, it should auto-push to the next one. After all are seen, normal navigation resumes.

- [ ] **Step 3: Commit**

```bash
git add app/_layout.tsx
git commit -m "feat(match): root layout pushes overlay route from unseen queue"
```

---

## Task 16: ChatContextCard component

**Files:**
- Create: `src/features/conversations/ChatContextCard.tsx`

- [ ] **Step 1: Create the pinned context card**

Create `src/features/conversations/ChatContextCard.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  myAnswer: string;
  theirAnswer: string;
  theirName: string;
}

export function ChatContextCard({ myAnswer, theirAnswer, theirName }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.section}>
        <Text style={styles.label}>What you&apos;re building</Text>
        <Text style={styles.body}>{myAnswer}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.section}>
        <Text style={styles.label}>{theirName} is building</Text>
        <Text style={styles.body}>{theirAnswer}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    borderLeftWidth: 2,
    borderLeftColor: Colors.accent,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  section: { gap: 4 },
  label: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 0.5 },
  body: { ...Type.body(14), color: Colors.ink },
  divider: { height: 1, backgroundColor: Colors.divider },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/features/conversations/ChatContextCard.tsx
git commit -m "feat(chat): pinned ChatContextCard component"
```

---

## Task 17: useChat extension — expose match + unlock answers; chat screen gate + card render

**Files:**
- Modify: `src/features/conversations/useChat.ts`
- Modify: `app/chat/[id].tsx`

- [ ] **Step 1: Extend `useChat` to fetch the match and expose unlock answers**

Replace `src/features/conversations/useChat.ts` entirely with:

```typescript
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { Conversation, Match, Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export function useChat(conversationID: string) {
  const { messaging, matching, currentUser } = useServices();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [match, setMatch] = useState<Match | null>(null);
  const [matchCreatedAt, setMatchCreatedAt] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!currentUser) return;
    messaging.fetchConversations(currentUser.id).then((all) => {
      const conv = all.find((c) => c.id === conversationID) ?? null;
      setConversation(conv);
    });
    messaging.fetchMessages(conversationID).then(setMessages);
    messaging.fetchMatchCreatedAt(conversationID).then(setMatchCreatedAt);
    matching.fetchMatchByConversation(conversationID).then(setMatch);
  }, [conversationID, currentUser, messaging, matching]);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = messaging.subscribeToMessages(conversationID, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
    return unsub;
  }, [conversationID, currentUser, messaging]);

  const send = async (text?: string) => {
    if (!currentUser || sendingRef.current) return;
    const content = (text ?? input).trim();
    if (!content) return;
    sendingRef.current = true;
    setInput('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const msg = await messaging.sendMessage(content, conversationID, currentUser.id);
    setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
    sendingRef.current = false;
  };

  const showPrompts = messages.filter((m) => !m.isPrompt).length === 0;
  const prompts = conversation?.assignedPrompts ?? [];

  // Unlock-answer accessors keyed by the current user.
  const myUnlockAnswer = currentUser ? (match?.unlockAnswers[currentUser.id] ?? null) : null;
  const partnerID = currentUser ? match?.userIDs.find((u) => u !== currentUser.id) ?? null : null;
  const theirUnlockAnswer = partnerID ? (match?.unlockAnswers[partnerID] ?? null) : null;

  return {
    conversation,
    messages,
    input,
    setInput,
    send,
    showPrompts,
    prompts,
    matchCreatedAt,
    match,
    myUnlockAnswer,
    theirUnlockAnswer,
  };
}
```

- [ ] **Step 2: Update the chat screen — gating redirect, render context card, respect feature flags**

Replace `app/chat/[id].tsx` entirely with:

```tsx
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/src/components/Avatar';
import { FeatureFlags } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { ChatContextCard } from '@/src/features/conversations/ChatContextCard';
import { MeetNudge } from '@/src/features/conversations/MeetNudge';
import { PromptCard } from '@/src/features/conversations/PromptCard';
import { useChat } from '@/src/features/conversations/useChat';
import type { Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, allUsers } = useServices();
  const chat = useChat(id);
  const listRef = useRef<FlatList<Message>>(null);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);

  useEffect(() => {
    if (chat.messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
  }, [chat.messages.length]);

  if (!currentUser) return null;

  // Gating: if the match has loaded but the current user has no unlock answer,
  // route them to the unlock prompt for this match first.
  if (chat.match && chat.myUnlockAnswer == null) {
    return <Redirect href={`/match/${chat.match.id}/unlock` as never} />;
  }

  const partnerID = chat.conversation?.participantIDs.find((p) => p !== currentUser.id);
  const partner = allUsers.find((u) => u.id === partnerID);

  const matchAgeMs =
    chat.matchCreatedAt != null ? Date.now() - chat.matchCreatedAt : null;
  const showNudge =
    FeatureFlags.SHOW_MEET_NUDGE &&
    !nudgeDismissed &&
    matchAgeMs != null &&
    matchAgeMs >= THREE_DAYS_MS;

  const showContextCard =
    chat.myUnlockAnswer != null && chat.theirUnlockAnswer != null && partner != null;

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle: () =>
            partner ? (
              <Pressable
                onPress={() => router.push(`/profile/${partner.id}` as never)}
                style={styles.headerTitle}>
                <Avatar name={partner.name} size={32} imageURL={partner.profileImageURLs[0] ?? null} />
                <Text style={styles.headerTitleText}>{partner.name}</Text>
              </Pressable>
            ) : (
              <Text style={styles.headerTitleText}>Chat</Text>
            ),
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={listRef}
          data={chat.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            showContextCard ? (
              <ChatContextCard
                myAnswer={chat.myUnlockAnswer ?? ''}
                theirAnswer={chat.theirUnlockAnswer ?? ''}
                theirName={partner!.name}
              />
            ) : null
          }
          renderItem={({ item }) => <MessageBubble msg={item} isMe={item.senderID === currentUser.id} />}
        />

        {FeatureFlags.SHOW_LEGACY_PROMPTS && chat.showPrompts && (
          <View style={styles.promptStack}>
            {chat.prompts.map((p) => (
              <PromptCard key={p} text={p} onPress={() => chat.setInput(p)} />
            ))}
          </View>
        )}

        {showNudge && <MeetNudge onDismiss={() => setNudgeDismissed(true)} />}

        <View style={styles.inputRow}>
          <TextInput
            value={chat.input}
            onChangeText={chat.setInput}
            placeholder="Reply…"
            placeholderTextColor={Colors.inkSoft}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={() => chat.send()}
            disabled={chat.input.trim().length === 0}
            style={styles.sendBtn}>
            <Text style={[styles.sendIcon, chat.input.trim().length === 0 && { color: Colors.inkSoft }]}>
              ↑
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MessageBubble({ msg, isMe }: { msg: Message; isMe: boolean }) {
  return (
    <View style={[styles.bubbleRow, isMe ? styles.alignRight : styles.alignLeft]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
        <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{msg.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  list: { padding: Spacing.sm, gap: Spacing.xs },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  alignRight: { justifyContent: 'flex-end' },
  alignLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '75%', paddingHorizontal: Spacing.sm, paddingVertical: 10, borderRadius: 16 },
  bubbleMe: { backgroundColor: Colors.accent },
  bubbleThem: { backgroundColor: Colors.surface },
  bubbleText: { ...Type.body(), color: Colors.ink },
  bubbleTextMe: { color: Colors.surface },
  promptStack: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xs,
    gap: Spacing.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    color: Colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Type.body(),
  },
  sendBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: Colors.accent, fontSize: 28, fontWeight: '700' },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitleText: { ...Type.label(), color: Colors.ink, fontSize: 17 },
});
```

- [ ] **Step 3: Verify manually**

End-to-end: from a fresh match, walk through Connect → MatchOverlay → Unlock → chat. The chat should show the pinned card with both answers at the top. No PromptCards or MeetNudge should render. Try opening the same chat from the Friends tab before unlocking — should redirect to the unlock screen.

- [ ] **Step 4: Commit**

```bash
git add src/features/conversations/useChat.ts 'app/chat/[id].tsx'
git commit -m "feat(chat): unlock-gate + pinned context card; hide legacy prompts and nudge"
```

---

## Task 18: Delete `MatchSuccessOverlay`

**Files:**
- Delete: `src/features/discover/MatchSuccessOverlay.tsx`

- [ ] **Step 1: Delete the file**

```bash
git rm src/features/discover/MatchSuccessOverlay.tsx
```

- [ ] **Step 2: Verify no remaining imports**

```bash
npx tsc --noEmit
```

Also search for stray references via Grep tool: search for `MatchSuccessOverlay`. There should be none in `src/` or `app/`. The `ServicesContext.tsx` comment that previously mentioned it has already been removed in Task 7.

- [ ] **Step 3: Commit**

```bash
git commit -m "chore(discover): remove deprecated MatchSuccessOverlay"
```

---

## Task 19: End-to-end verification

**Files:** none — manual.

- [ ] **Step 1: Reset to a known state**

In Supabase SQL editor, run the verification queries from Task 1 Step 3 again. Confirm zero matches/swipes/conversations/messages. Confirm `standing_questions` has one active row.

- [ ] **Step 2: Two-account run-through**

Need two accounts. Either:
- Sign in with two different emails on simulator + device, OR
- Use two simulator instances

For each account:
1. Sign in → magic link verification → onboarding flow includes the new "answer" step → saved answer persists on profile.
2. Mutual Connect on each device.
3. On each, force-background the app and reopen.
4. Match overlay appears for both. Tap "Unlock the chat" → Unlock screen shows with saved answer pre-filled → tap "Send & open chat" → chat opens with the pinned card showing both answers.
5. Send a message in each direction → real-time delivery still works.
6. Reopen the app → no overlay re-appears.
7. Edit saved answer in profile → reopen the chat → pinned card still shows the snapshot, not the edited value.
8. Hit cap (3 mutual connects) → MatchLimitView still works.

- [ ] **Step 3: Negative paths**

- Open the chat directly via the Friends tab on a match where you haven't unlocked yet → should redirect to the unlock screen.
- Tap "Keep browsing" on the overlay → should mark seen and dismiss. Reopen the app → no overlay re-appears for that match.
- Multiple unseen matches → after dismissing the first, the next one should auto-push.

- [ ] **Step 4: Commit any final tweaks**

If verification surfaces small fixes (typos, missing styles), commit them as `fix(...)` commits with clear messages. Do not introduce new features.

---

## Self-Review Notes

**Spec coverage check:**
- §3 data model → Task 1 ✓
- §4.1 DiscoverActionBar → Task 11–12 ✓
- §4.2 MatchOverlayScreen → Task 13 ✓
- §4.3 UnlockPromptScreen → Task 14 ✓
- §4.4 ChatContextCard → Task 16 ✓
- §4.5 SavedAnswerScreen onboarding → Task 9 ✓
- §4.6 edit-profile saved answer → Task 10 ✓
- §4.7 Feature flags hide legacy → Task 3, applied in Task 17 ✓
- §4.8 Delete MatchSuccessOverlay → Task 18 ✓
- §5 routing/gating → Tasks 13, 15, 17 ✓
- §6 services additions → Tasks 4, 5, 6, 7 ✓
- §7 state management → Task 7 ✓
- §8 visual tokens — no new tokens needed (reuses theme.ts) ✓
- §9 verbatim copy — used in components ✓
- §10 configuration → Task 3 ✓
- §11 verification plan → Task 19 ✓
- §12 file summary matches plan task scope ✓

**Type consistency:**
- `Match.unlockAnswers[userID]` and `Match.seenAt[userID]` keyed by user id — consistent across tasks 2, 5, 14, 17 ✓
- `User.savedAnswer` (string | null) — consistent across tasks 2, 4, 9, 10 ✓
- `User.savedAnswerQuestionID` — consistent across tasks 2, 4, 9, 10 ✓
- `submitUnlockAnswer` returns `Match`; the unlock hook reads `updated.conversationID` — matches ✓

**No placeholders:** every code step has full code. Every command has expected output where relevant. No "implement appropriately" left in.

---

## Execution Handoff

Plan complete and saved to [docs/superpowers/plans/2026-05-23-arete-flow-redesign.md](docs/superpowers/plans/2026-05-23-arete-flow-redesign.md). Two execution options:

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
