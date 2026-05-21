# Remove "What Are You Looking For" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Delete the entire "what are you looking for" concept (the `IntentCategory` enum, its labels/icons, and the free-text `intent` field) from the type system, onboarding flow, profile UI, edit screen, services, Supabase schema, and seed data. Onboarding shrinks from 5 to 4 steps.

**Architecture:** Single-pass purge. Because TypeScript will reject any partial state where consumers reference fields that no longer exist on `User` (or vice versa), the type-system removal and every UI/service consumer change must land together in one commit (Task 2). Onboarding routing (Task 1) and Supabase schema (Task 3) can be sequenced independently around it.

**Tech Stack:** TypeScript, Expo + React Native (expo-router), Supabase (Postgres + RLS).

**Reference spec:** [docs/superpowers/specs/2026-05-20-remove-intent-design.md](../specs/2026-05-20-remove-intent-design.md)

---

## File Map

| File | Action | Why |
|---|---|---|
| `app/onboarding/intent.tsx` | DELETE | The screen presenting category cards + "anything specific?" textbox. |
| `app/onboarding/tags.tsx` | Modify | Re-route `Continue` from `/onboarding/intent` to `/onboarding/bio`. |
| `app/onboarding/bio.tsx` | Modify | Step prop 4 → 3. |
| `app/onboarding/preview.tsx` | Modify | Step prop 5 → 4; drop `intent`/`intentCategory` from `previewUser`. |
| `src/features/onboarding/OnboardingProgress.tsx` | Modify | `TOTAL` 5 → 4; update step comment. |
| `src/features/onboarding/useOnboarding.ts` | Modify | Drop `intent` + `intentCategory` from `OnboardingState` + initial; drop `IntentCategory` import. |
| `src/models/types.ts` | Modify | Delete `IntentCategory` union + `IntentCategoryLabels` + `IntentCategoryIcons` + `ALL_INTENT_CATEGORIES`; drop `intent` and `intentCategory` from `User`. |
| `src/constants/config.ts` | Modify | Drop `maxIntentLength`. |
| `src/features/discover/DiscoverCard.tsx` | Modify | Drop the intent badge + `IntentCategoryLabels` import + `badge`/`badgeText`/`header` styles. |
| `app/(tabs)/profile.tsx` | Modify | Drop the intent badge + `IntentCategoryIcons`/`IntentCategoryLabels` import + `badge`/`badgeText` styles. |
| `app/profile/[id].tsx` | Modify | Drop the "Looking for" section + its `section`/`body` styles. |
| `app/edit-profile.tsx` | Modify | Drop intent state, category cards, free-text textbox, the four imports, and the `card`/`cardSelected`/`icon`/`cardLabel`/`check` styles. |
| `src/services/supabaseAuth.ts` | Modify | Drop `intent` + `intent_category` from upsert payload and from `rowToUser`. |
| `src/services/supabaseMatching.ts` | Modify | Drop the `+5 if same intentCategory` line from `score()`. |
| `supabase/01_schema.sql` | Modify | Drop `intent text not null default ''` and `intent_category text not null default 'justChat'` from `create table profiles`. |
| `supabase/05_seed.sql` | Modify | Drop the two columns from each of the six `insert into profiles` rows. |
| `supabase/16_drop_intent.sql` | CREATE | `alter table profiles drop column if exists intent, drop column if exists intent_category;` for the live DB. |

---

## Task 1: Restructure onboarding flow

**Goal:** Onboarding becomes `name → tags → bio → preview` (4 steps). The intent screen is deleted; tags routes directly to bio.

**Files:**
- Delete: `app/onboarding/intent.tsx`
- Modify: `app/onboarding/tags.tsx`
- Modify: `app/onboarding/bio.tsx`
- Modify: `app/onboarding/preview.tsx`
- Modify: `src/features/onboarding/OnboardingProgress.tsx`

- [ ] **Step 1: Establish typecheck baseline**

