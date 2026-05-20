# Block/Report + Push Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the two missing pieces for real-user readiness — block/report (App Store requirement) and push notifications (retention essential).

**Architecture:** Block/report uses two new Postgres tables with strict RLS; candidate and conversation queries filter against blocks. Push uses Expo's push API called server-side from Postgres triggers on `messages` and `matches` inserts via the `pg_net` extension. Each user has an `expo_push_token` column populated on app launch.

**Tech Stack:** Existing — Supabase RPC, RLS, pg_net (built-in). New — `expo-notifications`, `expo-device`. Expo Push API (free).

---

## File Map

```
arete_rn/
├── supabase/
│   ├── 07_block_report.sql            # NEW: blocks + reports tables, RLS, helper functions
│   └── 08_push_notifications.sql      # NEW: profiles.expo_push_token, message+match triggers
├── src/services/
│   ├── types.ts                       # MODIFY: add ModerationService interface
│   ├── supabaseMatching.ts            # MODIFY: filter blocks in fetchCandidates
│   ├── supabaseMessaging.ts           # MODIFY: filter blocked convs in fetchConversations
│   ├── supabaseModeration.ts          # NEW: block/report implementation
│   ├── pushNotifications.ts           # NEW: register token, request permission
│   └── ServicesContext.tsx            # MODIFY: instantiate moderation service, register push on sign-in
└── app/
    ├── profile/[id].tsx               # MODIFY: add Block + Report buttons at bottom
    └── report/[id].tsx                # NEW: report submission screen
```

---

## Part A — Block & Report

### Task A1 — SQL schema for blocks + reports

**Files:**
- Create: `supabase/07_block_report.sql`

- [ ] **Step 1: Create the SQL file**

```sql
-- Blocks: one row per (blocker, blocked) pair. A block is one-way in the DB but
-- enforced as mutual at the query layer — if I block you, neither of us sees the other.
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

-- A user can read their own outgoing blocks AND any block where they are the blocked party
-- (so client code can filter "people who blocked me" from their deck).
create policy blocks_select on public.blocks
  for select to authenticated
  using (blocker_id = auth.uid() or blocked_id = auth.uid());

create policy blocks_insert on public.blocks
  for insert to authenticated
  with check (blocker_id = auth.uid());

create policy blocks_delete on public.blocks
  for delete to authenticated
  using (blocker_id = auth.uid());

-- Reports: one row per report submission. Reporter can read their own; admin (via dashboard
-- with the service role) reads all. No update / delete from client.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete set null,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason_category text not null check (reason_category in ('spam', 'inappropriate', 'harassment', 'fake', 'other')),
  reason_text text not null default '',
  created_at timestamptz not null default now()
);
create index reports_reported_idx on public.reports (reported_id);

alter table public.reports enable row level security;

create policy reports_select on public.reports
  for select to authenticated
  using (reporter_id = auth.uid());

create policy reports_insert on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid());

-- block_user: convenience function that inserts the block AND deletes any existing
-- matches/conversations between the two users (cleanup on block).
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  pair_a uuid;
  pair_b uuid;
begin
  if me is null then raise exception 'Not authenticated'; end if;
  if target = me then raise exception 'Cannot block yourself'; end if;

  -- Insert the block (no-op if already blocked).
  insert into public.blocks (blocker_id, blocked_id) values (me, target)
    on conflict (blocker_id, blocked_id) do nothing;

  -- Delete the conversation(s) between the two, which cascades to matches and messages.
  if me < target then pair_a := me; pair_b := target;
  else pair_a := target; pair_b := me; end if;
  delete from public.conversations
   where id in (
     select conversation_id from public.matches
      where user_a_id = pair_a and user_b_id = pair_b
   );
end;
$$;

grant execute on function public.block_user(uuid) to authenticated;
```

- [ ] **Step 2: Paste into Supabase SQL Editor and run**

Expected: "Success. No rows returned."

- [ ] **Step 3: Commit**

```bash
cd C:\Users\typur\arete_rn
git add supabase/07_block_report.sql
git commit -m "feat: add blocks + reports schema + block_user function"
```

---

### Task A2 — ModerationService interface

**Files:**
- Modify: `src/services/types.ts`

- [ ] **Step 1: Add the interface**

Append to the end of `src/services/types.ts`:

