# Remove Swipe Gesture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the pan-gesture card from Discover. Tap-buttons drive Connect/Pass; everything else (card content, weekly cap, photos, match overlay) stays. Also rename TS-side `swipeRight`/`swipeLeft` → `connect`/`pass`. DB-side schema and RPCs are untouched.

**Architecture:** Two atomic edits. (1) Rename across the four TS files that reference `swipeRight`/`swipeLeft` (interface, Supabase impl, hook, screen) in a single commit so `tsc` stays green throughout. (2) Delete `SwipeDeck.tsx`, render `DiscoverCard` directly in `discover.tsx`, and remove the two now-unused `MatchingConfig` values.

**Tech Stack:** React Native + Expo SDK 54, TypeScript, Supabase. No test framework in the app (`package.json` defines `start`/`lint` only). Per [AGENTS.md](../../../AGENTS.md), verification is `npx tsc --noEmit` after each change plus manual simulator runs by the user.

**Spec:** [docs/superpowers/specs/2026-05-23-remove-swipe-gesture-design.md](../specs/2026-05-23-remove-swipe-gesture-design.md)

---

## Task 0: Branch off master

**Files:** none — git only.

Per [AGENTS.md](../../../AGENTS.md): "Don't work on `master` for non-trivial changes — branch first."

- [ ] **Step 0.1: Confirm clean working tree**

