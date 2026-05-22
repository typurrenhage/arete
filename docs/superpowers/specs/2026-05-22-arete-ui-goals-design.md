# Arete UI Goals — Design

Date: 2026-05-22

## Purpose

Tighten the visual identity across three core surfaces — DiscoverCard, MatchSuccessOverlay, and the Chat screen — and add a soft "schedule a call" nudge for matches that have been chatting for several days. No backend changes. No new domain concepts beyond what is already in the data model.

## Scope

In scope:
- DiscoverCard: layout, gradient overlay, name placement, tag treatment, bio placement
- Discover screen: header with brand wordmark + cap progress bar (replaces the existing inline cap banner)
- MatchSuccessOverlay: full rewrite to a quieter, structured form
- Chat screen: prompt card visual treatment and inline meet nudge

Out of scope:
- Age and location fields on User (location is structurally allowed for but not added in this spec; age is dropped entirely)
- Scheduler / calendar tooling
- Persisted dismissal of the meet nudge
- Cap reset cadence change (stays Wednesday 7pm local — only the surfaced copy changes)
- Friends tab, Profile tab, onboarding flow

## Design Decisions (resolved before this spec was written)

| Decision | Resolution |
|---|---|
| Age and location on User | Drop age permanently. Location not added now, but design must have a structural slot so it can be added later by a single conditional render. |
| Cap reset day | Stays Wednesday 7pm. Pill copy reads "Resets Wed", not "Resets Sunday". |
| Like / connect icon | Stays `Check` (lucide). No lightning bolt. |
| αrete wordmark | Added to Discover header only. Not on Friends or Profile tabs. |
| Non-shared tag style | Outlined only — transparent fill, 1px border, ink (or white on dark) text. Not a "muted fill". |
| Chat header subtitle | Skipped. Header stays as avatar + name. |
| Bio swipe behavior | Bio swipes with the card as one animated unit. |
| Meet nudge dismissal | Inline ✕ on the nudge. Session-only state (in-memory). No persistence. |

## Architecture / Component Map

**New components:**
- `src/features/discover/CapProgressHeader.tsx` — pure presentational. Props: `{ remaining: number; total: number; resetDayLabel: string }`. Renders the αrete wordmark, the count label, and the progress bar.
- `src/features/conversations/PromptCard.tsx` — props: `{ text: string; onPress?: () => void }`. The new accent-bordered prompt card.
- `src/features/conversations/MeetNudge.tsx` — props: `{ onDismiss: () => void }`. Renders the soft "schedule a call?" surface2 card with an inline ✕.

**Modified components:**
- `src/components/TagChip.tsx` — add `onDark?: boolean` prop. Combines with existing `shared` to produce four visual variants:
  - `shared && !onDark`: orange fill, orange border, ink text (match overlay)
  - `!shared && !onDark`: transparent, ink border, ink text (any light surface)
  - `shared && onDark`: orange fill, orange border, white text (over photo gradient)
  - `!shared && onDark`: transparent, 1px white-ish border, white text (over photo gradient)
- `src/features/discover/DiscoverCard.tsx` — restructured (see below).
- `src/features/discover/SwipeDeck.tsx` — minor: the animated wrapper now contains photo card + bio block as one swipeable unit.
- `src/features/discover/MatchSuccessOverlay.tsx` — full rewrite.
- `src/features/conversations/useChat.ts` — expose `matchCreatedAt: number | null`.
- `app/(tabs)/discover.tsx` — add header; remove inline cap banner.
- `app/chat/[id].tsx` — render `PromptCard` list in place of current chip styling; render `MeetNudge` between the message FlatList and the input bar.

**Untouched:**
- Backend / Supabase schema / RPCs
- Routing / auth / onboarding
- User model (no new fields)
- pg_cron reset cadence

## Section 1 — DiscoverCard

### Layout

The candidate is rendered as two stacked elements inside a single animated wrapper:

