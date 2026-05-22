# Arete Interaction Flow Redesign — Design Spec

**Date:** 2026-05-22
**Branch:** `feat/ui-goals-2026-05-22`
**Supersedes interaction flow portions of:** `2026-05-22-arete-ui-goals-design.md` (visual tokens from that spec remain in force)

## 1. Goal

Replace the immediate match overlay with a deferred, deliberate flow: tap **Connect** on a candidate → silent send + advance → if mutual, see **MatchOverlay** on next app open → tap **Unlock the chat** → submit an answer to a global standing question → open **chat** with both users' answers pinned at top.

The flow is anchored by a single global question, currently:
> "What problem are you most obsessed with right now?"

Each user writes a saved answer once (during onboarding). The answer auto-populates when unlocking new chats but can be edited per-match. The committed answer is snapshotted onto the match so the pinned chat card stays stable even if the user later edits their saved answer.

## 2. Scope

**In:**
- Redesigned Discover action bar (Pass / Connect)
- Connect tap state + "Sent to {name}" confirmation
- Deferred MatchOverlay route, shown on next app open (sequential when multiple unseen)
- UnlockPrompt screen
- Saved-answer field on profiles
- Versioned `standing_questions` table (data model only)
- Pinned ChatContextCard at top of chat thread
- New required onboarding step capturing saved answer
- Saved-answer edit field on edit-profile screen
- One-shot SQL migration wiping matches/conversations/messages/swipes

**Out (explicit non-goals):**
- Push notifications for new matches (chat opens via app foreground only)
- Stale-answer notification when the active standing question changes (the FK is built; the UX is deferred)
- Age field (mockup error)
- Lightning bolt → α icon swap (no such icons exist in source)
- Backfill flows for legacy data (developer is sole user; re-onboards their own account)

## 3. Data model

### New table
```sql
standing_questions (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  created_at timestamptz default now(),
  active boolean not null default false
)
```
Seeded with one row:
```
text   = 'What problem are you most obsessed with right now?'
active = true
```
Invariant: at most one row has `active = true` at any time (partial unique index).

### `profiles` additions
```sql
alter table profiles add column saved_answer text;
alter table profiles add column saved_answer_question_id uuid references standing_questions(id);
alter table profiles add constraint saved_answer_length check (saved_answer is null or char_length(saved_answer) <= 280);
```

### `matches` additions
```sql
alter table matches add column user_a_unlock_answer text;
alter table matches add column user_b_unlock_answer text;
alter table matches add column user_a_seen_at timestamptz;
alter table matches add column user_b_seen_at timestamptz;
```
`user_a` / `user_b` map to the existing two-participant columns on the matches row; the matching service maps the current user to the correct column.

**Rationale for snapshotting on the match:** users may edit their `saved_answer` after unlocking a chat. The pinned chat card should reflect what the user committed to at unlock time, not their current profile state.

### Cleanup migration (one-shot)
```sql
delete from messages;
delete from conversations;
delete from matches;
delete from swipes;
update profiles set weekly_match_count = 0,
                   matched_user_ids   = '{}',
                   passed_user_ids    = '{}';
```
Runs as a single migration after the schema additions. Profiles, blocks, reports are preserved.

## 4. Screens & components

### 4.1 Discover action bar (replaces existing buttons)

Component: `DiscoverActionBar` in `src/features/discover/`.

Layout: horizontal row, gap `Spacing.sm`.
- **Pass button** — fixed-width (~72) cream-filled rounded pill (`Colors.surface2`), X icon centered (lucide `X`, `Colors.ink`), no label. Accessibility label "Pass".
- **Connect button** — `flex: 1`, dark pill (`Colors.ink`), α glyph in `Colors.accent` (left, serif italic, same font trick as `CapProgressHeader`) + "Connect" label in white (right). Accessibility label "Connect with {name}".

**Tap interaction on Connect:**
1. Button background transitions from `Colors.ink` to `Colors.accent` (~150ms). α and label switch to white.
2. Below the row, "Sent to {name}" appears in `Type.micro()` / `Colors.accent`.
3. Deck advances immediately (no overlay, no pause).
4. The "Sent to {name}" line fades out over ~1.5s on the new card.

Tap on Pass: deck advances, no state change.

### 4.2 MatchOverlayScreen (new route)

Route: `app/match/[id].tsx`.

**When shown:** mounted by the unseen-match queue logic in `ServicesContext` (see §5). Not triggered during browsing.