```typescript
export interface ModerationService {
  // Inserts a block row AND deletes any existing match/conversation between the two users.
  // After this resolves, the blocked user no longer appears in deck or conversations.
  blockUser(targetID: string): Promise<void>;

  // Returns ids of users either I blocked OR who blocked me. Used to filter candidates
  // and conversations client-side.
  fetchBlockedUserIDs(): Promise<string[]>;

  // Submits a report. Reports go to the `reports` table for manual review via the dashboard.
  reportUser(
    targetID: string,
    category: 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'other',
    text: string,
  ): Promise<void>;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/types.ts
git commit -m "feat: add ModerationService interface"
```

---

### Task A3 — SupabaseModeration implementation

**Files:**
- Create: `src/services/supabaseModeration.ts`

- [ ] **Step 1: Create the file**

```typescript
import type { ModerationService } from './types';
import { supabase } from './supabase';

export class SupabaseModeration implements ModerationService {
  async blockUser(targetID: string): Promise<void> {
    const { error } = await supabase.rpc('block_user', { target: targetID });
    if (error) throw error;
  }

  async fetchBlockedUserIDs(): Promise<string[]> {
    // RLS returns: my outgoing blocks + blocks where I am the blocked party.
    const { data, error } = await supabase
      .from('blocks')
      .select('blocker_id, blocked_id');
    if (error) throw error;
    if (!data) return [];

    // Get current user id once from auth (cached in the session).
    const { data: session } = await supabase.auth.getSession();
    const me = session.session?.user?.id;
    if (!me) return [];

    // Collect every user id on the "other side" of a block — i.e. the user I should not
    // see and who should not see me.
    const ids = new Set<string>();
    for (const row of data) {
      if (row.blocker_id === me) ids.add(row.blocked_id);
      if (row.blocked_id === me) ids.add(row.blocker_id);
    }
    return [...ids];
  }

  async reportUser(
    targetID: string,
    category: 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'other',
    text: string,
  ): Promise<void> {
    const { data: session } = await supabase.auth.getSession();
    const me = session.session?.user?.id;
    if (!me) throw new Error('Not signed in');
    const { error } = await supabase.from('reports').insert({
      reporter_id: me,
      reported_id: targetID,
      reason_category: category,
      reason_text: text,
    });
    if (error) throw error;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/supabaseModeration.ts
git commit -m "feat: implement SupabaseModeration (block + report)"
```

---

### Task A4 — Wire moderation service into ServicesContext

**Files:**
- Modify: `src/services/ServicesContext.tsx`

- [ ] **Step 1: Add the moderation service to context**

Edit `ServicesContext.tsx` (`src/services/ServicesContext.tsx`):

a) Add to imports at top:
```typescript
import { SupabaseModeration } from './supabaseModeration';
import type { ModerationService } from './types';
```

b) Add `moderation: ModerationService` to the `ServicesValue` interface:
```typescript
interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  moderation: ModerationService;  // ← new
  // ... rest unchanged
}
```

c) Add a ref for it inside `ServicesProvider`:
```typescript
const moderationRef = useRef<SupabaseModeration>(new SupabaseModeration());
```

d) Add it to the `value` object returned from `useMemo`:
```typescript
const value = useMemo<ServicesValue>(
  () => ({
    auth: authRef.current,
    matching: matchingRef.current,
    messaging: messagingRef.current,
    moderation: moderationRef.current,  // ← new
    // ... rest unchanged
  }),
  [/* deps */],
);
```

- [ ] **Step 2: Commit**

```bash
git add src/services/ServicesContext.tsx
git commit -m "feat: wire moderation service into context"
```

---

### Task A5 — Filter blocks from candidate deck and conversations

**Files:**
- Modify: `src/services/supabaseMatching.ts`
- Modify: `src/services/supabaseMessaging.ts`

- [ ] **Step 1: Filter blocks in `fetchCandidates`**

In `src/services/supabaseMatching.ts`, modify the `fetchCandidates` method. After fetching swipes, also fetch blocks and exclude those user IDs:

Replace the body of `fetchCandidates(forUser: User): Promise<User[]>` with:

```typescript
async fetchCandidates(forUser: User): Promise<User[]> {
  const [profilesRes, swipesRes, blocksRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('is_active', true).neq('id', forUser.id),
    supabase.from('swipes').select('target_id').eq('swiper_id', forUser.id).eq('action', 'like'),
    supabase.from('blocks').select('blocker_id, blocked_id'),
  ]);

  if (profilesRes.error) throw profilesRes.error;
  if (swipesRes.error) throw swipesRes.error;
  if (blocksRes.error) throw blocksRes.error;

  const profiles = profilesRes.data ?? [];
  const liked = new Set((swipesRes.data ?? []).map((s) => s.target_id));

  // Compute users blocked in either direction. RLS only returns blocks where I'm a party,
  // so the "other side" of each block is someone I should not see.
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
```

- [ ] **Step 2: Filter blocks in `fetchConversations`**

In `src/services/supabaseMessaging.ts`, modify `fetchConversations` to exclude conversations with blocked users. Replace the method body with:

```typescript
async fetchConversations(userID: string): Promise<Conversation[]> {
  const [matchesRes, blocksRes] = await Promise.all([
    supabase
      .from('matches')
      .select('user_a_id, user_b_id, conversation_id, conversations(*)')
      .or(`user_a_id.eq.${userID},user_b_id.eq.${userID}`),
    supabase.from('blocks').select('blocker_id, blocked_id'),
  ]);

  if (matchesRes.error) throw matchesRes.error;
  if (blocksRes.error) throw blocksRes.error;

  const blockedIDs = new Set<string>();
  for (const row of blocksRes.data ?? []) {
    if (row.blocker_id === userID) blockedIDs.add(row.blocked_id);
    if (row.blocked_id === userID) blockedIDs.add(row.blocker_id);
  }

  return (matchesRes.data ?? [])
    .map((row: any): Conversation | null => {
      const c = row.conversations;
      if (!c) return null;
      const partnerID = row.user_a_id === userID ? row.user_b_id : row.user_a_id;
      if (blockedIDs.has(partnerID)) return null;
      return {
        id: c.id,
        participantIDs: [row.user_a_id, row.user_b_id],
        lastMessage: c.last_message ?? '',
        lastMessageTimestamp: new Date(c.last_message_timestamp).getTime(),
        assignedPrompts: c.assigned_prompts ?? [],
      };
    })
    .filter((c): c is Conversation => c !== null)
    .sort((a, b) => b.lastMessageTimestamp - a.lastMessageTimestamp);
}
```

- [ ] **Step 3: Typecheck and commit**

```bash
npx tsc --noEmit
git add src/services/supabaseMatching.ts src/services/supabaseMessaging.ts
git commit -m "feat: filter blocked users from deck and conversations"
```

---

### Task A6 — Block + Report buttons on profile view

**Files:**
- Modify: `app/profile/[id].tsx`

- [ ] **Step 1: Add block + report buttons**

Replace the entire contents of `app/profile/[id].tsx` with:

```typescript
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import type { User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';
import { rowToUser } from '@/src/services/supabaseAuth';
import { supabase } from '@/src/services/supabase';

export default function PublicProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { allUsers, moderation, currentUser } = useServices();
  const [user, setUser] = useState<User | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    const cached = allUsers.find((u) => u.id === id);
    if (cached) {
      setUser(cached);
      return;
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setUser(rowToUser(data));
        else setNotFound(true);
      });
  }, [id, allUsers]);

  const confirmBlock = () => {
    if (!user) return;
    Alert.alert(
      `Block ${user.name}?`,
      'They will no longer appear in your deck or conversations, and you won’t appear in theirs. Any existing match between you will be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              await moderation.blockUser(user.id);
              router.replace('/(tabs)/connections');
            } catch (e: any) {
              Alert.alert('Could not block', e?.message ?? 'Try again.');
            }
          },
        },
      ],
    );
  };

  const openReport = () => {
    if (!user) return;
    router.push(`/report/${user.id}` as never);
  };

  if (notFound) {
    return (
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Profile' }} />
        <View style={styles.center}>
          <Text style={styles.title}>Profile not available</Text>
          <Text style={styles.sub}>This account may have been deleted.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Profile' }} />
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const isSelf = currentUser?.id === user.id;

  return (
    <SafeAreaView style={styles.root}>
      <Stack.Screen options={{ title: user.name }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <DiscoverCard user={user} />
        {user.intent.length > 0 && (
          <>
            <Text style={styles.section}>Looking for</Text>
            <Text style={styles.body}>{user.intent}</Text>
          </>
        )}
        {!isSelf && (
          <View style={styles.modActions}>
            <PrimaryButton title={`Block ${user.name}`} onPress={confirmBlock} variant="outlined" />
            <Text style={styles.reportLink} onPress={openReport}>
              Report this user
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: Spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  title: { ...Type.headline(22), color: Colors.textPrimary },
  sub: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  section: { ...Type.label(), color: Colors.textSecondary, marginTop: Spacing.sm },
  body: { ...Type.body(), color: Colors.textPrimary },
  modActions: { marginTop: Spacing.lg, gap: Spacing.md, alignItems: 'center' },
  reportLink: { ...Type.micro(), color: Colors.accentSecondary, textDecorationLine: 'underline' },
});
```