1. **Photo card** — rounded, aspect 4:5, full-bleed image.
   - Image fills the card.
   - A linear gradient overlay covers the bottom ~40% of the card: `rgba(0,0,0,0)` at top → `rgba(0,0,0,0.65)` at bottom.
   - On top of the gradient, bottom-aligned, left-padded:
     - **Name** — `Type.headline(22)`, white.
     - **Location slot** — directly under the name. Currently renders nothing because the field does not exist. Implemented as `user.location ? <Text>{user.location}</Text> : null` so adding the field later is a one-line change. Style is reserved as `Type.body(14)`, color `rgba(255,255,255,0.85)`.
     - **Tag row** — `FlowWrap` of `TagChip` with `onDark=true`. Shared tags first (orange fill + orange border + white text), then non-shared (transparent fill + thin white border + white text). Up to 5 chips visible; remainder collapses into a `+N more` label, color `rgba(255,255,255,0.7)`.
   - Photo carousel bars and prev/next tap zones retained from current implementation.
2. **Bio block** — sits below the photo card.
   - Plain text, no surface, no border.
   - `Type.body(14)`, `Colors.inkSoft`, max 3 lines, ellipsized.
   - Padded horizontally to match the card width.

Both elements live inside the same animated wrapper in the swipe deck, so when the user pans, the photo card and the bio translate and rotate as a single unit.

### `TagChip` variant matrix

The new `onDark` prop affects only colors. Padding, radius, font, and layout stay constant. Visual variants:

| Variant | Fill | Border | Text |
|---|---|---|---|
| `shared=true, onDark=false` | `Colors.accent` | `Colors.accent` | `Colors.surface` (white) |
| `shared=false, onDark=false` | transparent | `Colors.ink` (1px) | `Colors.ink` |
| `shared=true, onDark=true` | `Colors.accent` | `Colors.accent` | `Colors.surface` |
| `shared=false, onDark=true` | transparent | `rgba(255,255,255,0.6)` (1px) | `Colors.surface` |

## Section 2 — Discover screen header & layout

A new header sits above the swipe deck, replacing the current inline cap banner.

- **Left:** αrete wordmark, small, lowercase, `Colors.ink`, Geist. The α uses the actual Greek alpha glyph.
- **Right:** cap progress group laid out horizontally:
  - Text label: `"N left this week"` where N = `MatchingConfig.weeklyLimit - currentUser.weeklyMatchCount`. `Type.micro()`, `Colors.inkSoft`.
  - Progress bar: ~80px wide, 4px tall.
    - Track: `Colors.surface2`, fully rounded.
    - Fill: from the left, width = `(remaining / total)`. So 2 of 3 left = ~66% filled.
    - Fill color: `Colors.accent` when remaining > 0; `Colors.warning` when remaining === 0.
  - When `remaining === 0`, the label switches to `"Resets Wed"` and the bar fills completely in `Colors.warning`.

The full-screen `MatchLimitView` is unchanged and still renders when both `isAtLimit && isDeckEmpty`.

The action buttons (`X` for pass, `Check` for connect) remain centered below the bio block. Icons are unchanged.

## Section 3 — MatchSuccessOverlay

A full-screen modal overlay (existing positioning), with the following stacked content centered on the surface:

1. **Icon disk** — circle, ~72px, `Colors.accent` fill. `Check` icon (lucide) inside, white, ~32px.
2. **Headline** — `"You connected."` — period, not exclamation. `Type.headline(28)`, `Colors.ink`, centered.
3. **Subline** — `"You and {partnerName} both chose to connect."` — `Type.body(16)`, `Colors.inkSoft`, centered, max 2 lines.
4. **"IN COMMON" label** — uppercase, letter-spaced (~1px), `Type.micro()`, `Colors.inkSoft`, centered. Shown only when shared tags exist.
5. **Shared-tag row** — `TagChip` with `shared=true`, `onDark=false` (orange fill + orange border + white text). Wraps. Rendered only when there is at least one shared tag (otherwise both label and row are hidden).
6. **Cap pill** — surface2 background, fully rounded, padded.
   - Copy: `"{N} of 3 connections this week. Resets Wed."`
   - `N` rendered in `Colors.accent`; the rest of the text in `Colors.inkSoft`.
   - `N` = the user's `weeklyMatchCount` *after* the increment that produced this match.
