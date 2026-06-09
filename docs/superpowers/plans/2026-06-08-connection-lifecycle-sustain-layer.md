# Connection Lifecycle — Sustain Layer (Phase 0 + 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Arete connections stop fizzling after the match by adding a reusable shared-prompt opener/beat, tap-back reactions, relationship-health visibility on the Friends tab, a celebratory match moment, and calm event-based nudges.

**Architecture:** Extends the existing service-injection pattern (`src/services`), Supabase Postgres + RLS, and Expo Router screens. The conversation-prompt system **reuses the existing `standing_questions` + `profiles.saved_answer` infrastructure** (adds rotation + in-chat surfacing) rather than introducing a parallel table. Reactions and Friends-health add two small tables. All surfaces stay strictly 1:1 — no feed, no public surface.

**Tech Stack:** Expo 56 / React Native 0.81 / expo-router 6 / TypeScript 5.9, Supabase (`@supabase/supabase-js` 2), Postgres RLS + `pg_cron` + `pg_net`, `react-native-reanimated` 4, `expo-haptics`.

**Verification model (IMPORTANT — read before executing):** This project has **no test runner** (`package.json` has only `lint`/`start`). Per `AGENTS.md`, the gates are:
1. `npx tsc --noEmit` — must report no errors.
2. `npx expo lint` — must introduce no new errors.
3. **Manual simulator verification by the user** — each task lists exactly what to look for. Surface these clearly; the user runs them.
4. **SQL migrations are applied by the user** in the Supabase dashboard (SQL editor). Migrations live as numbered files at the `supabase/` root (next numbers: 19, 20, …). There is no `supabase/migrations/` subdir.

Do not claim a task "done" without the `tsc` result. Pre-launch with ~zero users — clean breaking changes are fine; no backfill needed.

**Execution order:** Milestones are independently shippable and ordered by impact. Within a milestone, do tasks in order. Branch is already `feat/connection-lifecycle`.

---

## File Structure

**New files**
- `supabase/19_standing_question_rotation.sql` — seed prompt pool + rotation fn + weekly cron
- `supabase/20_message_reactions.sql` — reactions table, RLS, realtime
- `supabase/21_conversation_last_sender.sql` — `last_message_sender_id` + trigger update
- `supabase/22_beat_and_turn_nudges.sql` — weekly-question push + (gated) your-turn reminder
- `src/features/conversations/ConversationPromptCard.tsx` — in-chat opener/beat card
- `src/features/conversations/ReactionBar.tsx` — tap-back emoji picker row

**Modified files**
- `src/models/types.ts` — add `Reaction`; add `lastMessageSenderID` to `Conversation`
- `src/services/types.ts` — add reaction methods to `MessagingService`
- `src/services/supabaseMessaging.ts` — reaction impl + map `last_message_sender_id`
- `src/features/conversations/useChat.ts` — reactions state + `toggleReaction`
- `app/chat/[id].tsx` — opener/beat card, reactions on bubbles
- `src/features/conversations/ChatContextCard.tsx` — hierarchy restyle (B2)
- `src/features/conversations/ConversationRow.tsx` — your-turn / cooling / new states (E1)
- `app/(tabs)/connections.tsx` — ordering + scarcity framing (C4)
- `src/features/discover/MatchOverlayScreen.tsx` — entrance animation + haptic (A1)
- `src/constants/config.ts` — remove dead `SHOW_LEGACY_PROMPTS` flag