Run from the project root (Windows PowerShell):

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```

Expected: exit 0 (no output). This is the baseline — we want every subsequent task to also produce no output.

- [ ] **Step 2: Delete the intent screen**

```powershell
Remove-Item C:\Users\typur\arete_rn\app\onboarding\intent.tsx
```

- [ ] **Step 3: Reroute the tags Continue button**

In `app/onboarding/tags.tsx`, find this line near the bottom of the JSX:

```tsx
<PrimaryButton title="Continue" onPress={() => router.push('/onboarding/intent')} disabled={!isValid} />
```

Replace with:

```tsx
<PrimaryButton title="Continue" onPress={() => router.push('/onboarding/bio' as never)} disabled={!isValid} />
```

The `as never` cast is needed because expo-router's typed-routes manifest hasn't been regenerated yet and still believes `/onboarding/intent` is a valid route. Once the dev server restarts and regenerates `.expo/types`, the cast is no longer strictly necessary, but it keeps the typecheck green during the transition.

- [ ] **Step 4: Bump the bio step number**

In `app/onboarding/bio.tsx`, find:

```tsx
<OnboardingProgress step={4} />
```

Replace with:

```tsx
<OnboardingProgress step={3} />
```

- [ ] **Step 5: Bump the preview step number**

In `app/onboarding/preview.tsx`, find:

```tsx
<OnboardingProgress step={5} />
```

Replace with:

```tsx
<OnboardingProgress step={4} />
```

- [ ] **Step 6: Drop the OnboardingProgress total**

Replace the entire contents of `src/features/onboarding/OnboardingProgress.tsx` with:

```tsx
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  step: number; // 1..4 — name=1, tags=2, bio=3, preview=4
}

const TOTAL = 4;

export function OnboardingProgress({ step }: Props) {
  // Always cap at 95% during onboarding. Submit navigates away before 100% would render.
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

- [ ] **Step 7: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```

Expected: exit 0 (no output). `preview.tsx` still has `intent: state.intent` and `intentCategory: state.intentCategory ?? 'justChat'` in its `previewUser` literal — those fields still exist on `User` and `OnboardingState`, so this compiles fine.

- [ ] **Step 8: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add "app/onboarding/intent.tsx" "app/onboarding/tags.tsx" "app/onboarding/bio.tsx" "app/onboarding/preview.tsx" "src/features/onboarding/OnboardingProgress.tsx"
git commit -m "refactor(onboarding): drop intent screen - flow is now name -> tags -> bio -> preview"
```

---

## Task 2: Strip the intent concept from the type system, UI, and services

**Goal:** Remove `IntentCategory`, `IntentCategoryLabels`, `IntentCategoryIcons`, `ALL_INTENT_CATEGORIES`, and the `intent`/`intentCategory` fields. Strip every consumer in the same commit because TypeScript will not let the working tree compile between partial steps.

**Files:**
- Modify: `src/models/types.ts`
- Modify: `src/constants/config.ts`
- Modify: `src/features/onboarding/useOnboarding.ts`
- Modify: `src/features/discover/DiscoverCard.tsx`
- Modify: `app/(tabs)/profile.tsx`
- Modify: `app/profile/[id].tsx`
- Modify: `app/edit-profile.tsx`
- Modify: `app/onboarding/preview.tsx`
- Modify: `src/services/supabaseAuth.ts`
- Modify: `src/services/supabaseMatching.ts`

- [ ] **Step 1: Strip the type system**

Replace the top of `src/models/types.ts` (lines 1 to 48) with:

```tsx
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
}
```

The `Match`, `Message`, and `Conversation` interfaces below are unchanged — leave them alone.

- [ ] **Step 2: Strip `maxIntentLength` from config**

Replace the entire contents of `src/constants/config.ts` with:

```tsx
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
```

- [ ] **Step 3: Strip onboarding state**

Replace `src/features/onboarding/useOnboarding.ts` entirely with:

```tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'onboarding_v1';

export interface OnboardingState {
  name: string;
  profileImageURLs: string[];
  tags: string[];
  bio: string;
}

const initial: OnboardingState = {
  name: '',
  profileImageURLs: [],
  tags: [],
  bio: '',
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

- [ ] **Step 4: Strip the badge from DiscoverCard**

Replace the entire contents of `src/features/discover/DiscoverCard.tsx` with:

```tsx
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { type User } from '@/src/models/types';

interface Props {
  user: User;
}

export function DiscoverCard({ user }: Props) {
  const photos = user.profileImageURLs;
  const hasPhotos = photos.length > 0;
  const [photoIdx, setPhotoIdx] = useState(0);
  // Clamp index if photos list shrinks (e.g. live preview during onboarding edit).
  const safeIdx = Math.min(photoIdx, Math.max(0, photos.length - 1));

  const visibleTags = user.tags.slice(0, 5);
  const extra = user.tags.length - visibleTags.length;

  const goPrev = () => setPhotoIdx((i) => Math.max(0, i - 1));
  const goNext = () => setPhotoIdx((i) => Math.min(photos.length - 1, i + 1));

  return (
    <View style={styles.card}>
      <View style={styles.photo}>
        {hasPhotos ? (
          <Image source={{ uri: photos[safeIdx] }} style={styles.photoImage} />
        ) : (
          <Avatar name={user.name} size={100} />
        )}

        {photos.length > 1 && (
          <>
            {/* Progress bars at top */}
            <View style={styles.bars}>
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={[styles.bar, i === safeIdx ? styles.barActive : styles.barInactive]}
                />
              ))}
            </View>
            {/* Tap zones: left half = prev, right half = next */}
            <Pressable style={[styles.tapZone, { left: 0 }]} onPress={goPrev} />
            <Pressable style={[styles.tapZone, { right: 0 }]} onPress={goNext} />
          </>
        )}
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.bio} numberOfLines={3}>
          {user.bio}
        </Text>
        <FlowWrap spacing={6}>
          {visibleTags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
          {extra > 0 && <Text style={styles.more}>+{extra} more</Text>}
        </FlowWrap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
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
  body: { padding: Spacing.sm, gap: Spacing.xs },
  name: { ...Type.headline(22), color: Colors.textPrimary },
  bio: { ...Type.body(14), color: Colors.textSecondary },
  more: { ...Type.micro(), color: Colors.textSecondary, alignSelf: 'center' },
});
```

- [ ] **Step 5: Strip the badge from Profile tab**

In `app/(tabs)/profile.tsx`, delete the import on line 10 entirely:

```tsx
import { IntentCategoryIcons, IntentCategoryLabels } from '@/src/models/types';
```

`User` comes through `useServices()`, not a direct import — nothing else from `@/src/models/types` is used in this file.

Then find this block (around lines 67–71):

```tsx
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {IntentCategoryIcons[currentUser.intentCategory]} {IntentCategoryLabels[currentUser.intentCategory]}
          </Text>
        </View>