7. **Primary CTA** — `"Start the conversation"`. Full-width button. `Colors.ink` background, white text, `Radius.button`. On press: dismiss overlay and navigate to `/chat/{conversationID}`.
8. **Secondary** — `"Keep discovering"`. Text link, underlined, centered, `Colors.ink`. On press: dismiss overlay only.

The previous side-by-side avatars and "Say hello" button are removed.

## Section 4 — Chat: prompt card

`PromptCard` replaces the current prompt chip styling. Visual treatment:

- **Surface:** `Colors.surface`, `Radius.card`. Full width minus chat screen padding.
- **Left border:** `borderLeftWidth: 2`, `borderLeftColor: Colors.accent`. Single edge — not a full outline.
- **Inner padding:** `Spacing.sm` all sides.
- **Label:** `"PROMPT"`, uppercase, letter-spaced, `Type.micro()`, `Colors.accent`. Sits above the body text.
- **Body:** the prompt text, `Type.body(16)`, `Colors.ink`, max 3 lines.

Behavior:
- One `PromptCard` per assigned prompt (3 from `conversation.assignedPrompts`).
- Tapping a card pre-fills the input with the prompt text — wired through the existing `useChat.send` plumbing (cards call `setInput(promptText)`, not `send`, so the user can edit before sending).
- Visibility still gated by `showPrompts` in `useChat` (true when 0 real, non-prompt messages have been received). When a real message is sent, the cards disappear.
- Cards stack vertically with gap = `Spacing.xs`.

## Section 5 — Chat: meet nudge

`MeetNudge` is a soft inline card encouraging users to take the conversation to a call after several days.

### Placement

Sibling element between the message FlatList and the input bar. Not part of the message stream. Does not scroll with messages. Sits directly above the input.

### Visual

- **Surface:** `Colors.surface2`, `Radius.card`, horizontal layout, padded `Spacing.sm`.
- **Left:** `Video` icon (lucide), `Colors.accent`, ~20px.
- **Middle (flex 1):** body text, `Type.body(14)`, `Colors.ink`. Copy: `"Been chatting a few days — schedule a call?"`
- **Right:** `X` icon, `Colors.inkSoft`, ~18px, generous hit slop (≥ 32×32 tap target).

### Behavior

- The body is not interactive. Only the X dismisses.
- Tapping X sets local state `dismissed = true` for the lifetime of the chat-screen mount. No persistence — closing and reopening the chat brings the nudge back if conditions still hold.

### Visibility logic

Render `MeetNudge` only when **all** of the following are true:
- `matchCreatedAt` is non-null
- `(Date.now() - matchCreatedAt) >= 3 days` (3 × 86400 × 1000 ms)
- `dismissed === false` in local state

### Data plumbing

`useChat` must expose `matchCreatedAt: number | null`. Implementation note (out of scope for this design, decided in the plan): source from the `matches` table joined on `conversation_id`, fetched alongside the conversation lookup. If a match record cannot be resolved, `matchCreatedAt` is `null` and the nudge never renders.

## Testing notes

The project has no test suite. Verification will be by running the app on a simulator and exercising:

- Discover screen with `weeklyMatchCount` set to 0, 1, 2, 3 (header label + bar fill color).
- A candidate with 0, 1, 3, 8 tags (chip wrap + +N overflow) and 0, 1, 5 photos (carousel).
- A candidate with all shared, none shared, mixed tags (shared-first ordering and color variants).
- Match overlay rendering with shared tags present and absent.
- Match overlay CTA navigation and "Keep discovering" dismissal.
- Chat with 0 messages (prompts visible) and ≥1 message (prompts hidden).
- Chat with a match older than 3 days (nudge visible), younger than 3 days (nudge absent), and after pressing X (nudge gone for the rest of the session).

## Files touched

**New:**
- `src/features/discover/CapProgressHeader.tsx`
- `src/features/conversations/PromptCard.tsx`
- `src/features/conversations/MeetNudge.tsx`

**Modified:**
- `src/components/TagChip.tsx`
- `src/features/discover/DiscoverCard.tsx`
- `src/features/discover/SwipeDeck.tsx`
- `src/features/discover/MatchSuccessOverlay.tsx`
- `src/features/conversations/useChat.ts`
- `app/(tabs)/discover.tsx`
- `app/chat/[id].tsx`
