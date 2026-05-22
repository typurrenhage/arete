# Pre-Launch State Audit — 2026-05-21

Snapshot of what's implemented vs. pending before App Store submission. Verified via Grep + filesystem inspection at audit time.

## Implemented & Wired

### Block / Report (Apple Guideline 1.2)
- Service: `src/services/supabaseModeration.ts` — `blockUser`, `unblockUser`, `fetchBlockedUserIDs`, `fetchMyBlocks`, `reportUser`.
- Context: registered in `src/services/ServicesContext.tsx` (`moderationRef`, line 33; surfaced in value on line 95).
- UI call sites:
  - `app/profile/[id].tsx:50` — `moderation.blockUser(user.id)`
  - `app/report/[id].tsx:42` — `moderation.reportUser(id, category, text.trim())`
  - `app/blocked.tsx:27` — `moderation.fetchMyBlocks()`
  - `app/blocked.tsx:51` — `moderation.unblockUser(user.id)`
- Filtering: `src/services/supabaseMatching.ts:21` excludes blocked from deck; `src/services/supabaseMessaging.ts:12` excludes blocked conversations.
- DB: `supabase/07_block_report.sql` (tables + RLS + `block_user` RPC), `supabase/09_block_swipe_cleanup.sql` (cascade refinement).

### Push Notifications
- Service: `src/services/pushNotifications.ts` — Expo permissions + token registration; foreground handler set so banners show even when app is open.
- Context: `src/services/ServicesContext.tsx:8` imports the helper; `:85` calls `registerForPushNotifications(currentUser.id)` from an effect on `currentUser`.
- DB: `supabase/08_push_notifications.sql` — `send_expo_push` definer function + triggers on `messages` and `matches` inserts calling Expo Push API via `pg_net`.
- Gating: needs `extra.eas.projectId` in `app.json` (populated by `eas init`). Without it the service bails with a console warn — see `src/services/pushNotifications.ts:47-56`.

### Intent Removal (in code)
- Grep for `intent` (case-insensitive) across `src/` and `app/` returns zero matches.
- Migration `supabase/16_drop_intent.sql` exists. Whether it's been applied to the live DB is a Supabase-side check (run `select column_name from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='intent';` — should return zero rows).

## SQL Migration Order (Verified)

```
01_schema.sql
02_policies.sql
03_functions.sql
04_storage.sql
05_seed.sql
06_delete_account.sql
07_block_report.sql
08_push_notifications.sql
09_block_swipe_cleanup.sql
10_weekly_reset.sql
16_drop_intent.sql
99_rollback.sql
```

The gap between `10` and `16` is intentional (no `11`–`15` exist). Don't renumber.

## Pending (user-side / out of scope for autonomous work)

- `eas init` — populates EAS projectId in `app.json`, enables push tokens in production builds, enables `eas build`.
- Custom SMTP for magic-link emails — requires DNS / domain ownership.
- Privacy policy + EULA URLs — requires hosting.
- Production seed cleanup — user has explicitly deferred this (placeholder profiles Sam, Riley, Morgan, etc. in `supabase/05_seed.sql`).
- TestFlight build + App Store Connect submission.

## Pending (autonomous, covered by other tasks in this plan)

- `app.json` iOS infoPlist strings + `expo-notifications` plugin + version bump → Task 2.
- Typecheck, lint, dead-code sweep → Task 3.
