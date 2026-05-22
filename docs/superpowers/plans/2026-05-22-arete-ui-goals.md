# Arete UI Goals — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle DiscoverCard, MatchSuccessOverlay, and the Chat screen to the new visual identity, and add a soft inline "schedule a call?" nudge for matches older than 3 days.

**Architecture:** Pure client-side React Native changes. Three new presentational components, one new TagChip variant, one new method on the messaging service to expose match age, and one new field on the `useChat` hook. No schema changes, no migrations, no route changes.

**Tech Stack:** Expo SDK 54, React Native 0.81, TypeScript (strict), `expo-linear-gradient` (new), `lucide-react-native`, `react-native-reanimated` (existing swipe behavior preserved).

**Spec:** [docs/superpowers/specs/2026-05-22-arete-ui-goals-design.md](../specs/2026-05-22-arete-ui-goals-design.md)

**Verification model:** The project has no test suite. Each task verifies with (a) `npx tsc --noEmit` (catches signature drift) and (b) a specific simulator observation when applicable. Run the dev server once at the start (`npm start`) and keep iOS simulator open — Fast Refresh picks up edits.

---

## Task 1: Install `expo-linear-gradient`

**Files:**
- Modify: `package.json` (via expo install)

- [ ] **Step 1: Install the package**

Run from the project root:

```bash
npx expo install expo-linear-gradient
```

Expected: a line is added to `package.json` under `dependencies` similar to `"expo-linear-gradient": "~15.0.x"`, and `package-lock.json` updates. The exact version is whatever the Expo SDK 54 resolver picks — do not hand-pin.

- [ ] **Step 2: Verify the install**

Run:

```bash
node -e "console.log(require('expo-linear-gradient').LinearGradient ? 'ok' : 'missing')"
```

Expected: `ok`.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "deps: add expo-linear-gradient"
```

---

## Task 2: Add `onDark` variant to `TagChip`

**Files:**
- Modify: `src/components/TagChip.tsx` (full rewrite — file is short)

- [ ] **Step 1: Rewrite `TagChip`**

Replace the entire contents of `src/components/TagChip.tsx` with:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  tag: string;
  onRemove?: () => void;
  shared?: boolean;
  onDark?: boolean;
}

export function TagChip({ tag, onRemove, shared = false, onDark = false }: Props) {
  const containerStyle = [
    styles.chip,
    !shared && !onDark && styles.chipOutlineLight,
    !shared && onDark && styles.chipOutlineDark,
    shared && styles.chipShared,
  ];
  const textStyle = [
    styles.tag,
    onDark && styles.tagOnDark,
    shared && styles.tagShared,
  ];

  return (
    <View style={containerStyle}>
      <Text style={textStyle}>{tag}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={6} style={styles.removeBtn}>
          <Text style={[styles.removeTxt, onDark && { color: 'rgba(255,255,255,0.85)' }]}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.chip,
    borderWidth: 1,
    gap: 4,
  },
  chipOutlineLight: {
    backgroundColor: 'transparent',
    borderColor: Colors.ink,
  },
  chipOutlineDark: {
    backgroundColor: 'transparent',
    borderColor: 'rgba(255,255,255,0.6)',
  },
  chipShared: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  tag: { ...Type.micro(), color: Colors.ink },
  tagOnDark: { color: Colors.surface },
  tagShared: { color: Colors.surface },
  removeBtn: { marginLeft: 2 },
  removeTxt: { color: Colors.inkSoft, fontSize: 14, fontWeight: '700' },
});
```

- [ ] **Step 2: Typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: 0 errors (existing callers pass `shared` only or no flags — both still valid because `onDark` defaults to false).

- [ ] **Step 3: Visually verify nothing else broke**

Open the onboarding `tags` screen in the simulator. The chips there use `TagChip` with no `shared`/`onDark` — they should now render with a 1px ink border on a transparent background (previously they had a surface2 fill). This is intentional: it's the new "outlined only" treatment. If you see the chips, the change is working.

- [ ] **Step 4: Commit**

```bash
git add src/components/TagChip.tsx
git commit -m "feat(TagChip): add onDark variant; switch non-shared to outlined-only"
```

---

## Task 3: Create `CapProgressHeader` component

**Files:**
- Create: `src/features/discover/CapProgressHeader.tsx`

- [ ] **Step 1: Create the file**

