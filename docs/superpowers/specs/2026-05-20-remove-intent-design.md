# Remove "what are you looking for" — design spec

**Date:** 2026-05-20
**Goal:** Purge the entire "what are you looking for" concept from the app. Both the categorical enum (cofounder/brainstorm/accountability/justChat/friends/collaboration) and the free-text "anything specific?" field go away. Onboarding shrinks from 5 to 4 steps. No badges, no "Looking for" sections, no fields on the data model.

---

## Why

The product is built on the principle that the best relationships aren't created for the sake of networking. The most useful connections come from exposure to many perspectives — especially ambitious ones — not from sorting people into "what they want out of this." The only common ground Arete asserts between any two users is that they hold high standards for themselves and for their lives. Asking users to declare a category ("I'm here for a cofounder" / "I'm here to make friends") forces them to narrow that surface before they've met anyone, which is the opposite of what the product is trying to enable.

Removing the intent enum and the free-text "anything specific?" supplement collapses the profile model back to who someone *is* (bio, tags, photos) rather than what transactional outcome they want. Matching falls back to shared tags only — overlap in what people are thinking about — which is a softer, less goal-shaped signal.

## In scope

- Remove `IntentCategory` type, `IntentCategoryLabels`, `IntentCategoryIcons`, `ALL_INTENT_CATEGORIES`.
- Remove `intent` and `intentCategory` from the `User` type and from `OnboardingState`.
- Remove `maxIntentLength` from `ProfileConfig`.
- Delete `app/onboarding/intent.tsx`.
- Onboarding flow becomes `name → tags → bio → preview` (4 steps).
- `OnboardingProgress` TOTAL drops to 4; `tags.tsx` reroutes Continue to `/onboarding/bio`; `bio.tsx` becomes step 3; `preview.tsx` becomes step 4.
- Remove the intent badge from `DiscoverCard.tsx`, `(tabs)/profile.tsx`, and `app/profile/[id].tsx` (including the "Looking for" paragraph block).
- Remove intent state, category cards, and free-text intent textbox from `edit-profile.tsx`.
- Remove `intent` + `intentCategory` writes from `supabaseAuth.updateCurrentUser` and reads from `rowToUser`.
- Drop the `+5 if same intentCategory` line from `supabaseMatching.score()`; ranking falls back to shared-tag count only.
- Drop the two columns from the live DB via a new migration `supabase/16_drop_intent.sql`.
- Update `supabase/01_schema.sql` and `supabase/05_seed.sql` so a fresh-DB applier doesn't recreate them.

## Out of scope

- `tags` (the freeform topic tags) stays as-is.
- `bio`, prompt fields, all other profile fields stay as-is.
- No data migration of `intent_category` into tags or anywhere else — the data is discarded.

---

## Architecture

### Data model after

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
}
```

No `intent`, no `intentCategory`. Type definitions for `IntentCategory*` are gone.

### Onboarding flow after

```
welcome → name → tags → bio → preview
            1       2     3       4
```

`OnboardingProgress` total = 4. `app/onboarding/intent.tsx` does not exist.

### Matching score after

```typescript
function score(candidate: User, current: User): number {
  const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
  return shared * 10;
}
```

No intent-category boost.

### Profile rendering after

- Discover card: photo → name → bio → tags. No intent badge.
- Profile tab (own): avatar → name → bio → tags → stats. No badge.
- Public profile (`/profile/[id]`): card → block/report. No "Looking for" section.
- Edit profile: name, photos, bio, tags. No intent textbox or category cards.

### Database after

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

No `intent` column, no `intent_category` column.

---

## Sequencing

Single commit. All code changes ship together so the client doesn't transiently read a column it just stopped writing or vice versa.

After pulling, the user runs `supabase/16_drop_intent.sql` once in the Supabase SQL editor:

```sql
alter table public.profiles
  drop column if exists intent,
  drop column if exists intent_category;
```

---

## Risks

- **Data loss.** Existing rows have `intent_category` and `intent` values. Dropping the columns discards them. The user explicitly wants this — no backup is taken.
- **Matching weaker.** Score loses the `+5 same intent` boost; ranking becomes shared-tags-only. With small user counts this is a non-issue, but worth noting.
- **Existing client builds.** If anyone has an older client still running that writes `intent_category`, the upsert will fail after the column drop. Since this is a single-developer Expo Go session, not a concern.

## Acceptance

- `git grep -i "intent"` returns no hits in `src/`, `app/`, or `supabase/` (except possibly in docs/ which are frozen artifacts).
- TypeScript typechecks clean.
- Onboarding walks through 4 screens (name → tags → bio → preview).
- Public profile renders without "Looking for" section.
- Profile tab renders without intent badge.
- DiscoverCard renders without intent badge.
- Existing matches/conversations continue to work — the intent fields were never load-bearing for those.
