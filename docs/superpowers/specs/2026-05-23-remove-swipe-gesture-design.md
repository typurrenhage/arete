# Remove swipe gesture from Discover

## Motivation

The pan-to-decide gesture on the Discover card reads as Tinder. Only the gesture itself is in scope — the card-stack paradigm, photos-first layout, weekly cap, Connect/Pass buttons, ack flash, and match overlay all stay.

## Scope

In:
- Delete the pan gesture and the drag-driven CONNECT/PASS flyoff labels.
- Rename `swipeRight` / `swipeLeft` to `connect` / `pass` everywhere on the TS side (UI handlers, `useDiscover` hook, `MatchingService` interface, `SupabaseMatching` implementation).

Out:
- DB schema and Supabase RPCs (`swipes` table, `action: 'like'`, `swipe_right` / `swipe_left` RPCs) stay as-is. The TS wrappers `connect` / `pass` continue to call the existing RPCs. Renaming the DB layer is a separate migration and outside the scope of "remove the swiping mechanism."
- Card content, photo stepper tap zones, weekly cap header, action bar visuals, ack flash, match overlay, chat-side code — unchanged.

## Changes

### 1. Delete [src/features/discover/SwipeDeck.tsx](../../../src/features/discover/SwipeDeck.tsx)

Entire file goes. It contains:
- The pan gesture (`react-native-gesture-handler` + Reanimated shared values).
- The drag-driven `CONNECT` / `PASS` overlay labels (opacity tied to drag distance).
- The fly-off animation on release past threshold.

None of this has a non-gesture purpose, so it deletes cleanly.

### 2. [app/(tabs)/discover.tsx](../../../app/(tabs)/discover.tsx)

Replace the `<SwipeDeck …>` element with a static container that renders `<DiscoverCard user={currentCandidate} />` directly. The 16px horizontal inset that `SwipeDeck` provided via `styles.layer` moves to the new container.

Handlers `handleConnect` / `handlePass` stay (they call the renamed hook methods); only the action bar drives them now.

Drop the unused `SwipeDeck` import.

### 3. [src/constants/config.ts](../../../src/constants/config.ts)

Remove from `MatchingConfig`:
- `swipeThreshold`
- `maxRotationDeg`

These are SwipeDeck-only. Keep `weeklyLimit` and everything else.

### 4. Rename `swipeRight` / `swipeLeft` → `connect` / `pass`

Four files:

- [src/services/types.ts](../../../src/services/types.ts) — `MatchingService` interface: `swipeRight` → `connect`, `swipeLeft` → `pass`. Signatures unchanged.
- [src/services/supabaseMatching.ts](../../../src/services/supabaseMatching.ts) — method names change. Bodies still call `supabase.rpc('swipe_right', …)` and `supabase.rpc('swipe_left', …)` since the DB-side names are out of scope.
- [src/features/discover/useDiscover.ts](../../../src/features/discover/useDiscover.ts) — local `swipeRight` / `swipeLeft` functions and the returned-object keys rename to `connect` / `pass`. Internal call sites update (`matching.connect(...)`, `matching.pass(...)`).
- [app/(tabs)/discover.tsx](../../../app/(tabs)/discover.tsx) — `d.swipeRight()` / `d.swipeLeft()` become `d.connect()` / `d.pass()`.

## What stays the same

- Tap-based Pass / Connect in [DiscoverActionBar.tsx](../../../src/features/discover/DiscoverActionBar.tsx) — already the canonical action surface; no changes.
- Photo-stepper tap zones in [DiscoverCard.tsx](../../../src/features/discover/DiscoverCard.tsx) — left/right halves still advance / rewind photos within a profile.
- Haptics on tap (already in `discover.tsx`).
- Weekly cap header, ack flash row, match overlay.
- `swipes` table and RPC names in Supabase.

## Verification

- `npx tsc --noEmit` clean.
- Manual: open Discover on simulator, confirm:
  - Card is static; dragging it does nothing.
  - X button passes; Connect button sends a like.
  - Ack flash and "Sent to {name}" still render.
  - Photo tap zones still cycle photos.
  - Weekly cap and Match overlay behavior unchanged.

## Non-goals (deferred)

- Renaming the `swipes` table or `swipe_right` / `swipe_left` RPCs — would require a SQL migration and a coordinated client cut-over; not necessary to kill the UX vibe.
- Any rethinking of the discovery paradigm (list view, daily curated set, etc.) — user explicitly scoped this change to the gesture only.