```

Delete those five lines entirely.

Then in the `styles` block, delete these two entries (around lines 117–118):

```tsx
  badge: { backgroundColor: 'rgba(108, 99, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.chip },
  badgeText: { ...Type.micro(), color: Colors.accent },
```

The `Radius` import on line 9 (`import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';`) is no longer used after deleting `badge`. Drop it:

```tsx
import { Colors, Spacing, Type } from '@/src/constants/theme';
```

- [ ] **Step 6: Strip "Looking for" from public profile**

In `app/profile/[id].tsx`, find this block (around lines 96–101):

```tsx
        {user.intent.length > 0 && (
          <>
            <Text style={styles.section}>Looking for</Text>
            <Text style={styles.body}>{user.intent}</Text>
          </>
        )}
```

Delete those six lines entirely.

Then in the `styles` block, delete these two entries (around lines 121–122):

```tsx
  section: { ...Type.label(), color: Colors.textSecondary, marginTop: Spacing.sm },
  body: { ...Type.body(), color: Colors.textPrimary },
```

- [ ] **Step 7: Strip intent from edit-profile**

In `app/edit-profile.tsx`:

(a) Replace the imports block (lines 22–28):

```tsx
import {
  ALL_INTENT_CATEGORIES,
  IntentCategoryIcons,
  IntentCategoryLabels,
  type IntentCategory,
  type User,
} from '@/src/models/types';
```

with:

```tsx
import { type User } from '@/src/models/types';
```

(b) Delete the two state hooks (lines 51–52):

```tsx
  const [intentCategory, setIntentCategory] = useState<IntentCategory>(initial.intentCategory);
  const [intent, setIntent] = useState(initial.intent);
```

(c) Delete `intent: intent.trim()` and `intentCategory` from the `updated` literal (lines 100–101):

```tsx
        intent: intent.trim(),
        intentCategory,
```

(d) Delete the "What are you here for?" section + the "Anything specific?" textbox (lines 180–201):

```tsx
          <Text style={styles.section}>What are you here for?</Text>
          {ALL_INTENT_CATEGORIES.map((cat) => {
            const sel = intentCategory === cat;
            return (
              <Pressable key={cat} onPress={() => setIntentCategory(cat)} style={[styles.card, sel && styles.cardSelected]}>
                <Text style={styles.icon}>{IntentCategoryIcons[cat]}</Text>
                <Text style={[styles.cardLabel, sel && { color: '#FFFFFF' }]}>{IntentCategoryLabels[cat]}</Text>
                {sel && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          })}

          <Text style={styles.section}>Anything specific? (optional)</Text>
          <TextInput
            value={intent}
            onChangeText={(t) => setIntent(t.slice(0, ProfileConfig.maxIntentLength))}
            placeholder="e.g., a technical cofounder for my health app…"
            placeholderTextColor={Colors.textSecondary}
            style={[styles.input, { minHeight: 80 }]}
            multiline
            textAlignVertical="top"
          />
```

Delete that whole block.

(e) Delete the now-unused styles (around lines 270–278):

```tsx
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surface, borderRadius: Radius.input,
    padding: 14, borderWidth: 1.5, borderColor: 'transparent',
  },
  cardSelected: { backgroundColor: 'rgba(108, 99, 255, 0.2)', borderColor: Colors.accent },
  icon: { fontSize: 22 },
  cardLabel: { ...Type.body(), color: Colors.textPrimary, flex: 1 },
  check: { color: Colors.accent, fontSize: 18, fontWeight: '700' },
```

- [ ] **Step 8: Strip intent from onboarding preview**

In `app/onboarding/preview.tsx`, delete these two lines from `previewUser` (around lines 27–28):

```tsx
    intent: state.intent,
    intentCategory: state.intentCategory ?? 'justChat',
```

After deletion, the literal is:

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
  };