**Layout (centered on `Colors.background`):**
- Orange filled circle (`Colors.accent`, 64×64), α glyph in white, large, serif italic
- Headline "You connected." (`Type.headline(28)`, `Colors.ink`)
- Subtext "{Name} also expressed interest in connecting." (`Type.body(16)`, `Colors.inkSoft`)
- "IN COMMON" label (`Type.micro()`, `Colors.inkSoft`, uppercase) + shared `TagChip`s (using `shared` variant, light background — re-use existing chip)
- Cap pill: white background (`Colors.surface`), `Radius.button`, text "{n} of 3 this week · Resets {day}" with the "{n} of 3" portion in `Colors.accent`
- Primary CTA: dark pill, α + "Unlock the chat" → routes to `/match/{id}/unlock`
- Secondary: "Keep browsing" plain orange text link → marks seen, dismisses

### 4.3 UnlockPromptScreen (new route)

Route: `app/match/[id]/unlock.tsx`.

**Layout:**
- Header row: matched user's `Avatar` + name (`Type.headline(20)`) + subtext "Waiting on your answer" (`Type.body(14)`, `Colors.inkSoft`)
- Divider (existing pattern)
- "BEFORE YOU START" label (`Type.micro()`, `Colors.accent`, uppercase, letter-spaced)
- Question text from active `standing_questions` row (`Type.headline(22)`, `Colors.ink`)
- Editable `TextInput` pre-filled with `currentUser.saved_answer`. Multiline, 280-char max, `Radius.input`, 1px `Colors.divider` border, `Colors.surface` background. Min height ~120.
- Below the field: "Your saved answer — edit" (`Type.micro()`, `Colors.inkSoft`, with "edit" in `Colors.accent` — purely affordance text indicating the field is editable; tapping it focuses the input)
- Info pill (centered): "{Name} sees this when the chat opens. You'll see theirs too." (`Type.micro()`, `Colors.inkSoft`)
- CTA: dark pill, α + "Send & open chat"

**Submit behavior:**
1. Write `matches.user_X_unlock_answer = <text>` (X = whichever column matches the current user)
2. Mark `user_X_seen_at = now()` if not already set
3. If text differs from `profiles.saved_answer`, update `profiles.saved_answer` and `profiles.saved_answer_question_id`
4. Navigate to `/chat/{conversationID}` with `router.replace` so the back stack lands on Discover, not Unlock

### 4.4 ChatContextCard (new component)

File: `src/features/conversations/ChatContextCard.tsx`.

Rendered as the first item in the chat FlatList, pinned (always visible at top of thread, non-dismissible).

**Layout:**
- `Colors.surface` background, `Radius.card`, 2px left border in `Colors.accent`
- Two stacked sections:
  - "What you're building" label (`Type.micro()`, `Colors.inkSoft`) → current user's `unlock_answer` from this match (`Type.body(14)`, `Colors.ink`)
  - "{Name} is building" label → other user's `unlock_answer`
- Padding `Spacing.sm`, vertical gap `Spacing.xs` between sections

Reads exclusively from `matches.user_X_unlock_answer`. Never reads live `profiles.saved_answer`.

### 4.5 SavedAnswerScreen (new onboarding step)

Route: `app/onboarding/answer.tsx`. Inserted between `tags` and `preview` in the onboarding stack.

**Layout:**
- Step indicator (existing onboarding pattern)
- Heading: question text from active `standing_questions` row
- Helper copy (small): "This appears at the top of every chat you unlock. You can edit it anytime."
- `TextInput` (multiline, 280-char max, char counter visible)
- Continue button (existing `PrimaryButton`) — disabled until ≥1 non-whitespace character

On Continue: writes `profiles.saved_answer` and `profiles.saved_answer_question_id`, navigates to `/onboarding/preview`.

Required step — no skip.

### 4.6 edit-profile changes

Add an editable "Your answer" section below the existing bio field:
- Same 280-char `TextInput` style as onboarding
- Save updates `profiles.saved_answer` and `profiles.saved_answer_question_id`
- Editing here does **not** retroactively modify any `matches.user_X_unlock_answer`

### 4.7 Components hidden (kept dormant)

Behind feature flags in `src/constants/config.ts`:
- `SHOW_LEGACY_PROMPTS = false` — hides PromptCard rendering in chat. The `PromptCard` component, `Conversation.assignedPrompts` field, `Message.isPrompt`, and the `process_match` SQL function that assigns prompts all remain in place untouched.
- `SHOW_MEET_NUDGE = false` — hides `MeetNudge` rendering. Component and `useChat`'s `matchCreatedAt` plumbing remain.

### 4.8 Components removed

- `src/features/discover/MatchSuccessOverlay.tsx` — deleted. Replaced by `MatchOverlayScreen` route.

## 5. Routing & gating flow

### 5.1 Browsing → Connect (no immediate overlay)

