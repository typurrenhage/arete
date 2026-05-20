# Supabase Backend Migration — Design Spec
**Date:** 2026-05-20
**Status:** Approved

---

## Overview

Replace the in-memory mock service layer with a real Supabase backend so multiple humans can use the app simultaneously, data persists across devices and reloads, and the app is shippable to TestFlight/App Store.

This migration swaps `MockAuth`, `MockMatching`, `MockMessaging` for `SupabaseAuth`, `SupabaseMatching`, `SupabaseMessaging`. The protocol-based service layer means **no changes to ViewModels, hooks, or screens.** The swap happens in one line in `ServicesContext.tsx`.

---

## Stack

- **Database/Auth/Storage/Realtime:** Supabase (Postgres + GoTrue + Storage + Realtime channels)
- **Auth method:** Magic link via email (one-tap-from-inbox sign-in). Works in Expo Go with no native build needed.
- **Photo storage:** Supabase Storage, public bucket, per-user path `profile-photos/{userID}/photo-N.jpg`
- **Realtime:** Postgres changefeed subscription on the `messages` table, scoped to the currently-open conversation

---

## Database Schema

All tables live in the `public` schema of the Supabase Postgres database.

### `profiles`
One row per user. PK is the Supabase auth user ID (uuid).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK, FK → `auth.users.id` |
| `name` | text | NOT NULL |
| `bio` | text | NOT NULL |
| `intent` | text | optional intent description |
| `intent_category` | text | one of: cofounder, brainstorm, accountability, justChat, friends, collaboration |
| `tags` | text[] | array of tag strings |
| `photo_urls` | text[] | array of public Storage URLs, max 10 |
| `weekly_match_count` | int | default 0 |
| `is_active` | bool | default true |
| `created_at` | timestamptz | default now() |
| `updated_at` | timestamptz | default now() |

### `swipes`
Records every right-or-left swipe. One row per (swiper, target) pair.

| Column | Type | Notes |
|---|---|---|
| `swiper_id` | uuid | FK → `profiles.id`, NOT NULL |
| `target_id` | uuid | FK → `profiles.id`, NOT NULL |
| `action` | text | 'like' or 'pass' |
| `created_at` | timestamptz | default now() |

PK: `(swiper_id, target_id)`

### `conversations`
One row per matched pair's chat.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK, default gen_random_uuid() |
| `assigned_prompts` | text[] | 3 random prompts from the bank, assigned at match time |
| `last_message` | text | default '' |
| `last_message_timestamp` | timestamptz | default now() |
| `created_at` | timestamptz | default now() |

### `matches`
One row per mutual match. Canonical ordering: `user_a_id < user_b_id` (string compare) to enforce uniqueness.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK, default gen_random_uuid() |
| `user_a_id` | uuid | FK → `profiles.id` |
| `user_b_id` | uuid | FK → `profiles.id` |
| `conversation_id` | uuid | FK → `conversations.id`, NOT NULL |
| `created_at` | timestamptz | default now() |

UNIQUE constraint on `(user_a_id, user_b_id)`.

CHECK constraint: `user_a_id < user_b_id`.

### `messages`
One row per chat message.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK, default gen_random_uuid() |
| `conversation_id` | uuid | FK → `conversations.id`, NOT NULL |
| `sender_id` | uuid | FK → `profiles.id`, NOT NULL |
| `text` | text | NOT NULL |
| `created_at` | timestamptz | default now() |

Index: `(conversation_id, created_at)` for fast ordered fetch.

---

## Stored Functions

### `swipe_right(target uuid) → json`
The only safe place for cap enforcement. Called via Supabase RPC from the client.

Logic:
1. Identify the calling user via `auth.uid()`.
2. If caller's `weekly_match_count >= 3`, return `{ match: null, queued: false, blocked: true }` without inserting anything.
3. Insert (or upsert) into `swipes` with `action = 'like'`.
4. If target's `weekly_match_count >= 3`, return `{ match: null, queued: true, blocked: false }` (swipe stays as a queued like).
5. Check whether the target has previously inserted a `'like'` swipe pointing at the caller. If not, return `{ match: null, queued: false, blocked: false }`.
6. Mutual like detected. Atomically:
   - Create a `conversations` row with 3 random prompts.
   - Create a `matches` row linking the canonical-order pair to the conversation.
   - Increment both `profiles.weekly_match_count` by 1.