```tsx
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Type } from '@/src/constants/theme';

interface Props {
  remaining: number;
  total: number;
  resetDayLabel: string;
}

export function CapProgressHeader({ remaining, total, resetDayLabel }: Props) {
  const atCap = remaining <= 0;
  const fillRatio = atCap ? 1 : Math.max(0, Math.min(1, remaining / total));
  const fillColor = atCap ? Colors.warning : Colors.accent;
  const label = atCap ? `Resets ${resetDayLabel}` : `${remaining} left this week`;

  return (
    <View style={styles.row}>
      <Text style={styles.wordmark}>αrete</Text>
      <View style={styles.right}>
        <Text style={[styles.label, atCap && { color: Colors.warning }]}>{label}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${fillRatio * 100}%`, backgroundColor: fillColor }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  wordmark: {
    ...Type.headline(20),
    color: Colors.ink,
    flex: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  label: {
    ...Type.micro(),
    color: Colors.inkSoft,
  },
  track: {
    width: 80,
    height: 4,
    backgroundColor: Colors.surface2,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/discover/CapProgressHeader.tsx
git commit -m "feat(discover): add CapProgressHeader (wordmark + cap bar)"
```

---

## Task 4: Wire `CapProgressHeader` into the Discover screen; remove the old cap banner

**Files:**
- Modify: `app/(tabs)/discover.tsx`

- [ ] **Step 1: Update imports**

In `app/(tabs)/discover.tsx`, at the top, replace the existing imports block with this exact set (adds `CapProgressHeader`, removes unused `Type` reference if any drift):

```tsx
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, X, type LucideIcon } from 'lucide-react-native';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { CapProgressHeader } from '@/src/features/discover/CapProgressHeader';
import { MatchLimitView } from '@/src/features/discover/MatchLimitView';
import { MatchSuccessOverlay } from '@/src/features/discover/MatchSuccessOverlay';
import { SwipeDeck } from '@/src/features/discover/SwipeDeck';
import { useDiscover } from '@/src/features/discover/useDiscover';
import { useServices } from '@/src/services/ServicesContext';
```

- [ ] **Step 2: Replace the header block and remove the cap banner**

Find this block in the component body (lines roughly 32–47 in the current file):

```tsx
      <View style={styles.header}>
        <Text style={styles.title}>Discover</Text>
        <Text style={styles.counter}>{d.weekly}/{MatchingConfig.weeklyLimit} matches</Text>
      </View>

      {showCapBanner && (
        <View style={styles.capBanner}>
          <Text style={styles.capBannerText}>
            {d.pendingCount > 0
              ? `${d.pendingCount} ${d.pendingCount === 1 ? 'person likes' : 'people like'} you — they’ll match when your week resets.`
              : "You're at the cap. New matches reset Wednesday."}
          </Text>
        </View>
      )}
```

Replace with:

```tsx
      <CapProgressHeader
        remaining={Math.max(0, MatchingConfig.weeklyLimit - d.weekly)}
        total={MatchingConfig.weeklyLimit}
        resetDayLabel="Wed"
      />
```

Also delete the now-unused `showCapBanner` declaration (the line `const showCapBanner = d.isAtLimit && !d.isDeckEmpty;`).

- [ ] **Step 3: Remove dead styles**

In the `StyleSheet.create` at the bottom of the file, delete these style keys (no longer referenced): `header`, `title`, `counter`, `capBanner`, `capBannerText`.

- [ ] **Step 4: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors. If there is an "unused" error on the `Text` import or on `MatchingConfig`, leave it — both are still used elsewhere in the file.

- [ ] **Step 5: Simulator check**

Open the app on the Discover tab. Confirm:
- Top-left shows `αrete` in dark ink.
- Top-right shows `N left this week` (where N is 3 for a fresh user) plus a thin horizontal bar, fully filled in orange.
- No old cap banner appears regardless of state.
- If you can force `weeklyMatchCount = 3` (e.g. via DB), the bar fills fully in `Colors.warning` and the label switches to `Resets Wed`. This is optional — skip if you don't have a way to mutate the user.

- [ ] **Step 6: Commit**

```bash
git add app/\(tabs\)/discover.tsx
git commit -m "feat(discover): use CapProgressHeader; remove inline cap banner"
```

---

## Task 5: Rewrite `DiscoverCard`

**Files:**
- Modify: `src/features/discover/DiscoverCard.tsx` (full rewrite — file is short)

- [ ] **Step 1: Replace the file contents**

Replace the entire contents of `src/features/discover/DiscoverCard.tsx` with:

```tsx
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { type User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

interface Props {
  user: User;
}

export function DiscoverCard({ user }: Props) {
  const { currentUser } = useServices();
  const sharedTags = new Set(currentUser?.tags ?? []);

  const photos = user.profileImageURLs;
  const hasPhotos = photos.length > 0;
  const [photoIdx, setPhotoIdx] = useState(0);
  const safeIdx = Math.min(photoIdx, Math.max(0, photos.length - 1));

  const orderedTags = [
    ...user.tags.filter((t) => sharedTags.has(t)),
    ...user.tags.filter((t) => !sharedTags.has(t)),
  ];
  const visibleTags = orderedTags.slice(0, 5);
  const extra = orderedTags.length - visibleTags.length;

  const goPrev = () => setPhotoIdx((i) => Math.max(0, i - 1));
  const goNext = () => setPhotoIdx((i) => Math.min(photos.length - 1, i + 1));

  // Structural slot for future location field. When User gains `location`,
  // remove the `false &&` and the cast.
  const location: string | null = (user as any).location ?? null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.photoCard}>
        {hasPhotos ? (
          <Image source={{ uri: photos[safeIdx] }} style={styles.photoImage} />
        ) : (
          <View style={styles.fallback}>
            <Avatar name={user.name} size={100} />
          </View>
        )}

        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
          style={styles.gradient}
          pointerEvents="none"
        />

        {photos.length > 1 && (
          <>
            <View style={styles.bars}>
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={[styles.bar, i === safeIdx ? styles.barActive : styles.barInactive]}
                />
              ))}
            </View>
            <Pressable style={[styles.tapZone, { left: 0 }]} onPress={goPrev} />
            <Pressable style={[styles.tapZone, { right: 0 }]} onPress={goNext} />
          </>
        )}

        <View style={styles.overlayContent} pointerEvents="box-none">
          <Text style={styles.name}>{user.name}</Text>
          {location && <Text style={styles.location}>{location}</Text>}
          <View style={styles.tagRow}>
            <FlowWrap spacing={6}>
              {visibleTags.map((t) => (
                <TagChip key={t} tag={t} shared={sharedTags.has(t)} onDark />
              ))}
              {extra > 0 && <Text style={styles.more}>+{extra} more</Text>}
            </FlowWrap>
          </View>
        </View>
      </View>

      <Text style={styles.bio} numberOfLines={3}>
        {user.bio}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  photoCard: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.card,
    overflow: 'hidden',
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  photoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
  },
  bars: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    gap: 4,
  },
  bar: { flex: 1, height: 3, borderRadius: 2 },
  barActive: { backgroundColor: '#FFFFFF' },
  barInactive: { backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  tapZone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '50%',
  },
  overlayContent: {
    position: 'absolute',
    left: Spacing.sm,
    right: Spacing.sm,
    bottom: Spacing.sm,
    gap: 6,
  },
  name: { ...Type.headline(24), color: Colors.surface },
  location: { ...Type.body(14), color: 'rgba(255,255,255,0.85)' },
  tagRow: { marginTop: 6 },
  more: {
    ...Type.micro(),
    color: 'rgba(255,255,255,0.7)',
    alignSelf: 'center',
  },
  bio: {
    ...Type.body(14),
    color: Colors.inkSoft,
    paddingHorizontal: Spacing.xs,
  },
});
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Simulator check — DiscoverCard layout**