```

- [ ] **Step 9: Strip intent from supabaseAuth**

In `src/services/supabaseAuth.ts`:

(a) Remove `intent: user.intent,` and `intent_category: user.intentCategory,` from the upsert payload in `updateCurrentUser` (around lines 27–28).

The resulting upsert is:

```tsx
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      name: user.name,
      bio: user.bio,
      tags: user.tags,
      photo_urls: user.profileImageURLs,
      weekly_match_count: user.weeklyMatchCount,
      is_active: user.isActive,
      updated_at: new Date().toISOString(),
    });
```

(b) Remove `intent: row.intent,` and `intentCategory: row.intent_category,` from `rowToUser` (around lines 85–86).

The resulting function is:

```tsx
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
  };
}
```

- [ ] **Step 10: Strip intent boost from matching score**

In `src/services/supabaseMatching.ts`, delete this line in the `score` function (around line 75):

```tsx
  if (candidate.intentCategory === current.intentCategory) s += 5;
```

The resulting function:

```tsx
function score(candidate: User, current: User): number {
  const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
  return shared * 10;
}
```

The local variable `s` is no longer needed, but leaving it as `let s = shared * 10; return s;` is fine too — your call. The clean form is `return shared * 10;`.

- [ ] **Step 11: Typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```

Expected: exit 0 (no output). If anything errors, the most likely cause is a stray `IntentCategory*` reference somewhere not listed in the file map — find it with `Grep` and delete.