7. Return `{ match: <match row>, queued: false, blocked: false, conversation_id: <uuid> }`.

Function runs with `SECURITY DEFINER` so it can update both profiles' counts safely.

### `swipe_left(target uuid) → void`
Simple insert into `swipes` with `action = 'pass'`. RLS allows users to insert their own swipes, so this could be done client-side too, but wrapping it as RPC keeps the API symmetric.

### `pending_like_count(user_id uuid) → int`
Returns count of users who right-swiped `user_id` and whom `user_id` has NOT yet swiped on. Powers the "X people are waiting" retention hook.

---

## Row-Level Security (RLS)

RLS is **enabled** on every table. No tables are publicly readable without policies.

| Table | Policy |
|---|---|
| `profiles` | Read: any authenticated user can read any active profile. Update: user can only update their own row. Insert: user can only insert their own row (id must = auth.uid()). |
| `swipes` | Read: user can only read swipes where `swiper_id = auth.uid()` (their own outgoing swipes). Insert: user can only insert with `swiper_id = auth.uid()`. No update, no delete. |
| `matches` | Read: user can read matches where they are `user_a_id` or `user_b_id`. No client insert (only via `swipe_right` function). No update, no delete. |
| `conversations` | Read: user can read conversations referenced by a match they're part of. |
| `messages` | Read: user can read messages in conversations they're part of (joined via matches). Insert: user can insert with `sender_id = auth.uid()` into a conversation they're part of. |

For Storage `profile-photos` bucket:
- Read: public (anyone with the URL can view)
- Write: authenticated user can only write to paths starting with `{auth.uid()}/`

---

## Seed Profiles

For day-1 UX, seed ~6 placeholder profiles in the DB so the deck isn't empty when the first real user signs up. Each placeholder has a unique uuid (not tied to a real `auth.users` row), realistic name/bio/tags/intent, and `is_active = true`. These are wiped manually later when organic users join.

Seed profiles cannot log in (no `auth.users` row) — they exist purely as deck content. Their `weekly_match_count` is fixed; real users right-swiping them will create one-sided pending likes that never resolve to matches. That's acceptable for early-stage UX.

---

## Service Layer Migration

### `SupabaseAuth` implements `AuthService`
- `signIn(email)`: calls `supabase.auth.signInWithOtp({ email })`, returns nothing — user gets email, taps link, app re-launches.
- On app launch: subscribe to `supabase.auth.onAuthStateChange`. When `SIGNED_IN` fires, fetch the user's `profiles` row. If no row exists, treat as fresh sign-up → go to onboarding. Otherwise → tabs.
- `updateCurrentUser(user)`: upserts the row in `profiles`.

### `SupabaseMatching` implements `MatchingService`
- `registerCurrentUser(user)`: upserts row in `profiles`.
- `fetchCandidates(forUser)`: `select * from profiles where id <> $uid and is_active = true and id not in (select target_id from swipes where swiper_id = $uid) order by <score>`. Sort by tag-overlap is done client-side post-fetch (simpler than Postgres array intersection scoring).
- `swipeRight(candidateID, currentUserID)`: calls `supabase.rpc('swipe_right', { target: candidateID })`. Returns the match if one was created.
- `swipeLeft(candidateID, currentUserID)`: calls `supabase.rpc('swipe_left', { target: candidateID })`.
- `getPendingLikeCount(userID)`: calls `supabase.rpc('pending_like_count', { user_id: userID })`. Note: this is now async — interface needs to change to return `Promise<number>`.