On the Discover tab, observe the top card:
- Photo fills a rounded card at 4:5 aspect.
- The bottom half of the photo has a dark gradient fading from transparent (top) to dark (bottom).
- Over the gradient at the bottom-left: candidate name in large white text, then (if the user has it) location below in lighter white, then a row of tag chips.
- Shared tags (anything matching one of the current user's tags) appear FIRST and are filled orange with white text.
- Non-shared tags appear AFTER, with a transparent fill and a thin white border, white text.
- If there are more than 5 tags, a `+N more` label appears at the end in lightened white.
- The bio appears as plain text below the card (no surface, no shadow), 3 lines max.

- [ ] **Step 4: Simulator check — swipe behavior**

Drag the card sideways. The photo card and the bio block translate and rotate together as one unit. They do not separate.

- [ ] **Step 5: Commit**

```bash
git add src/features/discover/DiscoverCard.tsx
git commit -m "feat(DiscoverCard): full-bleed photo + gradient overlay; bio below card"
```

---

## Task 6: Rewrite `MatchSuccessOverlay`

**Files:**
- Modify: `src/features/discover/MatchSuccessOverlay.tsx` (full rewrite)

- [ ] **Step 1: Replace the file contents**

Replace the entire contents of `src/features/discover/MatchSuccessOverlay.tsx` with:

```tsx
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { Match, User } from '@/src/models/types';

interface Props {
  match: Match;
  allUsers: User[];
  currentUserID: string;
  onDismiss: () => void;
}

export function MatchSuccessOverlay({ match, allUsers, currentUserID, onDismiss }: Props) {
  const router = useRouter();
  const partnerID = match.userIDs.find((id) => id !== currentUserID);
  const partner = allUsers.find((u) => u.id === partnerID);
  const me = allUsers.find((u) => u.id === currentUserID);

  if (!partner) {
    // Defensive: render nothing rather than a broken overlay.
    return null;
  }

  const myTags = new Set(me?.tags ?? []);
  const sharedTags = partner.tags.filter((t) => myTags.has(t));
  const weeklyCount = me?.weeklyMatchCount ?? 0;
  const total = MatchingConfig.weeklyLimit;

  const startConversation = () => {
    onDismiss();
    router.push(`/chat/${match.conversationID}` as never);
  };

  return (
    <Modal transparent animationType="fade" visible>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.iconDisk}>
            <Check color={Colors.surface} size={32} strokeWidth={2} />
          </View>

          <Text style={styles.headline}>You connected.</Text>
          <Text style={styles.subline} numberOfLines={2}>
            You and {partner.name} both chose to connect.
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
              <Text style={styles.capPillCount}>{weeklyCount}</Text>
              <Text> of {total} connections this week. Resets Wed.</Text>
            </Text>
          </View>

          <Pressable style={styles.primaryCta} onPress={startConversation}>
            <Text style={styles.primaryCtaText}>Start the conversation</Text>
          </Pressable>

          <Pressable onPress={onDismiss} hitSlop={8}>
            <Text style={styles.secondaryCta}>Keep discovering</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  sheet: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconDisk: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  headline: {
    ...Type.headline(28),
    color: Colors.ink,
    textAlign: 'center',
  },
  subline: {
    ...Type.body(16),
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: -Spacing.xs / 2,
    maxWidth: 280,
  },
  commonBlock: {
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  commonLabel: {
    ...Type.micro(),
    color: Colors.inkSoft,
    letterSpacing: 1,
  },
  capPill: {
    backgroundColor: Colors.surface2,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: Spacing.xs,
  },
  capPillText: {
    ...Type.body(14),
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  capPillCount: {
    color: Colors.accent,
    fontWeight: '700',
  },
  primaryCta: {
    width: '100%',
    backgroundColor: Colors.ink,
    paddingVertical: 16,
    borderRadius: Radius.button,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  primaryCtaText: {
    ...Type.label(),
    fontSize: 16,
    color: Colors.surface,
  },
  secondaryCta: {
    ...Type.body(14),
    color: Colors.ink,
    textDecorationLine: 'underline',
    marginTop: Spacing.xs,
  },
});
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Simulator check**

You need to trigger a match. The easiest way: have two test profiles in the seed data that have already right-swiped each other, sign in as one, then right-swipe the other.

Confirm:
- The overlay fades in, centered on a cream background.
- An orange circle at the top contains a white check icon.
- Headline reads `You connected.` (period, no exclamation).
- Subline reads `You and [Name] both chose to connect.`
- If you share tags with the partner: an `IN COMMON` label appears (uppercase, letter-spaced) followed by orange-filled chips.
- If you share no tags: the `IN COMMON` block is hidden entirely.
- A pill (surface2 background, rounded) reads `N of 3 connections this week. Resets Wed.` with `N` in orange.
- A dark full-width button reads `Start the conversation` — tapping it dismisses the overlay and navigates to the chat for that match.
- Below the button, `Keep discovering` is underlined — tapping it dismisses the overlay only.

- [ ] **Step 4: Commit**

```bash
git add src/features/discover/MatchSuccessOverlay.tsx
git commit -m "feat(MatchSuccessOverlay): rewrite to structured layout with IN COMMON + cap pill"
```

---

## Task 7: Add `fetchMatchCreatedAt` to messaging service

**Files:**
- Modify: `src/services/types.ts`
- Modify: `src/services/supabaseMessaging.ts`

- [ ] **Step 1: Update the interface**

In `src/services/types.ts`, find the `MessagingService` interface (around line 25) and add a new method at the end:

```tsx
export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  subscribeToMessages(conversationID: string, onMessage: (m: Message) => void): () => void;
  // Returns epoch ms of when the match for this conversation was created, or null if no
  // matching row exists. Used by the chat screen to compute match age for the meet nudge.
  fetchMatchCreatedAt(conversationID: string): Promise<number | null>;
}
```

- [ ] **Step 2: Implement on the Supabase client**

In `src/services/supabaseMessaging.ts`, add the method inside the `SupabaseMessaging` class (after `subscribeToMessages`):

```tsx
  async fetchMatchCreatedAt(conversationID: string): Promise<number | null> {
    const { data, error } = await supabase
      .from('matches')
      .select('created_at')
      .eq('conversation_id', conversationID)
      .maybeSingle();
    if (error) throw error;
    if (!data?.created_at) return null;
    return new Date(data.created_at).getTime();
  }