- [ ] **Step 2: Commit**

```bash
git add app/profile/[id].tsx
git commit -m "feat: add Block + Report links to profile view"
```

---

### Task A7 — Report submission screen

**Files:**
- Create: `app/report/[id].tsx`

- [ ] **Step 1: Create the report screen**

```typescript
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { useServices } from '@/src/services/ServicesContext';

type Category = 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'other';

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'spam', label: 'Spam or scam' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'harassment', label: 'Harassment or threats' },
  { value: 'fake', label: 'Fake profile' },
  { value: 'other', label: 'Other' },
];

export default function ReportUser() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { moderation } = useServices();
  const [category, setCategory] = useState<Category | null>(null);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!id || !category) return;
    setSubmitting(true);
    try {
      await moderation.reportUser(id, category, text.trim());
      Alert.alert('Thanks for letting us know', 'We’ll review this report.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      setSubmitting(false);
      Alert.alert('Could not submit', e?.message ?? 'Try again.');
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <Stack.Screen options={{ title: 'Report user' }} />
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <Text style={styles.section}>Why are you reporting this user?</Text>
          {CATEGORIES.map((c) => {
            const sel = category === c.value;
            return (
              <Pressable
                key={c.value}
                onPress={() => setCategory(c.value)}
                style={[styles.card, sel && styles.cardSelected]}>
                <Text style={[styles.cardLabel, sel && { color: '#FFFFFF' }]}>{c.label}</Text>
                {sel && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          })}
          <Text style={styles.section}>Anything else? (optional)</Text>
          <TextInput
            value={text}
            onChangeText={(t) => setText(t.slice(0, 500))}
            placeholder="Add context to help us review the report"
            placeholderTextColor={Colors.textSecondary}
            style={styles.input}
            multiline
            textAlignVertical="top"
          />
          <View style={{ height: Spacing.lg }} />
          {submitting ? (
            <ActivityIndicator color={Colors.accent} />
          ) : (
            <PrimaryButton title="Submit report" onPress={submit} disabled={!category} />
          )}
        </ScrollView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.sm, gap: Spacing.xs },
  section: { ...Type.label(), color: Colors.textSecondary, marginTop: Spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardSelected: { backgroundColor: 'rgba(108, 99, 255, 0.2)', borderColor: Colors.accent },
  cardLabel: { ...Type.body(), color: Colors.textPrimary, flex: 1 },
  check: { color: Colors.accent, fontSize: 18, fontWeight: '700' },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
    minHeight: 120,
  },
});
```

- [ ] **Step 2: Register the new route in root layout**

Edit `app/_layout.tsx`. Add a new `<Stack.Screen>` entry alongside the others:

```typescript
<Stack.Screen
  name="report/[id]"
  options={{
    headerShown: true,
    headerStyle: { backgroundColor: '#0A0A0A' },
    headerTintColor: '#FFFFFF',
  }}
/>
```

- [ ] **Step 3: Typecheck and commit**

```bash
npx tsc --noEmit
git add app/report/[id].tsx app/_layout.tsx
git commit -m "feat: add report submission screen + route"
```

---

### Task A8 — Block/Report E2E test

- [ ] **Step 1: Reload Expo Go on both phones**

- [ ] **Step 2: Test block flow**

