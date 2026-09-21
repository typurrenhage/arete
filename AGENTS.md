# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

# How this user works

- I work solo and have Claude do all coding. My job is verification, not implementation.
- This project is pre-launch with effectively zero users. Don't suggest backfill / legacy-compat / dual-code-path solutions. Data wipes and account deletions are cheap. Prefer clean breaking changes.
- Don't work on `master` for non-trivial changes — branch first (`git switch -c feat/<topic>`). One-line fixes on master are fine.
- After any code change, run `npx tsc --noEmit` and report the result. Don't claim "done" without it.
- The user (not Claude) verifies behavior on simulator. When a task has manual gates (apply SQL, run `npx expo start`, two-account flow, etc.), surface them clearly at the end — don't bury them in step lists.

# Project conventions

- Supabase migrations live as numbered SQL files at the `supabase/` root (e.g. `17_*.sql`, `18_*.sql`). There is no `supabase/migrations/` subdirectory. New migrations get the next number.
- New columns on tables with existing RLS need an UPDATE policy if the client will write them directly. Client-side `update().select().single()` against an unwritable column returns "cannot coerce the result to a single json object."
- Services follow a context-injection pattern: `src/services/ServicesContext.tsx` instantiates each service once and exposes via `useServices()`. Feature hooks consume services; components stay presentational.
- Feature flags for legacy UI live in `src/constants/config.ts` under `FeatureFlags`. Hide-don't-delete is the pattern when removing UI from a flow but keeping code dormant.