```

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors. (If TypeScript complains that `SupabaseMessaging` does not implement `MessagingService`, it means the method body did not save correctly — re-check Step 2.)

- [ ] **Step 4: Commit**

```bash
git add src/services/types.ts src/services/supabaseMessaging.ts
git commit -m "feat(messaging): add fetchMatchCreatedAt"
```

---

## Task 8: Expose `matchCreatedAt` from `useChat`

**Files:**
- Modify: `src/features/conversations/useChat.ts`

- [ ] **Step 1: Add state + fetch**

Replace the entire contents of `src/features/conversations/useChat.ts` with:

```tsx
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { Conversation, Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export function useChat(conversationID: string) {
  const { messaging, currentUser } = useServices();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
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
  }, [conversationID, currentUser, messaging]);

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

  return { conversation, messages, input, setInput, send, showPrompts, prompts, matchCreatedAt };
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/conversations/useChat.ts
git commit -m "feat(useChat): expose matchCreatedAt for meet nudge gating"
```

---

## Task 9: Create `PromptCard` component

**Files:**
- Create: `src/features/conversations/PromptCard.tsx`

- [ ] **Step 1: Create the file**

```tsx
import { Pressable, StyleSheet, Text } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  text: string;
  onPress?: () => void;
}

export function PromptCard({ text, onPress }: Props) {
  return (
    <Pressable onPress={onPress} style={styles.card}>
      <Text style={styles.label}>PROMPT</Text>
      <Text style={styles.body} numberOfLines={3}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    borderLeftWidth: 2,
    borderLeftColor: Colors.accent,
    padding: Spacing.sm,
    gap: 6,
  },
  label: {
    ...Type.micro(),
    color: Colors.accent,
    letterSpacing: 1,
  },
  body: {
    ...Type.body(16),
    color: Colors.ink,
  },
});
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/conversations/PromptCard.tsx
git commit -m "feat(chat): add PromptCard component"
```

---

## Task 10: Create `MeetNudge` component

**Files:**
- Create: `src/features/conversations/MeetNudge.tsx`

- [ ] **Step 1: Create the file**

```tsx
import { Video, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  onDismiss: () => void;
}