Using two test accounts (yours + a friend's, or two of your own emails):
1. Sign in as User A. Right-swipe User B. Have B right-swipe A → match created.
2. As A, open Connections → tap the chat with B → tap the header (name + avatar) to open B's profile.
3. Scroll to the bottom → tap "Block {name}" → confirm.
4. App returns to Connections. The chat with B is gone.
5. Open Supabase Table Editor: `blocks` should have a row `(A, B)`. `matches` row between A and B should be deleted.
6. Reload Expo Go as B. B's Connections should also no longer show the chat with A. B's Discover deck should not show A. A's Discover deck should not show B.

- [ ] **Step 3: Test report flow**

1. Sign in as User A. Open any other user's profile (B for example).
2. Tap "Report this user" → opens the report form.
3. Pick a category, optionally add text → tap Submit.
4. See the "Thanks for letting us know" alert, return to the profile screen.
5. Open Supabase Table Editor: `reports` should have a new row with your `reporter_id`, target's `reported_id`, category, and text.

---

## Part B — Push Notifications

### Task B1 — Install Expo Notifications

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install packages**

```bash
cd C:\Users\typur\arete_rn
npx expo install expo-notifications expo-device
```

- [ ] **Step 2: Configure notification settings in app.json**

Add the `notification` and `plugins` (already there) entries to `app.json`. Find the `"expo": { ... }` block, and add:

```json
"notification": {
  "icon": "./assets/images/icon.png",
  "color": "#6C63FF"
}
```

Also add `"expo-notifications"` to the `plugins` array (it should already be there if you installed via `expo install`, but verify):

```json
"plugins": [
  "expo-router",
  "expo-font",
  ["expo-splash-screen", { /* ... */ }],
  "expo-notifications"
]
```

- [ ] **Step 3: Initialize EAS project (one-time)**

```bash
npx eas init
```

Follow prompts. Sign in to Expo if asked. This adds a `"extra": { "eas": { "projectId": "..." } }` block to `app.json`. You need this projectId for push tokens.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json app.json
git commit -m "chore: install expo-notifications + init EAS project"
```

---

### Task B2 — SQL: add push token column + Expo Push API call function

**Files:**
- Create: `supabase/08_push_notifications.sql`

- [ ] **Step 1: Verify pg_net is available**

In Supabase dashboard → Database → Extensions → search for `pg_net`. If it's listed as "Available," click to enable. If it shows "Enabled," skip.

- [ ] **Step 2: Create the SQL file**

```sql
-- Add the push token column to profiles. Nullable so existing rows are fine.
alter table public.profiles add column if not exists expo_push_token text;

-- Helper: send a push via Expo's API. Returns the request id from pg_net.
-- Skips if recipient has no token.
create or replace function public.send_expo_push(
  recipient_id uuid,
  title text,
  body text,
  data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  token text;
begin
  select expo_push_token into token from public.profiles where id = recipient_id;
  if token is null or token = '' then return; end if;

  -- Fire-and-forget POST to Expo's push API.
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
    body := jsonb_build_object(
      'to', token,
      'title', title,
      'body', body,
      'data', data,
      'sound', 'default'
    )
  );
end;
$$;

-- Trigger: on a new message, push to everyone in the conversation except the sender.
create or replace function public.on_new_message_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sender_name text;
  recipient uuid;
begin
  select name into sender_name from public.profiles where id = new.sender_id;

  -- Find the other participant via the match for this conversation.
  for recipient in
    select case when m.user_a_id = new.sender_id then m.user_b_id else m.user_a_id end
    from public.matches m
    where m.conversation_id = new.conversation_id
  loop
    perform public.send_expo_push(
      recipient,
      coalesce(sender_name, 'New message'),
      new.text,
      jsonb_build_object('type', 'message', 'conversation_id', new.conversation_id)
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_message_push on public.messages;
create trigger trg_message_push
after insert on public.messages
for each row execute function public.on_new_message_push();

-- Trigger: on a new match, push to both parties.
create or replace function public.on_new_match_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  name_a text;
  name_b text;
begin
  select name into name_a from public.profiles where id = new.user_a_id;
  select name into name_b from public.profiles where id = new.user_b_id;

  perform public.send_expo_push(
    new.user_a_id,
    'You matched!',
    'You matched with ' || coalesce(name_b, 'someone'),
    jsonb_build_object('type', 'match', 'conversation_id', new.conversation_id)
  );
  perform public.send_expo_push(
    new.user_b_id,
    'You matched!',
    'You matched with ' || coalesce(name_a, 'someone'),
    jsonb_build_object('type', 'match', 'conversation_id', new.conversation_id)
  );
  return new;
end;
$$;

drop trigger if exists trg_match_push on public.matches;
create trigger trg_match_push
after insert on public.matches
for each row execute function public.on_new_match_push();
```

- [ ] **Step 3: Run in Supabase SQL Editor**

Paste → Run. Expected: "Success."

- [ ] **Step 4: Commit**

```bash
git add supabase/08_push_notifications.sql
git commit -m "feat: add push token column + Expo Push API triggers"
```

---

### Task B3 — Push notification registration helper

**Files:**
- Create: `src/services/pushNotifications.ts`

- [ ] **Step 1: Create the helper**

```typescript
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Set the foreground handler so notifications still show a banner when the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications(userID: string): Promise<void> {
  if (!Device.isDevice) {
    // Simulators don't get push. Bail quietly.
    return;
  }

  // Request permission. iOS shows the dialog the first time.
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    // User said no — that's fine, just don't register.
    return;
  }

  // Android needs a channel; iOS doesn't.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
    });
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as any).easConfig?.projectId;

  if (!projectId) {
    console.warn('No EAS projectId — push token cannot be obtained');
    return;
  }

  const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
  const token = tokenResponse.data;

  // Save to profile. Upsert avoids errors if the row already exists.
  await supabase
    .from('profiles')
    .update({ expo_push_token: token })
    .eq('id', userID);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/pushNotifications.ts