```
Discover tab → tap Connect
  → swipe recorded server-side (existing swipeRight logic)
  → if mutual, a matches row is created server-side with both *_seen_at null
  → deck advances; "Sent to {name}" line fades on next card
  → no overlay shown during this session
```

The `useDiscover` hook stops exposing `newMatch` / `dismissMatch`. The matching service still returns the match object from `swipeRight` (used for analytics/state), but the UI ignores it for overlay purposes.

### 5.2 Match overlay queue (deferred display)

Single source of truth: `ServicesContext` holds an `unseenMatches: Match[]` array.

**Population:**
- On auth resolve (initial app open after sign-in)
- On `AppState` transition to `active` (foreground)
- Fetched via `matching.getUnseenMatches(currentUserID)` — returns matches where the current user's `*_seen_at` is null, oldest first

**Display:**
- Root layout (`app/_layout.tsx`) checks `unseenMatches.length > 0` after auth + onboarding gates pass
- If non-empty, imperatively `router.push('/match/{id})` for `unseenMatches[0]` before the tabs render
- After the user dismisses the overlay (via either CTA), `markMatchSeen` is called and the local queue removes that entry
- If the queue is still non-empty, the next overlay is pushed

**Sequential behavior:** one overlay at a time, oldest first. Tapping "Keep browsing" or completing "Unlock the chat" both mark seen. Hardware back / swipe-down dismissal on the overlay route is treated as "Keep browsing" — also marks seen — so the user can't get stuck in a loop.

### 5.3 Chat gating

Opening a chat (via Friends tab tap, deep link, or "Send & open chat") requires the current user to have submitted their unlock answer for that match.