### `SupabaseMessaging` implements `MessagingService`
- `fetchConversations(userID)`: joins `matches` + `conversations` to return all conversations the user is part of, ordered by `last_message_timestamp` desc.
- `fetchMessages(conversationID)`: selects messages for the conversation ordered by `created_at`.
- `sendMessage(text, conversationID, senderID)`: inserts a message row; trigger updates `conversations.last_message` and `last_message_timestamp`.
- `subscribeToMessages(conversationID, onMessage)`: opens a Realtime channel, returns an unsubscribe function. New method, not in current interface — added because chat needs live updates.
- `addConversation(...)`: no longer needed client-side; the `swipe_right` function creates conversations server-side. Method becomes a no-op or removed from interface.

### Interface changes
The `MatchingService.getPendingLikeCount` signature changes from `(userID) → number` to `(userID) → Promise<number>`. Callers in `useDiscover` updated to await it.

The `MessagingService` gains `subscribeToMessages` and loses `addConversation`. `useChat` updated to subscribe.

### Mock service classes are deleted

`MockAuth`, `MockMatching`, `MockMessaging`, `mockData.ts`, and the `AppServices.mock()` factory are removed. The git history preserves them if we ever need to reference them. This avoids maintenance burden and any risk of accidentally shipping with mocks. `ServicesContext` instantiates the Supabase services directly.

---

## Photo Upload Flow

1. User taps "Add photo" in the Name onboarding screen → `expo-image-picker` returns local file URI as before.
2. New helper: `uploadPhoto(localURI, userID): Promise<publicURL>`.
   - Reads file as blob via `fetch(localURI).then(r => r.blob())`.
   - Calls `supabase.storage.from('profile-photos').upload(\`${userID}/${uuid()}.jpg\`, blob)`.
   - Calls `supabase.storage.from('profile-photos').getPublicUrl(path)` to get the CDN URL.
   - Returns the public URL.
3. Onboarding state stores the public URL (not the local URI) so it survives reloads and is visible to other users.
4. On submit, `profiles.photo_urls` array is populated with these URLs.

---

## Onboarding Flow Changes

The flow stays the same UX (6 steps). What changes internally:
- **Before any onboarding screen:** the user must be signed in via magic link. New gating screen at `app/index.tsx` handles three cases:
  - Not signed in → magic-link sign-in screen (new screen)
  - Signed in but no profile row → onboarding/welcome
  - Signed in with profile row → /(tabs)/discover
- The `FORCE_REONBOARD_IN_DEV` flag is removed. Re-onboarding now means signing out and back in (so dev workflow becomes: sign in with a throwaway email, complete flow, test).
- Preview screen's `submit()` now: (a) uploads any pending local photo URIs to Storage, (b) inserts the `profiles` row via `auth.updateCurrentUser`, (c) navigates to tabs.

---

## What's Explicitly Out of Scope

These can be tackled in follow-up specs:

- Apple Sign-In (deferred until you want to do dev builds for App Store)
- Push notifications (FCM/APNs) for new matches and messages
- Cloud function for weekly reset of `weekly_match_count` (manual SQL update for now; cron via `pg_cron` or Supabase scheduled function later)
- Block/report flow
- Profile editing post-onboarding (can only edit name/bio/photos via direct DB write for MVP)
- Live match-overlay when someone right-swipes you (matches appear on next deck refresh in MVP)
- Photo deletion from Storage when removing photos client-side (orphan files accumulate; cleanup job later)

---

## Effort Estimate

| Phase | Time |
|---|---|
| Supabase project setup (account, project, tables, RLS, storage bucket, seed data) | 45 min |
| Service classes (Auth, Matching, Messaging + interface updates) | 2 hours |
| Photo upload helper + onboarding migration | 45 min |
| Auth gating + sign-in screen | 30 min |
| Testing on Expo Go with two real magic-link accounts | 30 min |
| Total | ~4–5 hours |

---

## Success Criteria

- Two people, on two different iPhones, can each install the app via Expo Go, sign in with magic link, complete onboarding, and see each other in their decks.
- If both right-swipe each other, a match is created and both see it in Connections; chat works in realtime.
- Data persists across reloads, app closes, and device switches (sign-in on a new device sees the same profile).
- Cap behavior matches the mock semantics: a 3rd mutual match locks the right-swipe button; pending likes count appears in the cap banner.
- No client-side cap evasion possible (the RPC function is the only path to creating matches).