git commit -m "feat: add push notification registration helper"
```

---

### Task B4 — Register the token on sign-in

**Files:**
- Modify: `src/services/ServicesContext.tsx`

- [ ] **Step 1: Add a `useEffect` that fires when `currentUser` becomes non-null**

In `ServicesContext.tsx`, find the existing `useEffect` block that subscribes to `supabase.auth.onAuthStateChange`. After that block, add a second `useEffect`:

```typescript
useEffect(() => {
  if (!currentUser) return;
  // Fire-and-forget. If user declines permission this is a silent no-op.
  registerForPushNotifications(currentUser.id).catch((e) => {
    console.warn('Push registration failed', e);
  });
}, [currentUser]);
```

Also add the import at the top of the file:
```typescript
import { registerForPushNotifications } from './pushNotifications';
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: `EXIT=0`.

- [ ] **Step 3: Commit**

```bash
git add src/services/ServicesContext.tsx
git commit -m "feat: register push token on sign-in"
```

---

### Task B5 — Push notification E2E test

- [ ] **Step 1: Reload Expo Go on a real device (not simulator)**

You need a physical iPhone. Simulators can't receive push.

- [ ] **Step 2: Verify permission prompt appears on first launch after sign-in**

After signing in, iOS should pop up: "Arete Would Like to Send You Notifications." Tap **Allow**.

- [ ] **Step 3: Verify the token saved**

In Supabase dashboard → Table Editor → `profiles` → find your row → the `expo_push_token` column should now be populated (a long string starting with `ExponentPushToken[...]`).

- [ ] **Step 4: Test new-message push**

With phones A (yours) and B (another test account):
1. Both signed in, both have tokens.
2. Have A and B mutually match (so they share a conversation).
3. Close the app on B (swipe up from app switcher, NOT just background it).
4. From A, send a message in the chat.
5. Within ~5 seconds, B's iPhone should display a push notification: "{A's name}" / "{the message text}".
6. Tap the notification → opens Expo Go and loads the app.

- [ ] **Step 5: Test new-match push**

1. Sign out and sign in as a fresh test user C.
2. Get C's app to a state where they appear in B's deck (and vice versa).
3. Close the app on both phones.
4. Open A's phone (or whichever has access), and have them right-swipe each other on Discover so a mutual match fires.

Or simpler: from any test phone, right-swipe a user who has previously right-swiped you. The match insert triggers the push to both parties.

- [ ] **Step 6: If pushes don't arrive**

Common causes:
- **Token missing from profile** → `registerForPushNotifications` failed silently. Check Expo Go console.
- **pg_net errors in trigger** → check Supabase logs (Project → Logs). Look for net.http_post errors.
- **Permission denied by user** → iOS Settings → Notifications → Expo Go → toggle Allow Notifications on.
- **Notification arrives but app doesn't open the right screen** → that's a deep-linking issue, can defer.

---

## What's Done When Both Plans Complete

- [ ] Profile view has Block + Report buttons
- [ ] Blocking removes the user from your deck and conversations (cascading) and deletes the match
- [ ] Reports go to a `reports` table for manual review
- [ ] Real-device users receive push notifications for new messages and new matches
- [ ] App Store moderation requirements are satisfied
- [ ] Retention loop closed — users no longer need to open the app to know about activity