`app/chat/[id].tsx` performs an early check on mount. The chat route param is `conversationID`, so the screen needs to look up the corresponding match:
- `messaging.fetchMatchByConversation(conversationID)` returns the `Match` (existing match fetch logic, just exposed publicly if it isn't already)
- Read `match.unlockAnswers[currentUser.id]`
- If null/undefined, `router.replace('/match/{match.id}/unlock')` (skipping the celebratory overlay since the user has already seen it)
- If present, proceed to render chat

The celebratory `MatchOverlayScreen` is only the one-time deferred show; the gate that *guarantees* an unlock-answer-before-chat is on the chat route itself.

## 6. Services layer

### 6.1 `matching` service additions
- `getUnseenMatches(userID: string): Promise<Match[]>` — selects matches where current user's `*_seen_at` is null, ordered oldest first. Returns full `Match` shape including conversation ID for routing.
- `markMatchSeen(matchID: string, userID: string): Promise<void>` — sets the correct `user_X_seen_at = now()` column.
- `submitUnlockAnswer(matchID: string, userID: string, answer: string): Promise<void>` — atomically writes `user_X_unlock_answer`, sets `user_X_seen_at` if null, and updates `profiles.saved_answer` + `profiles.saved_answer_question_id` if the answer differs from the profile. Single Supabase RPC or transaction.

### 6.2 Standing question (new service or extension of `auth`)
- `fetchActiveStandingQuestion(): Promise<{ id: string; text: string }>` — `select * from standing_questions where active = true limit 1`. Result is cached in `ServicesContext` after first fetch for the session.

### 6.3 `auth` service additions
- `updateSavedAnswer(userID: string, answer: string, questionID: string): Promise<void>` — used by the onboarding screen and edit-profile.

### 6.4 `Match` type extension
```ts
type Match = {
  id: string;
  userIDs: string[];          // existing
  createdAt: number;          // existing
  conversationID: string;     // existing
  unlockAnswers: {            // new — keyed by user id
    [userID: string]: string | null;
  };
  seenAt: {                   // new — keyed by user id
    [userID: string]: number | null;
  };
};
```
The Supabase mapper translates `user_a_*` / `user_b_*` columns to keyed maps by user id.

## 7. State management

- `unseenMatches` lives in `ServicesContext`, refreshed on auth-ready and `AppState` foreground
- Active standing question is fetched once per app session and held in `ServicesContext` (`standingQuestion`)
- The unlock screen reads `currentUser.savedAnswer` (loaded as part of the existing profile fetch) to pre-fill the input
- Match overlay sequencing is driven entirely by the queue length — no separate "show modal" state

## 8. Visual tokens (additions only — existing theme stays)

No additions to `Colors`, `Spacing`, `Radius`, or `Type` are required. All values come from the existing `src/constants/theme.ts`:

- Backgrounds: `Colors.background`, `Colors.surface`, `Colors.surface2`
- Accents: `Colors.accent` (orange), `Colors.ink` (dark)
- Typography: `Type.headline(28|22|20)`, `Type.body(16|14)`, `Type.micro()`, `Type.label()`
- Radii: `Radius.card`, `Radius.button`, `Radius.input`
- Spacing: `Spacing.xs|sm|md|lg`

Brand wordmark continues to live only on the Discover tab via `CapProgressHeader` (unchanged).

## 9. Copy (verbatim, with `{name}` substitutions)

| Surface | String |
| --- | --- |
| Pass button (a11y label) | `Pass` |
| Connect button label | `Connect` |
| Connect button (a11y label) | `Connect with {name}` |
| Sent confirmation | `Sent to {name}` |
| Match headline | `You connected.` |
| Match subtext | `{Name} also expressed interest in connecting.` |
| In-common label | `IN COMMON` |
| Cap pill | `{n} of 3 this week · Resets {day}` |
| Match primary CTA | `Unlock the chat` |
| Match secondary | `Keep browsing` |
| Unlock header subtext | `Waiting on your answer` |
| Unlock section label | `BEFORE YOU START` |
| Below unlock input | `Your saved answer — edit` |
| Info pill | `{Name} sees this when the chat opens. You'll see theirs too.` |
| Unlock CTA | `Send & open chat` |
| Context card section A label | `What you're building` |
| Context card section B label | `{Name} is building` |
| Onboarding answer helper | `This appears at the top of every chat you unlock. You can edit it anytime.` |

`{day}` for the cap pill is derived the same way as today's `MatchSuccessOverlay` (next Wednesday short name).

## 10. Configuration

In `src/constants/config.ts`:
```ts
export const FeatureFlags = {
  SHOW_LEGACY_PROMPTS: false,
  SHOW_MEET_NUDGE: false,
};

export const SavedAnswerConfig = {
  maxLength: 280,
};
```

## 11. Verification plan

No automated tests (project has none). Manual verification on Expo Go / iOS simulator after the migration runs:

1. Onboarding flow includes the new SavedAnswer step after tags; cannot continue without ≥1 character; saved answer persists on the profile.
2. Two accounts (developer creates a second) → mutual Connect → deck advances with "Sent to X"; no overlay during browsing on either device.
3. Force-quit and reopen each app → `MatchOverlayScreen` appears before the tabs render.
4. Tap "Unlock the chat" → `UnlockPromptScreen` shows with the saved answer pre-filled → tap "Send & open chat" → lands on `/chat/{id}` with `ChatContextCard` showing both users' answers.
5. Reopen the app again → no overlay re-appears (`*_seen_at` is set).
6. Edit the saved answer in edit-profile → reopen the unlocked chat → `ChatContextCard` still shows the original snapshot, not the edited value.
7. From the Friends tab on a fresh match that was dismissed via "Keep browsing" → tapping the conversation routes to `UnlockPromptScreen`, not the chat directly.
8. Tap "Keep browsing" with multiple unseen matches → the next unseen match's overlay appears.
9. Hit the weekly cap → `MatchLimitView` still works.
10. Legacy `PromptCard`s and `MeetNudge` are not visible (flags off).

## 12. File-level change summary

**New files (8):**
- `supabase/migrations/<ts>_redesign_reset_and_standing_question.sql`
- `app/match/[id].tsx`
- `app/match/[id]/unlock.tsx`
- `app/onboarding/answer.tsx`
- `src/features/discover/DiscoverActionBar.tsx`
- `src/features/discover/MatchOverlayScreen.tsx`
- `src/features/conversations/ChatContextCard.tsx`
- `src/features/match/useUnlock.ts`

**Modified (~12):**
- `app/_layout.tsx` — unseen-match queue check + AppState foreground listener
- `app/(tabs)/discover.tsx` — swap to `DiscoverActionBar`, drop overlay rendering
- `app/chat/[id].tsx` — gate redirect, render `ChatContextCard`, respect feature flags
- `app/onboarding/_layout.tsx` — register new step
- `app/onboarding/tags.tsx` — route forward to `/onboarding/answer`
- `app/edit-profile.tsx` — saved answer field
- `src/features/discover/useDiscover.ts` — drop `newMatch` / `dismissMatch`
- `src/features/conversations/useChat.ts` — expose `myUnlockAnswer` / `theirUnlockAnswer` for the context card
- `src/services/ServicesContext.tsx` — unseen-matches queue, standing question cache
- `src/services/supabaseMatching.ts` — new methods, schema mapping
- `src/services/supabaseAuth.ts` — `updateSavedAnswer`, extend profile mapper
- `src/models/types.ts` — extend `Match`, `User`
- `src/constants/config.ts` — feature flags, `SavedAnswerConfig`

**Deleted (1):**
- `src/features/discover/MatchSuccessOverlay.tsx`