Run: `git status`
Expected: `On branch master` and `nothing to commit, working tree clean` (the `arete-source.zip` untracked artifact in the original session snapshot is fine — it's ignored noise, not related to this work).

- [ ] **Step 0.2: Create the feature branch**

Run: `git switch -c feat/remove-swipe-gesture`
Expected: `Switched to a new branch 'feat/remove-swipe-gesture'`

---

## Task 1: Rename `swipeRight`/`swipeLeft` → `connect`/`pass`

**Files (all in one commit to keep tsc green):**
- Modify: `src/services/types.ts` (lines 17–18, `MatchingService` interface)
- Modify: `src/services/supabaseMatching.ts` (lines 43–53, method names only; RPC strings stay)
- Modify: `src/features/discover/useDiscover.ts` (functions, internal calls, returned-object keys)
- Modify: `app/(tabs)/discover.tsx` (call sites in `handleConnect`/`handlePass`)

Rationale: these four sites are tightly coupled. Renaming any one in isolation breaks the other three. One commit, one rename.

- [ ] **Step 1.1: Update `MatchingService` interface**

Edit `src/services/types.ts`, lines 17–18. Replace:

```ts
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;
  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;
```

with:

```ts
  connect(candidateID: string, currentUserID: string): Promise<Match | null>;
  pass(candidateID: string, currentUserID: string): Promise<void>;
```

- [ ] **Step 1.2: Update `SupabaseMatching` implementation**

Edit `src/services/supabaseMatching.ts`. Rename the two methods. RPC names stay (`'swipe_right'`, `'swipe_left'`) — those are DB-side and out of scope. Replace lines 43–53:

```ts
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
```

with:

```ts
  async connect(candidateID: string, _currentUserID: string): Promise<Match | null> {
    const { data, error } = await supabase.rpc('swipe_right', { target: candidateID });
    if (error) throw error;
    if (!data || !data.match) return null;
    return rowToMatch(data.match);
  }

  async pass(candidateID: string, _currentUserID: string): Promise<void> {
    const { error } = await supabase.rpc('swipe_left', { target: candidateID });
    if (error) throw error;
  }
```

- [ ] **Step 1.3: Update `useDiscover` hook**

Edit `src/features/discover/useDiscover.ts`.

Replace the `swipeRight` function (lines 41–55):

```ts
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
```

with:

```ts
  const connect = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setAckName(candidate.name);
    setIndex(index + 1);
    const match = await matching.connect(candidate.id, currentUser.id);
    if (match) {
      setWeekly((w) => w + 1);
      // Match is server-side; let the deferred overlay handle the celebration on
      // next app foreground. Refresh the unseen queue so the overlay shows
      // immediately on next foreground if user backgrounds the app right now.
      refreshUnseenMatches();
    }
    refreshPendingCount();
  };
```

Replace the `swipeLeft` function (lines 57–63):

```ts
  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
    refreshPendingCount();
  };
```

with:

```ts
  const pass = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.pass(candidate.id, currentUser.id);
    refreshPendingCount();
  };
```

Update the returned object (lines 67–80). Replace:

```ts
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
```

with:

```ts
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
    connect,
    pass,
    clearAck,
  };
```

- [ ] **Step 1.4: Update Discover screen call sites**

Edit `app/(tabs)/discover.tsx`. Replace line 39 (`d.swipeRight();`) with `d.connect();`. Replace line 49 (`d.swipeLeft();`) with `d.pass();`.

Resulting `handleConnect` / `handlePass`:

```ts
  const handleConnect = () => {
    if (d.isAtLimit) return;
    Haptics.impactAsync();
    setSentFlash(true);
    d.connect();
    if (ackTimer.current) clearTimeout(ackTimer.current);
    ackTimer.current = setTimeout(() => {
      setSentFlash(false);
      d.clearAck();
    }, 1500);
  };

  const handlePass = () => {
    Haptics.impactAsync();
    d.pass();
  };
```

Note: `SwipeDeck` still receives `onSwipeRight={handleConnect}` / `onSwipeLeft={handlePass}` for now — those props are SwipeDeck's own naming and we delete the component entirely in Task 2.

- [ ] **Step 1.5: Type-check**

Run: `npx tsc --noEmit`
Expected: clean (no errors). If errors mention `swipeRight` or `swipeLeft`, there's a call site that wasn't updated — grep for the old names and fix.

Quick sanity grep: `git grep -n "swipeRight\|swipeLeft" -- ":(exclude)docs" ":(exclude)node_modules"`
Expected after rename: zero matches in `src/`, `app/`, or root config files.

- [ ] **Step 1.6: Commit**

```bash
git add src/services/types.ts src/services/supabaseMatching.ts src/features/discover/useDiscover.ts "app/(tabs)/discover.tsx"
git commit -m "refactor(matching): rename swipeRight/swipeLeft to connect/pass

UI-facing rename only. Supabase RPCs (swipe_right, swipe_left) and the
swipes table are unchanged — TS wrappers continue to call them under
the new names."
```

---

## Task 2: Remove the pan gesture

**Files:**
- Delete: `src/features/discover/SwipeDeck.tsx`
- Modify: `app/(tabs)/discover.tsx` (drop import, replace `<SwipeDeck>` render block, add a small wrapper style)
- Modify: `src/constants/config.ts` (drop `swipeThreshold` and `maxRotationDeg` from `MatchingConfig`)

- [ ] **Step 2.1: Inspect current MatchingConfig before editing**

Run: `git grep -n "MatchingConfig" src/ app/`
You should see the field accesses to know which keys stay. Confirm `swipeThreshold` and `maxRotationDeg` are only used inside `src/features/discover/SwipeDeck.tsx` — that's the file we delete in Step 2.4, so it's safe to drop the keys.

If grep shows usage anywhere other than `SwipeDeck.tsx`, stop and surface that to the user before continuing.

- [ ] **Step 2.2: Remove the two keys from `MatchingConfig`**

Edit `src/constants/config.ts`. Replace the `MatchingConfig` block (lines 1–5):

```ts
export const MatchingConfig = {
  weeklyLimit: 3,
  swipeThreshold: 100,
  maxRotationDeg: 15,
} as const;
```

with:

```ts
export const MatchingConfig = {
  weeklyLimit: 3,
} as const;
```

Leave `ProfileConfig`, `SavedAnswerConfig`, and `FeatureFlags` blocks untouched.

- [ ] **Step 2.3: Delete `SwipeDeck.tsx`**

Run: `git rm src/features/discover/SwipeDeck.tsx`
Expected: `rm 'src/features/discover/SwipeDeck.tsx'`

- [ ] **Step 2.4: Update `discover.tsx` — drop import**

Edit `app/(tabs)/discover.tsx`, line 12. Delete:

```ts
import { SwipeDeck } from '@/src/features/discover/SwipeDeck';
```

- [ ] **Step 2.5: Update `discover.tsx` — replace render block**

Replace lines 76–92 (the `<SwipeDeck …>` + `<DiscoverActionBar …>` fragment). Current:

```tsx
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
```

Replace with:

```tsx
        <>
          <View style={styles.cardWrap}>
            {currentCandidate && <DiscoverCard user={currentCandidate} />}
          </View>
          <DiscoverActionBar
            candidateName={currentCandidate?.name ?? ''}
            sent={sentFlash}
            ackName={d.ackName}
            disabled={d.isAtLimit}
            onPass={handlePass}
            onConnect={handleConnect}
          />
        </>
```

The `{currentCandidate && …}` guard is belt-and-suspenders: this branch only renders when `!d.isDeckEmpty`, so `currentCandidate` is defined, but the guard keeps TS happy without a non-null assertion.

- [ ] **Step 2.6: Update `discover.tsx` — add DiscoverCard import**

Add to the imports near the top of `app/(tabs)/discover.tsx`, alphabetically with the other `@/src/features/discover/*` imports:

```ts
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
```

- [ ] **Step 2.7: Update `discover.tsx` — add `cardWrap` style**

In the `StyleSheet.create({...})` block at the bottom of the file, add `cardWrap` to the styles. After the existing `root` / `center` entries:

```ts
  cardWrap: { flex: 1, paddingHorizontal: 16 },
```

Note: the previous `SwipeDeck` used `flex: 1, justifyContent: 'center'` on its deck container with an absolutely-positioned `layer` (`left: 16, right: 16`). In practice the absolute child anchored top-left, so the card sat near the top of the deck region with horizontal 16px insets. Reproducing that exact behavior with normal flex: `paddingHorizontal: 16` + no `justifyContent` (defaults to top). If the manual sim run in Task 3 shows the card is positioned noticeably differently from before, adjust `justifyContent` here.

- [ ] **Step 2.8: Type-check**

Run: `npx tsc --noEmit`
Expected: clean.

If errors mention `SwipeDeck` or the removed `MatchingConfig` keys, find the stale reference and fix. There shouldn't be any — Task 1's grep already confirmed `MatchingConfig.swipeThreshold` / `.maxRotationDeg` only lived in `SwipeDeck.tsx`.

- [ ] **Step 2.9: Lint (optional but cheap)**

Run: `npm run lint`
Expected: no new warnings on `app/(tabs)/discover.tsx`. (If lint reports unrelated pre-existing issues, ignore them.)

- [ ] **Step 2.10: Commit**

```bash
git add -A
git commit -m "feat(discover): remove pan-gesture card; render DiscoverCard directly

Tap-only Pass/Connect from the action bar. SwipeDeck.tsx deleted along
with the now-unused MatchingConfig.swipeThreshold / .maxRotationDeg.
Card content, photo stepper, weekly cap, ack flash, and match overlay
are unchanged."
```

---

## Task 3: Manual verification gate (USER)

This is a manual step — Claude does not perform it. Surface this clearly when the implementation tasks are done.

**The user must run:**

1. `npx expo start` and open the app on simulator.
2. Open the Discover tab.

**Confirm visually:**

- [ ] The card no longer responds to drag/pan gestures — touching and dragging the photo area does nothing (other than the existing left/right-half tap-to-cycle-photos behavior).
- [ ] The Pass (X) button advances to the next candidate.
- [ ] The Connect button advances, flashes the "Sent to {name}" ack line, and the button briefly turns accent-colored.
- [ ] Photo dots / tap zones still cycle through a profile's photos.
- [ ] Weekly cap header still shows correct remaining count.
- [ ] When you fully exhaust the deck, the "You're all caught up" empty state still renders.
- [ ] When you hit the weekly cap, `MatchLimitView` still appears.
- [ ] Card positioning matches roughly what it was before (top of the deck region, 16px horizontal inset). If it visibly drifted (e.g. now centered when it used to be top-aligned), tweak the `cardWrap` style in `app/(tabs)/discover.tsx` and recommit.
- [ ] Two-account flow: log in as account A, tap Connect on account B's profile. Log in as account B, tap Connect on account A. Match overlay appears for whichever account foregrounds next. (Same flow as before; this verifies the rename didn't break the RPC call.)

**Once verified, the user can merge the branch:**

```bash
git switch master
git merge --no-ff feat/remove-swipe-gesture
git branch -d feat/remove-swipe-gesture
```

(Or open a PR if they prefer that flow.)

---

## Notes for the implementer

- The skill defaults push TDD, but this codebase has no app-level test framework and the user verifies behavior on simulator per [AGENTS.md](../../../AGENTS.md). The verification gate at each task is `npx tsc --noEmit`, plus the manual sim run in Task 3. Don't introduce Jest, react-native-testing-library, or any test scaffolding for this change.
- Don't touch the `swipes` table or the `swipe_right` / `swipe_left` RPCs in Supabase. Renaming those is explicitly out of scope per the spec.
- Don't touch the chat-side code, the matching service's `getPendingLikeCount` / `getUnseenMatches` / `markMatchSeen` / `submitUnlockAnswer` / `fetchMatchByConversation` methods, or any RLS policies.
- If `tsc` flags an error you didn't expect, stop and surface it before plowing through — there may be a call site in app code that wasn't visible from the initial grep.