- [ ] **Step 12: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add "src/models/types.ts" "src/constants/config.ts" "src/features/onboarding/useOnboarding.ts" "src/features/discover/DiscoverCard.tsx" "app/(tabs)/profile.tsx" "app/profile/[id].tsx" "app/edit-profile.tsx" "app/onboarding/preview.tsx" "src/services/supabaseAuth.ts" "src/services/supabaseMatching.ts"
git commit -m "refactor: drop IntentCategory and free-text intent from types, UI, and services"
```

---

## Task 3: Update Supabase schema files and write the drop-column migration

**Goal:** A fresh-DB applier won't recreate the columns, and the existing live DB can drop them with one paste.

**Files:**
- Modify: `supabase/01_schema.sql`
- Modify: `supabase/05_seed.sql`
- Create: `supabase/16_drop_intent.sql`

- [ ] **Step 1: Drop the columns from the schema file**

In `supabase/01_schema.sql`, find the `create table public.profiles` block (lines 3–15):

```sql
create table public.profiles (
  id uuid primary key,
  name text not null,
  bio text not null default '',
  intent text not null default '',
  intent_category text not null default 'justChat',
  tags text[] not null default '{}',
  photo_urls text[] not null default '{}',
  weekly_match_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

Replace with:

```sql
create table public.profiles (
  id uuid primary key,
  name text not null,
  bio text not null default '',
  tags text[] not null default '{}',
  photo_urls text[] not null default '{}',
  weekly_match_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

- [ ] **Step 2: Drop the columns from seed inserts**

Replace the entire contents of `supabase/05_seed.sql` with:

```sql
-- Six placeholder profiles. Their uuids are not tied to auth.users, so they can't sign in.
-- They exist purely as deck content. weekly_match_count is fixed; real users right-swiping
-- them will create one-sided pending likes that never resolve to a match (acceptable for MVP).
insert into public.profiles (id, name, bio, tags, weekly_match_count, is_active) values
  ('11111111-1111-1111-1111-111111111111', 'Sam',
   'Indie hacker, 3 profitable products. Currently working on an AI writing tool. Distribution matters more than product 90% of the time.',
   ARRAY['AI', 'Marketing', 'Writing', 'Startups', 'Productivity'], 0, true),

  ('22222222-2222-2222-2222-222222222222', 'Riley',
   'VC-backed founder, first company failed, second getting traction. Philosophy major who somehow ended up in tech.',
   ARRAY['Philosophy', 'Startups', 'Leadership', 'Mindset', 'Investing'], 0, true),

  ('33333333-3333-3333-3333-333333333333', 'Morgan',
   'Growth lead at a unicorn, thinking about going independent. Obsessed with retention mechanics and community-led growth.',
   ARRAY['Marketing', 'Startups', 'Meditation', 'Psychology', 'Leadership'], 0, true),

  ('44444444-4444-4444-4444-444444444444', 'Casey',
   '10 years in product, now advising early-stage startups. Looking for ambitious peers to trade notes and push each other.',
   ARRAY['Startups', 'Leadership', 'Productivity', 'Design', 'Mindset'], 0, true),

  ('55555555-5555-5555-5555-555555555555', 'Drew',
   'Full-stack engineer, previously CTO at an acquired startup. Now consulting and building small tools. Into Web3 infrastructure.',
   ARRAY['Web3', 'AI', 'Startups', 'Investing', 'Creativity'], 0, true),

  ('66666666-6666-6666-6666-666666666666', 'Taylor',
   'Researcher turned entrepreneur. Working on biotech + AI intersection. Think often about how incentive structures shape behavior.',
   ARRAY['AI', 'Writing', 'Philosophy', 'Psychology', 'Investing'], 0, true);
```

- [ ] **Step 3: Write the drop-column migration**

Create `supabase/16_drop_intent.sql`:

```sql
-- Drop the intent + intent_category columns from profiles.
-- Apply by pasting into Supabase SQL editor and running. Idempotent.
--
-- After this runs, the client code (post-Task-2) no longer reads or writes these
-- columns; any data they contained is discarded.

alter table public.profiles
  drop column if exists intent,
  drop column if exists intent_category;
```

- [ ] **Step 4: Commit**

```powershell
Set-Location C:\Users\typur\arete_rn
git add "supabase/01_schema.sql" "supabase/05_seed.sql" "supabase/16_drop_intent.sql"
git commit -m "chore(db): drop intent + intent_category from schema, seed, and write 16_drop_intent migration"
```

---

## Task 4: Acceptance verification

**Goal:** Confirm the purge is complete — no stray references and TypeScript still clean.

- [ ] **Step 1: Grep for any remaining references**

Run from PowerShell:

```powershell
Set-Location C:\Users\typur\arete_rn
& "C:\Users\typur\arete_rn\node_modules\.bin\rg.exe" --case-insensitive "intent" -g "!docs/**" -g "!node_modules/**" -g "!.expo/**" -g "!*.log"
```

If `rg` isn't on PATH, use the Grep tool from this skill instead with pattern `intent` (case-insensitive), excluding `docs/**` and `node_modules/**`.

Expected: zero hits. Any hit means a reference was missed — open that file and remove it. The `docs/` exclusion is because frozen plan/spec artifacts naturally mention the word.

- [ ] **Step 2: Final typecheck**

```powershell
& "C:\Users\typur\arete_rn\node_modules\.bin\tsc.cmd" -p C:\Users\typur\arete_rn\tsconfig.json --noEmit
```

Expected: exit 0 (no output).

- [ ] **Step 3: Tell the user what to do on their end**

The implementer should report the following to the user as the runbook (they will paste/run it themselves; the implementer does not run these):

> 1. Stop Expo, then `npx expo start --clear` to flush Metro's cache so the deleted `intent.tsx` doesn't get served from a stale bundle.
> 2. Open Supabase → SQL editor → paste `supabase/16_drop_intent.sql` → Run. The columns + their data are gone.
> 3. Sign out on the device and back in so the cached profile object refreshes without the dropped fields.

There is no Step 4 — no commit here, the verification is read-only.

---

## Risks and watch-outs (already in spec, repeated here for execution)

- **Data loss is intentional.** Every existing row's `intent` and `intent_category` value is permanently discarded. The user explicitly accepted this.
- **Matching score gets weaker.** Ranking drops the `+5 if same intentCategory` boost — now purely shared-tag count. With small user counts this is a non-issue.
- **Onboarding state persisted in AsyncStorage may have stale `intent` + `intentCategory` keys.** That's harmless: `useOnboarding`'s spread `{ ...initial, ...JSON.parse(raw) }` no longer types-out those keys, so they're dropped silently on the next read.
- **The typed-routes manifest cache** may still believe `/onboarding/intent` exists until the dev server fully restarts. The `as never` cast in Task 1 Step 3 keeps the typecheck green during the transition; once the dev server regenerates `.expo/types`, the cast becomes unnecessary but harmless.