> **Note on A2 (one-tap unlock):** already satisfied — [app/match/[id]/unlock.tsx:58](app/match/[id]/unlock.tsx#L58) pre-fills `currentUser.savedAnswer` and the CTA submits in one tap. No task needed.

---

## Milestone A — Conversation prompt system (B1 + C1)

The single rotating prompt that serves as both the opener (new chats) and the beat (existing chats). Reuses `standing_questions` (the active row = the current prompt) and `profiles.saved_answer` (the user's reusable, editable answer).

### Task A1: Migration — prompt pool + rotation + weekly cron

**Files:**
- Create: `supabase/19_standing_question_rotation.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 19_standing_question_rotation.sql
-- Grows the standing_questions pool and adds weekly rotation so the active row
-- (the "current conversation prompt") cycles on a set cadence. One active row is
-- still enforced by standing_questions_one_active_idx (from migration 17).

-- Seed additional prompts (active = false; the partial unique index only constrains
-- active = true rows, so multiple inactive rows are fine).
insert into public.standing_questions (text, active) values
  ('What are you building or working on right now?', false),
  ('What problem can you not stop thinking about this week?', false),
  ('What''s a belief you hold that most people in your field would push back on?', false),
  ('What would you work on if you knew it couldn''t fail?', false),
  ('What are you trying to figure out right now?', false);

-- Rotate the active question to the next one by created_at, wrapping to the earliest.
-- Two separate UPDATEs each satisfy the one-active partial unique index.
create or replace function public.rotate_standing_question()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cur_created timestamptz;
  next_id uuid;
begin
  select created_at into cur_created from public.standing_questions where active limit 1;

  select id into next_id
    from public.standing_questions
   where created_at > coalesce(cur_created, '-infinity'::timestamptz)
   order by created_at asc
   limit 1;

  if next_id is null then
    select id into next_id from public.standing_questions order by created_at asc limit 1;
  end if;

  update public.standing_questions set active = false where active;
  update public.standing_questions set active = true where id = next_id;
end;
$$;

-- Weekly rotation (Wednesdays 19:00 UTC, matching the match-cap reset cadence).
-- Prerequisite: pg_cron extension enabled (already enabled for migration 10).
do $$
begin
  perform cron.unschedule('weekly-standing-question-rotate');
exception when others then
  null;
end $$;

select cron.schedule(
  'weekly-standing-question-rotate',
  '0 19 * * 3',
  $$ select public.rotate_standing_question(); $$
);
```

- [ ] **Step 2: Apply migration (manual gate)**

In Supabase dashboard → SQL editor, paste and run `supabase/19_standing_question_rotation.sql`.
Expected: success; `select count(*) from standing_questions;` returns 6; exactly one row has `active = true`.

- [ ] **Step 3: Smoke-test rotation (manual gate)**

Run `select public.rotate_standing_question(); select text from standing_questions where active;` twice.
Expected: the active question text changes each call and never errors on the one-active index.

- [ ] **Step 4: Commit**

```bash
git add supabase/19_standing_question_rotation.sql
git commit -m "feat(prompts): seed prompt pool + weekly standing-question rotation"
```

### Task A2: ConversationPromptCard component

A card shown in chat that displays the current prompt and a one-tap "Use my answer" that drops the user's saved answer into the input. If the user has no saved answer, it links to where they can write one.

**Files:**
- Create: `src/features/conversations/ConversationPromptCard.tsx`

- [ ] **Step 1: Write the component**

```tsx
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  question: string;
  /** The current user's reusable saved answer (null if they haven't written one). */
  savedAnswer: string | null;
  /** Drop the saved answer into the chat input (one-tap opener / beat reply). */
  onUseAnswer: (answer: string) => void;
  /** Navigate to where the user can write/edit their saved answer. */
  onWriteAnswer: () => void;
  /** "opener" (new chat) tweaks the heading vs. "beat" (existing chat). */
  variant: 'opener' | 'beat';
}

export function ConversationPromptCard({
  question,
  savedAnswer,
  onUseAnswer,
  onWriteAnswer,
  variant,
}: Props) {
  const heading = variant === 'opener' ? 'BREAK THE ICE' : 'THIS WEEK';
  const hasAnswer = !!savedAnswer && savedAnswer.trim().length > 0;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{heading}</Text>
      <Text style={styles.question}>{question}</Text>
      {hasAnswer ? (
        <Pressable style={styles.cta} onPress={() => onUseAnswer(savedAnswer!)}>
          <Text style={styles.ctaText}>Use my answer</Text>
        </Pressable>
      ) : (
        <Pressable style={styles.ctaGhost} onPress={onWriteAnswer}>
          <Text style={styles.ctaGhostText}>Write your answer</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    padding: Spacing.sm,
    marginBottom: Spacing.xs,
    gap: 6,
  },
  heading: { ...Type.micro(), color: Colors.accent, letterSpacing: 1 },
  question: { ...Type.body(15), color: Colors.ink },
  cta: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.ink,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    borderRadius: Radius.button,
    marginTop: 4,
  },
  ctaText: { ...Type.label(), fontSize: 13, color: Colors.surface },
  ctaGhost: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginTop: 2,
  },
  ctaGhostText: { ...Type.label(), fontSize: 13, color: Colors.accent },
});
```

- [ ] **Step 2: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/conversations/ConversationPromptCard.tsx
git commit -m "feat(prompts): add ConversationPromptCard (opener/beat)"
```

### Task A3: Wire the prompt card into chat + remove dead flag

Replace the disabled `SHOW_LEGACY_PROMPTS` block with the prompt card. Show `variant="opener"` when the conversation has no messages yet; otherwise `variant="beat"`. The card sits just above the input row so "Use my answer" feels connected to sending.

**Files:**
- Modify: `app/chat/[id].tsx`
- Modify: `src/constants/config.ts`

- [ ] **Step 1: Remove the dead flag**

In `src/constants/config.ts`, delete the `SHOW_LEGACY_PROMPTS` line so the object reads:

```ts
export const FeatureFlags = {
  SHOW_MEET_NUDGE: false,
} as const;
```

- [ ] **Step 2: Replace the legacy prompt block in `app/chat/[id].tsx`**

Update imports — remove the `PromptCard` import and `FeatureFlags`-gated prompt usage, add the new card and prompt data from context:

Replace the import line
```tsx
import { PromptCard } from '@/src/features/conversations/PromptCard';
```
with
```tsx
import { ConversationPromptCard } from '@/src/features/conversations/ConversationPromptCard';
```

In the component body, after `const { currentUser, allUsers } = useServices();`, also pull the standing question:
```tsx
const { currentUser, allUsers, standingQuestion } = useServices();
```

Replace the legacy prompt block (the `{FeatureFlags.SHOW_LEGACY_PROMPTS && chat.showPrompts && ( … )}` JSX, lines ~98–104) with:
```tsx
{standingQuestion && (
  <View style={styles.promptStack}>
    <ConversationPromptCard
      question={standingQuestion.text}
      savedAnswer={currentUser.savedAnswer}
      variant={chat.messages.length === 0 ? 'opener' : 'beat'}
      onUseAnswer={(a) => chat.setInput(a)}
      onWriteAnswer={() =>
        chat.match
          ? router.push(`/match/${chat.match.id}/unlock` as never)
          : undefined
      }
    />
  </View>
)}
```

- [ ] **Step 3: Verify typecheck + lint**

Run: `npx tsc --noEmit` then `npx expo lint`
Expected: no errors. (`PromptCard`, `useChat.showPrompts`/`prompts` may now be unused — that is fine; they remain exported for potential reuse. If lint flags an unused import in `[id].tsx`, remove it.)

- [ ] **Step 4: Manual simulator verification**

1. Open a brand-new match's chat → card reads "BREAK THE ICE" with the active prompt. Tap **Use my answer** → your saved answer fills the input → send it.
2. Reopen an existing chat that has messages → card reads "THIS WEEK" with the same prompt.
3. A user with no saved answer sees **Write your answer** → tapping routes to the unlock/answer screen.

- [ ] **Step 5: Commit**

```bash
git add app/chat/[id].tsx src/constants/config.ts
git commit -m "feat(prompts): surface reusable opener/beat in chat; drop legacy prompts flag"
```

---

## Milestone B — Tap-back reactions (C2)

The tiniest sustain behavior: a one-tap reaction keeps a thread warm when there's nothing to type. Private, 1:1.

### Task B1: Migration — message_reactions table

`conversation_id` is denormalized onto the row so RLS and the realtime filter are simple.

**Files:**
- Create: `supabase/20_message_reactions.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 20_message_reactions.sql
-- One reaction per (message, user). Re-reacting replaces the emoji (upsert).
create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index message_reactions_conv_idx on public.message_reactions (conversation_id);

alter table public.message_reactions enable row level security;

-- Read if you're a participant of the conversation's match.
create policy message_reactions_select on public.message_reactions
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.conversation_id = message_reactions.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- Insert/update only your own reaction, and only in a conversation you're in.
create policy message_reactions_insert on public.message_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.conversation_id = message_reactions.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

create policy message_reactions_update on public.message_reactions
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy message_reactions_delete on public.message_reactions
  for delete to authenticated
  using (user_id = auth.uid());

-- Realtime so the partner sees reactions live.
alter publication supabase_realtime add table public.message_reactions;
```

- [ ] **Step 2: Apply migration (manual gate)**

Run `supabase/20_message_reactions.sql` in the SQL editor.
Expected: success; table `message_reactions` exists with RLS enabled and 4 policies.

- [ ] **Step 3: Commit**

```bash
git add supabase/20_message_reactions.sql
git commit -m "feat(reactions): add message_reactions table, RLS, realtime"
```

### Task B2: Reaction model + service interface

**Files:**
- Modify: `src/models/types.ts`
- Modify: `src/services/types.ts`

- [ ] **Step 1: Add the `Reaction` model**

Append to `src/models/types.ts`:
```ts
export interface Reaction {
  messageID: string;
  userID: string;
  emoji: string;
}
```

- [ ] **Step 2: Extend `MessagingService`**

In `src/services/types.ts`, add to the import:
```ts
import type { Conversation, Match, Message, Reaction, StandingQuestion, User } from '@/src/models/types';
```
Add these methods to the `MessagingService` interface (after `fetchMatchCreatedAt`):
```ts
  // All reactions in a conversation (RLS-scoped to participants).
  fetchReactions(conversationID: string): Promise<Reaction[]>;
  // Upsert the caller's reaction on a message (replaces any prior emoji).
  setReaction(messageID: string, conversationID: string, userID: string, emoji: string): Promise<void>;
  // Remove the caller's reaction from a message.
  clearReaction(messageID: string, userID: string): Promise<void>;
  // Fires onChange() on any reaction insert/update/delete in the conversation. Returns unsubscribe.
  subscribeToReactions(conversationID: string, onChange: () => void): () => void;
```

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: errors only in `supabaseMessaging.ts` ("does not implement … fetchReactions"). That's expected — implemented next task. Do NOT commit yet.

### Task B3: Implement reactions in SupabaseMessaging

**Files:**
- Modify: `src/services/supabaseMessaging.ts`

- [ ] **Step 1: Update imports**

```ts
import type { Conversation, Message, Reaction } from '@/src/models/types';
```

- [ ] **Step 2: Add the methods inside the `SupabaseMessaging` class** (after `fetchMatchCreatedAt`)

```ts
  async fetchReactions(conversationID: string): Promise<Reaction[]> {
    const { data, error } = await supabase
      .from('message_reactions')
      .select('message_id, user_id, emoji')
      .eq('conversation_id', conversationID);
    if (error) throw error;
    return (data ?? []).map((r: any) => ({
      messageID: r.message_id,
      userID: r.user_id,
      emoji: r.emoji,
    }));
  }

  async setReaction(
    messageID: string,
    conversationID: string,
    userID: string,
    emoji: string,
  ): Promise<void> {
    const { error } = await supabase
      .from('message_reactions')
      .upsert(
        { message_id: messageID, conversation_id: conversationID, user_id: userID, emoji },
        { onConflict: 'message_id,user_id' },
      );
    if (error) throw error;
  }

  async clearReaction(messageID: string, userID: string): Promise<void> {
    const { error } = await supabase
      .from('message_reactions')
      .delete()
      .eq('message_id', messageID)
      .eq('user_id', userID);
    if (error) throw error;
  }

  subscribeToReactions(conversationID: string, onChange: () => void): () => void {
    const channel = supabase
      .channel(`reactions:${conversationID}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_reactions',
          filter: `conversation_id=eq.${conversationID}`,
        },
        () => onChange(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }
```

- [ ] **Step 3: Verify typecheck + lint**

Run: `npx tsc --noEmit` then `npx expo lint`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/models/types.ts src/services/types.ts src/services/supabaseMessaging.ts
git commit -m "feat(reactions): model + messaging service methods"
```

### Task B4: useChat — reactions state + toggle

**Files:**
- Modify: `src/features/conversations/useChat.ts`

- [ ] **Step 1: Add reactions import + state + load/subscribe + toggle**

Update the model import:
```ts
import type { Conversation, Match, Message, Reaction } from '@/src/models/types';
```

Add state after `const [input, setInput] = useState('');`:
```ts
  const [reactions, setReactions] = useState<Reaction[]>([]);
```

Add a load + subscribe effect after the existing message-subscribe effect:
```ts
  useEffect(() => {
    if (!currentUser) return;
    const refetch = () => messaging.fetchReactions(conversationID).then(setReactions);
    refetch();
    const unsub = messaging.subscribeToReactions(conversationID, refetch);
    return unsub;
  }, [conversationID, currentUser, messaging]);
```

Add the toggle handler after `send`:
```ts
  const toggleReaction = async (messageID: string, emoji: string) => {
    if (!currentUser) return;
    const mine = reactions.find((r) => r.messageID === messageID && r.userID === currentUser.id);
    if (mine && mine.emoji === emoji) {
      setReactions((prev) =>
        prev.filter((r) => !(r.messageID === messageID && r.userID === currentUser.id)),
      );
      await messaging.clearReaction(messageID, currentUser.id);
    } else {
      setReactions((prev) => [
        ...prev.filter((r) => !(r.messageID === messageID && r.userID === currentUser.id)),
        { messageID, userID: currentUser.id, emoji },
      ]);
      await messaging.setReaction(messageID, conversationID, currentUser.id, emoji);
    }
  };
```

Add `reactions` and `toggleReaction` to the returned object:
```ts
    reactions,
    toggleReaction,
```

- [ ] **Step 2: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/conversations/useChat.ts
git commit -m "feat(reactions): load, subscribe, and toggle reactions in useChat"
```

### Task B5: Reaction UI — ReactionBar + MessageBubble

**Files:**
- Create: `src/features/conversations/ReactionBar.tsx`
- Modify: `app/chat/[id].tsx` (the inline `MessageBubble` + FlatList renderItem)

- [ ] **Step 1: Create the ReactionBar**

```tsx
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native';
import { Colors, Radius, Spacing } from '@/src/constants/theme';

export const REACTION_EMOJIS = ['❤️', '🔥', '👏', '😂', '💡'] as const;

export function ReactionBar({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <View style={styles.bar}>
      {REACTION_EMOJIS.map((e) => (
        <Pressable key={e} hitSlop={6} onPress={() => onPick(e)} style={styles.btn}>
          <Text style={styles.emoji}>{e}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.button,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  btn: { paddingHorizontal: 2 },
  emoji: { fontSize: 22 },
});
```

- [ ] **Step 2: Update `app/chat/[id].tsx` to render reactions + open the bar on long-press**

Add imports:
```tsx
import * as Haptics from 'expo-haptics';
import { ReactionBar } from '@/src/features/conversations/ReactionBar';
import type { Reaction } from '@/src/models/types';
```

Add a state for which message's bar is open, near the other hooks:
```tsx
const [reactingTo, setReactingTo] = useState<string | null>(null);
```

Replace the FlatList `renderItem` (line ~95) with:
```tsx
renderItem={({ item }) => {
  const myReaction =
    chat.reactions.find((r) => r.messageID === item.id && r.userID === currentUser.id)?.emoji ?? null;
  const partnerReaction =
    chat.reactions.find((r) => r.messageID === item.id && r.userID !== currentUser.id)?.emoji ?? null;
  return (
    <MessageBubble
      msg={item}
      isMe={item.senderID === currentUser.id}
      myReaction={myReaction}
      partnerReaction={partnerReaction}
      barOpen={reactingTo === item.id}
      onLongPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setReactingTo((prev) => (prev === item.id ? null : item.id));
      }}
      onPick={(emoji) => {
        chat.toggleReaction(item.id, emoji);
        setReactingTo(null);
      }}
    />
  );
}}
```

Replace the inline `MessageBubble` function (lines ~131–139) with:
```tsx
function MessageBubble({
  msg,
  isMe,
  myReaction,
  partnerReaction,
  barOpen,
  onLongPress,
  onPick,
}: {
  msg: Message;
  isMe: boolean;
  myReaction: string | null;
  partnerReaction: string | null;
  barOpen: boolean;
  onLongPress: () => void;
  onPick: (emoji: string) => void;
}) {
  const reactions = [partnerReaction, myReaction].filter(Boolean) as string[];
  return (
    <View style={[styles.bubbleRow, isMe ? styles.alignRight : styles.alignLeft]}>
      <View style={isMe ? styles.alignRight : styles.alignLeft}>
        {barOpen && <ReactionBar onPick={onPick} />}
        <Pressable onLongPress={onLongPress} delayLongPress={250}>
          <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
            <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{msg.text}</Text>
          </View>
        </Pressable>
        {reactions.length > 0 && (
          <View style={[styles.reactionPill, isMe ? styles.alignRight : styles.alignLeft]}>
            <Text style={styles.reactionText}>{reactions.join(' ')}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
```

Add styles to the `StyleSheet.create` block:
```tsx
  reactionPill: {
    backgroundColor: Colors.surface,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: -6,
  },
  reactionText: { fontSize: 13 },
```

- [ ] **Step 3: Verify typecheck + lint**

Run: `npx tsc --noEmit` then `npx expo lint`
Expected: no errors. (`import type { Reaction }` is only needed if referenced; if lint flags it unused, remove it.)

- [ ] **Step 4: Manual simulator verification (two accounts)**

1. Long-press a message → haptic + the emoji bar appears above it. Tap 🔥 → a reaction pill appears under the bubble.
2. On the second account's device, the reaction appears live (realtime).
3. Long-press your own reacted message and tap the same emoji → reaction is removed; tap a different one → it swaps.

- [ ] **Step 5: Commit**

```bash
git add src/features/conversations/ReactionBar.tsx app/chat/[id].tsx
git commit -m "feat(reactions): tap-back reactions UI on message bubbles"
```

---

## Milestone C — Friends-tab health + scarcity framing (E1 + C4)

Make the Friends tab show which connections are alive and whose turn it is — and frame it as a small tended garden, not an inbox.

### Task C1: Migration — last_message_sender_id

**Files:**
- Create: `supabase/21_conversation_last_sender.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 21_conversation_last_sender.sql
-- Track who sent the last message so the client can show "your turn / their turn".
alter table public.conversations add column if not exists last_message_sender_id uuid;

-- Extend the existing last-message trigger to also record the sender.
create or replace function public.update_conversation_last_message()
returns trigger
language plpgsql
as $$
begin
  update public.conversations
  set last_message = new.text,
      last_message_timestamp = new.created_at,
      last_message_sender_id = new.sender_id
  where id = new.conversation_id;
  return new;
end;
$$;
-- Trigger messages_update_conversation (migration 01) already calls this function.
```

- [ ] **Step 2: Apply migration (manual gate)**

Run `supabase/21_conversation_last_sender.sql`.
Expected: success; `conversations.last_message_sender_id` column exists. Send a test message and confirm the column populates.

- [ ] **Step 3: Commit**

```bash
git add supabase/21_conversation_last_sender.sql
git commit -m "feat(friends): record last_message_sender_id on conversations"
```

### Task C2: Map lastMessageSenderID in model + messaging

**Files:**
- Modify: `src/models/types.ts`
- Modify: `src/services/supabaseMessaging.ts`

- [ ] **Step 1: Add field to `Conversation`**

In `src/models/types.ts`, add to the `Conversation` interface:
```ts
  lastMessageSenderID: string | null;
```

- [ ] **Step 2: Select + map it in `fetchConversations`**

In `src/services/supabaseMessaging.ts`, the `select` already uses `conversations(*)`, so the new column is included. In the row mapper inside `fetchConversations`, add the field to the returned object (after `assignedPrompts`):
```ts
          lastMessageSenderID: c.last_message_sender_id ?? null,
```

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (`Conversation` is constructed in exactly one place — the mapper above. The `useChat` `conversation` object flows through unchanged.)

- [ ] **Step 4: Commit**

```bash
git add src/models/types.ts src/services/supabaseMessaging.ts
git commit -m "feat(friends): expose lastMessageSenderID on Conversation"
```

### Task C3: ConversationRow — your-turn / cooling / new states

**Files:**
- Modify: `src/features/conversations/ConversationRow.tsx`

- [ ] **Step 1: Rewrite the component to accept health flags**

```tsx
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import type { Conversation, User } from '@/src/models/types';
import { timeAgo } from '@/src/utils/time';

interface Props {
  conversation: Conversation;
  partner: User;
  /** True when the next move is the current user's (partner messaged last, or no messages yet). */
  yourTurn: boolean;
  /** True when there are no messages yet. */
  isNew: boolean;
  /** True when the last message is older than the cooling threshold. */
  cooling: boolean;
}

export function ConversationRow({ conversation, partner, yourTurn, isNew, cooling }: Props) {
  return (
    <View style={[styles.row, cooling && styles.rowCooling]}>
      <Avatar name={partner.name} size={50} imageURL={partner.profileImageURLs[0] ?? null} />
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{partner.name}</Text>
          {yourTurn && !isNew && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Your turn</Text>
            </View>
          )}
        </View>
        <Text style={[styles.last, cooling && styles.lastCooling]} numberOfLines={1}>
          {isNew ? 'Say hello!' : conversation.lastMessage}
        </Text>
      </View>
      {!isNew && <Text style={styles.time}>{timeAgo(conversation.lastMessageTimestamp)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 10, paddingHorizontal: Spacing.sm, backgroundColor: Colors.surface, borderRadius: 12, marginBottom: 8 },
  rowCooling: { opacity: 0.6 },
  text: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { ...Type.label(), color: Colors.ink },
  badge: { backgroundColor: Colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { ...Type.micro(), color: Colors.surface, fontWeight: '700' },
  last: { ...Type.body(14), color: Colors.inkSoft, marginTop: 2 },
  lastCooling: { fontStyle: 'italic' },
  time: { ...Type.micro(), color: Colors.inkSoft },
});
```

- [ ] **Step 2: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: errors in `app/(tabs)/connections.tsx` (missing new required props). Fixed in the next task.

### Task C4: connections.tsx — ordering + scarcity framing

**Files:**
- Modify: `app/(tabs)/connections.tsx`

- [ ] **Step 1: Compute health flags, order your-turn first, add scarcity header**

Add a constant near the top of the file (after imports):
```tsx
const COOLING_MS = 5 * 24 * 60 * 60 * 1000;
```

Replace the `FlatList` block (and its surrounding conditional) so rows get health props and are ordered your-turn-first. Replace the existing `<FlatList … />` with:
```tsx
<FlatList
  data={[...convs].sort((a, b) => {
    const aTurn = a.lastMessage === '' || a.lastMessageSenderID !== currentUser.id;
    const bTurn = b.lastMessage === '' || b.lastMessageSenderID !== currentUser.id;
    if (aTurn !== bTurn) return aTurn ? -1 : 1;
    return b.lastMessageTimestamp - a.lastMessageTimestamp;
  })}
  keyExtractor={(c) => c.id}
  contentContainerStyle={styles.list}
  renderItem={({ item }) => {
    const partnerID = item.participantIDs.find((id) => id !== currentUser.id);
    const partner = allUsers.find((u) => u.id === partnerID);
    if (!partner) return null;
    const isNew = item.lastMessage === '';
    const yourTurn = isNew || item.lastMessageSenderID !== currentUser.id;
    const cooling = !isNew && Date.now() - item.lastMessageTimestamp > COOLING_MS;
    return (
      <Pressable onPress={() => router.push(`/chat/${item.id}`)}>
        <ConversationRow
          conversation={item}
          partner={partner}
          yourTurn={yourTurn}
          isNew={isNew}
          cooling={cooling}
        />
      </Pressable>
    );
  }}
/>
```

Update the title to frame scarcity. Replace:
```tsx
<Text style={styles.title}>Friends</Text>
```
with:
```tsx
<Text style={styles.title}>Friends</Text>
{convs.length > 0 && (
  <Text style={styles.subtitle}>
    {convs.length} {convs.length === 1 ? 'connection' : 'connections'} · tend the ones that matter
  </Text>
)}
```

Add the subtitle style to the `StyleSheet`:
```tsx
  subtitle: { ...Type.body(13), color: Colors.inkSoft, marginBottom: Spacing.sm },
```

- [ ] **Step 2: Verify typecheck + lint**

Run: `npx tsc --noEmit` then `npx expo lint`
Expected: no errors.

- [ ] **Step 3: Manual simulator verification (two accounts)**

1. A conversation where the partner messaged last shows a **Your turn** badge and sorts to the top.
2. A brand-new match shows "Say hello!" and also sorts up (your turn to open).
3. Force a stale row (or temporarily lower `COOLING_MS`) → that row dims and its preview goes italic.
4. Header shows "N connections · tend the ones that matter".

- [ ] **Step 4: Commit**

```bash
git add src/features/conversations/ConversationRow.tsx app/(tabs)/connections.tsx
git commit -m "feat(friends): your-turn/cooling/new states + scarcity framing"
```

---

## Milestone D — Match moment + context-card elevation (A1 + B2)

Polish the two highest-emotion surfaces.

### Task D1: MatchOverlayScreen entrance animation + haptic

**Files:**
- Modify: `src/features/discover/MatchOverlayScreen.tsx`

- [ ] **Step 1: Add a reanimated entrance for the α disk + a success haptic on mount**

Add imports at the top:
```tsx
import { useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
```

Inside the component (before `return`), add:
```tsx
  const scale = useSharedValue(0.6);
  const opacity = useSharedValue(0);
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    scale.value = withSpring(1, { damping: 9, stiffness: 140 });
    opacity.value = withTiming(1, { duration: 280 });
  }, [opacity, scale]);
  const diskStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));
```

Replace the disk `View`:
```tsx
        <View style={styles.disk}>
          <Text style={styles.diskAlpha}>α</Text>
        </View>
```
with:
```tsx
        <Animated.View style={[styles.disk, diskStyle]}>
          <Text style={styles.diskAlpha}>α</Text>
        </Animated.View>
```

- [ ] **Step 2: Verify typecheck + lint**

Run: `npx tsc --noEmit` then `npx expo lint`
Expected: no errors.

- [ ] **Step 3: Manual simulator verification**

Trigger a mutual match → the α disk springs in and fades up, with a success haptic. Shared tags still render below.

- [ ] **Step 4: Commit**

```bash
git add src/features/discover/MatchOverlayScreen.tsx
git commit -m "feat(match): animated entrance + haptic on the match moment"
```

### Task D2: ChatContextCard hierarchy restyle

**Files:**
- Modify: `src/features/conversations/ChatContextCard.tsx`

- [ ] **Step 1: Strengthen hierarchy — a clear card header, emphasized values, de-emphasized labels**

Replace the component body's `return` with:
```tsx
  return (
    <View style={styles.card}>
      <Text style={styles.cardHeader}>WHAT YOU&apos;RE BOTH BUILDING</Text>
      <View style={styles.section}>
        <Text style={styles.label}>You</Text>
        <Text style={styles.body}>{myAnswer}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.section}>
        <Text style={styles.label}>{theirName}</Text>
        <Text style={styles.body}>{theirAnswer}</Text>
      </View>
    </View>
  );
```

Update styles — add `cardHeader`, bump body weight/size:
```tsx
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    borderLeftWidth: 3,
    borderLeftColor: Colors.accent,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  cardHeader: { ...Type.micro(), color: Colors.accent, letterSpacing: 1, marginBottom: 2 },
  section: { gap: 2 },
  label: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 0.5 },
  body: { ...Type.body(15), color: Colors.ink },
  divider: { height: 1, backgroundColor: Colors.divider },
```

- [ ] **Step 2: Verify typecheck + lint**

Run: `npx tsc --noEmit` then `npx expo lint`
Expected: no errors.

- [ ] **Step 3: Manual simulator verification**

Open a chat where both have unlock answers → the context card has a clear "WHAT YOU'RE BOTH BUILDING" header, your answer and theirs each labeled and readable, accent left-border.

- [ ] **Step 4: Commit**

```bash
git add src/features/conversations/ChatContextCard.tsx
git commit -m "feat(chat): strengthen context-card hierarchy"
```

---

## Milestone E — Event-based nudges (E2)

Calm, anchor-based pushes only. Ships last and conservatively. The weekly-question push is on by default; the your-turn reminder ships **disabled** (commented cron) so you can test before enabling.

### Task E1: Migration — weekly-question push + your-turn reminder

**Files:**
- Create: `supabase/22_beat_and_turn_nudges.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 22_beat_and_turn_nudges.sql
-- Calm, event-based nudges. Reuses public.send_expo_push (migration 08).

-- (1) When the weekly prompt rotates, tell people in at least one match that this
-- week's question is live. Append the push to the rotation function.
create or replace function public.rotate_standing_question()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cur_created timestamptz;
  next_id uuid;
  next_text text;
  recipient uuid;
begin
  select created_at into cur_created from public.standing_questions where active limit 1;

  select id into next_id
    from public.standing_questions
   where created_at > coalesce(cur_created, '-infinity'::timestamptz)
   order by created_at asc
   limit 1;

  if next_id is null then
    select id into next_id from public.standing_questions order by created_at asc limit 1;
  end if;

  update public.standing_questions set active = false where active;
  update public.standing_questions set active = true where id = next_id;

  select text into next_text from public.standing_questions where id = next_id;

  -- Notify everyone who is in at least one match. distinct keeps it one push per user.
  for recipient in
    select distinct uid from (
      select user_a_id as uid from public.matches
      union
      select user_b_id as uid from public.matches
    ) u
  loop
    perform public.send_expo_push(
      recipient,
      'This week''s question',
      next_text,
      jsonb_build_object('type', 'beat')
    );
  end loop;
end;
$$;

-- (2) Your-turn reminder: once, ~24h after the partner's last message if still
-- unanswered. The 24–25h window means an hourly cron sends exactly once.
create or replace function public.send_your_turn_nudges()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  recipient uuid;
  sender_name text;
begin
  for rec in
    select c.id as conversation_id, c.last_message_sender_id, c.last_message_timestamp,
           m.user_a_id, m.user_b_id
      from public.conversations c
      join public.matches m on m.conversation_id = c.id
     where c.last_message_sender_id is not null
       and c.last_message_timestamp <  now() - interval '24 hours'
       and c.last_message_timestamp >= now() - interval '25 hours'
  loop
    recipient := case when rec.user_a_id = rec.last_message_sender_id
                      then rec.user_b_id else rec.user_a_id end;
    select name into sender_name from public.profiles where id = rec.last_message_sender_id;
    perform public.send_expo_push(
      recipient,
      coalesce(sender_name, 'Your connection'),
      'It''s your turn to reply',
      jsonb_build_object('type', 'your_turn', 'conversation_id', rec.conversation_id)
    );
  end loop;
end;
$$;

-- Your-turn reminder cron is intentionally NOT scheduled here. Enable it after
-- testing send_your_turn_nudges() manually:
--   select cron.schedule('your-turn-nudges', '0 * * * *',
--     $$ select public.send_your_turn_nudges(); $$);
```

- [ ] **Step 2: Apply migration (manual gate)**

Run `supabase/22_beat_and_turn_nudges.sql`.
Expected: success; both functions exist.

- [ ] **Step 3: Smoke-test the weekly push (manual gate)**

With at least one match present and a valid `expo_push_token` on a test profile, run `select public.rotate_standing_question();`.
Expected: active question rotates AND a "This week's question" push is delivered to matched users.

- [ ] **Step 4: Smoke-test your-turn nudges (manual gate, optional)**

Run `select public.send_your_turn_nudges();` (it only pushes for conversations whose last message is 24–25h old, so likely no-op on demand). Confirm it does not error. Enable the hourly cron only when satisfied.

- [ ] **Step 5: Commit**

```bash
git add supabase/22_beat_and_turn_nudges.sql
git commit -m "feat(nudges): weekly-question push + your-turn reminder (cron gated)"
```

---

## Self-Review (completed during planning)

**Spec coverage** (against `2026-06-08-connection-lifecycle-design.md`):
- A1 match moment → Task D1 ✅ · A2 one-tap unlock → already implemented (noted) ✅ · B1 reusable opener → Tasks A1–A3 ✅ · B2 context card → Task D2 ✅
- C1 weekly beat → Tasks A1–A3 (same prompt system) ✅ · C2 reactions → Tasks B1–B5 ✅ · C4 scarcity framing → Task C4 ✅
- E1 Friends-health → Tasks C1–C4 ✅ · E2 event nudges → Task E1 ✅
- C3 warmth (deferred), D1 meet-nudge / intros / Circles (later phases) → intentionally out of this plan ✅

**Type consistency:** `Reaction` shape (messageID/userID/emoji) is identical across model, service, useChat, and bubble. `Conversation.lastMessageSenderID` added in model, mapped in messaging, read in connections. `toggleReaction(messageID, emoji)` signature matches its call sites.

**Placeholder scan:** no TBD/TODO; every code step shows complete code; SQL is runnable as written.

**Known scope notes (not gaps):** the north-star "living connection = both messaged 3+ distinct days" is an analytics definition; the Friends-tab UI uses cheaper proxies (your-turn from `last_message_sender_id`, cooling from timestamp age). A dedicated metric/query can come with an analytics task later.

---

## Manual gates summary (for the user)

1. Apply migrations 19 → 20 → 21 → 22 in the Supabase SQL editor, in order.
2. Confirm `pg_cron` + `pg_net` extensions are enabled (already used by migrations 08 and 10).
3. Run two-account simulator flow: match (animation/haptic) → opener "Use my answer" → reactions (live) → Friends-tab "Your turn" → context card.
4. Decide whether to enable the hourly `your-turn-nudges` cron after smoke-testing.