export function MeetNudge({ onDismiss }: Props) {
  return (
    <View style={styles.card}>
      <Video color={Colors.accent} size={20} strokeWidth={1.75} />
      <Text style={styles.body}>Been chatting a few days — schedule a call?</Text>
      <Pressable
        onPress={onDismiss}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        accessibilityLabel="Dismiss schedule-a-call suggestion">
        <X color={Colors.inkSoft} size={18} strokeWidth={1.75} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    marginHorizontal: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  body: {
    ...Type.body(14),
    color: Colors.ink,
    flex: 1,
  },
});
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/conversations/MeetNudge.tsx
git commit -m "feat(chat): add MeetNudge component"
```

---

## Task 11: Integrate `PromptCard` + `MeetNudge` into the chat screen; fix own-bubble text color

**Files:**
- Modify: `app/chat/[id].tsx`

- [ ] **Step 1: Replace the file contents**

Replace the entire contents of `app/chat/[id].tsx` with:

```tsx
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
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
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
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

  const partnerID = chat.conversation?.participantIDs.find((p) => p !== currentUser.id);
  const partner = allUsers.find((u) => u.id === partnerID);

  const matchAgeMs =
    chat.matchCreatedAt != null ? Date.now() - chat.matchCreatedAt : null;
  const showNudge =
    !nudgeDismissed && matchAgeMs != null && matchAgeMs >= THREE_DAYS_MS;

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
          renderItem={({ item }) => <MessageBubble msg={item} isMe={item.senderID === currentUser.id} />}
        />

        {chat.showPrompts && (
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

Note the changes from the prior file:
- Removed the `ScrollView` import (no longer needed).
- Imports `PromptCard` and `MeetNudge`.
- Replaced the prompt-chip `ScrollView` with a vertical `View` of `PromptCard`s.
- Added `nudgeDismissed` local state and `showNudge` gating.
- Renders `<MeetNudge />` between prompts and input.
- Fixed own-bubble text color to white (was reading dark on orange).
- Placeholder copy changed to `Reply…` to match the picture.

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Simulator check — prompts and bubbles**

Open a chat where no messages have been sent yet:
- Three `PromptCard`s appear stacked vertically above the input.
- Each card has a 2px orange left edge, an uppercase orange `PROMPT` label, and the prompt text in dark.
- Tapping a card pre-fills the input box with that prompt text.

Send a message:
- The prompts disappear.
- Your own bubble is orange-filled with WHITE text (previously was orange-on-orange and unreadable).

- [ ] **Step 4: Simulator check — meet nudge**

This requires a match older than 3 days. Two ways:
1. **DB-side:** in Supabase SQL editor, update an existing match: `update matches set created_at = now() - interval '4 days' where conversation_id = '<id>';`
2. **Temporary local test:** in `app/chat/[id].tsx`, temporarily change `const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;` to `const THREE_DAYS_MS = 0;` to force the nudge on. Confirm visual, then revert.

Confirm:
- The nudge appears as a horizontal surface2 card directly above the input row.
- Left side: small orange video-camera icon.
- Middle: copy `Been chatting a few days — schedule a call?` in dark ink.
- Right side: small ✕ in inkSoft.
- Tapping the ✕ dismisses the nudge for the session.
- Closing the chat and re-opening brings the nudge back (no persistence).
- The body text is NOT tappable (the nudge does not have a primary action).

- [ ] **Step 5: Commit**

```bash
git add app/chat/\[id\].tsx
git commit -m "feat(chat): PromptCard list + MeetNudge inline; fix own-bubble text color"
```

---

## Final check

- [ ] **Step 1: Run the full typecheck once more**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 2: Run the linter**

```bash
npm run lint
```

Expected: 0 errors (warnings about unused imports in dead style keys are acceptable; fix any errors).

- [ ] **Step 3: Smoke-test the user journey on the simulator**

Without resetting any state, walk through:
1. Discover tab — header shows wordmark + cap bar; card has gradient overlay; bio is outside the card.
2. Right-swipe a candidate who has right-swiped you → match overlay renders with new structure; CTA navigates to chat.
3. Chat — prompts render as PromptCards; your sent message is readable; if the match is old enough, the meet nudge appears and can be dismissed.

- [ ] **Step 4: Confirm no other surfaces regressed**

Open the Friends tab, Profile tab, onboarding `tags` step. Tag chips render in the new outlined style (transparent + ink border). Everything else is visually unchanged.

---

## Files touched (summary)

**New:**
- `src/features/discover/CapProgressHeader.tsx`
- `src/features/conversations/PromptCard.tsx`
- `src/features/conversations/MeetNudge.tsx`

**Modified:**
- `package.json`, `package-lock.json` (expo-linear-gradient)
- `src/components/TagChip.tsx`
- `src/features/discover/DiscoverCard.tsx`
- `src/features/discover/MatchSuccessOverlay.tsx`
- `src/features/conversations/useChat.ts`
- `src/services/types.ts`
- `src/services/supabaseMessaging.ts`
- `app/(tabs)/discover.tsx`
- `app/chat/[id].tsx`

**Unchanged (per spec):** SwipeDeck, Avatar, FlowWrap, theme tokens, backend, schema, routing, onboarding, Friends tab, Profile tab.
