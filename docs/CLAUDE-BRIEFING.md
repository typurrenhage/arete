# Claude briefing — Arete

If you are a fresh Claude session, read this first.

## What this is

**Arete** is an iOS networking app for ambitious men (explicitly not a dating app — common ground is "high standards for self and life," not transactional outcomes). Pre-launch. Solo founder, working toward App Store submission.

The product principle: the best relationships aren't created for the sake of networking — they come from exposure to many ambitious perspectives. Matching surface = shared tags + bio + photos only. Intentionally not goal-shaped (we removed the "what are you looking for" enum to enforce this).

## Stack

- Expo SDK 54 + React Native 0.81 + TypeScript + expo-router
- Supabase backend: Postgres + Auth (magic-link) + Storage + Realtime + pg_cron
- Geist Sans + Geist Mono via `@expo-google-fonts/geist` and `@expo-google-fonts/geist-mono`
- Lucide line icons (`lucide-react-native` + `react-native-svg`)
- Tested on real iPhone via Expo Go (development) → will move to TestFlight for production

## Visual identity (as of 2026-05-21)

- **Light mode only**, no dark option in v1.
- **Palette:** `background #F8F5EF` (cream), `surface #FFFFFF`, `surface2 #F1ECE3`, `accent #FF6A1A` (warm orange — the only accent), `ink #1A1614`, `inkSoft #6B645C`, `success #2E7A4F`, `warning #B8551A` (used for destructive/error). No red. No purple. No pink.
- **Tokens** live in [`src/constants/theme.ts`](../src/constants/theme.ts) — `Colors`, `Spacing`, `Radius`, `Type`, `Shadow`.
- **Typography:** Geist for body/labels/headlines (`Type.headline()`, `Type.body()`, `Type.label()`, `Type.micro()`); Geist Mono for standalone numeric counters/timers (`Type.mono()`).
- **Iconography:** Lucide at `strokeWidth: 1.75`, drawn in `Colors.ink` or `Colors.accent`. No emoji in the UI.
- **Brand identity** (separate from UI font): classical serif italic. Single Greek α glyph for the app icon; full `αrete` wordmark for splash. Files at [`assets/images/icon.png`](../assets/images/icon.png) and [`assets/images/splash-icon.png`](../assets/images/splash-icon.png).

## Repo layout

- [`app/`](../app/) — expo-router file-based routing. Tabs in `app/(tabs)/`. Onboarding in `app/onboarding/`.
- [`src/components/`](../src/components/) — `Avatar`, `PrimaryButton`, `TagChip` (has a `shared` variant for tags shared between viewer and profile), `FlowWrap`.
- [`src/features/`](../src/features/) — feature modules: `discover/`, `conversations/`, `onboarding/`.
- [`src/services/`](../src/services/) — Supabase wrappers: `supabaseAuth.ts`, `supabaseMatching.ts`, `ServicesContext.tsx`.
- [`src/models/types.ts`](../src/models/types.ts) — `User`, `Match`, `Message`, `Conversation`.
- [`supabase/`](../supabase/) — schema (`01_schema.sql`), seed (`05_seed.sql`), incremental migrations (`NN_*.sql`), rollback (`99_rollback.sql`).
- [`docs/superpowers/plans/`](./superpowers/plans/) — implementation plans (history).
- [`docs/superpowers/specs/`](./superpowers/specs/) — design specs (history).

## Working conventions

- **TypeScript-breaking renames** (e.g., a property name on `Colors` or `User`) must land in ONE coordinated commit because intermediate states won't compile. Pattern: rewrite the central file, then batch `Edit` with `replace_all: true` across all consumers, then `tsc --noEmit` once.
- **Atomic commits.** Each task in a plan = one commit. Conventional commit prefixes: `feat`, `fix`, `refactor`, `chore`, `docs`.
- **IDE diagnostics shown in `<ide_diagnostics>` after Edit calls are frequently stale** during multi-step renames. Trust `tsc --noEmit` over the diagnostic stream.
- **Plans and execution** use the `superpowers` skill flow: brainstorming → spec → plan → execute. Prefer inline execution with typecheck checkpoints for mechanical refactors; reserve subagent-driven for design judgment work.
- **Don't add features, error handling, or abstractions beyond what the task requires.** This is a one-person codebase being prepared for an App Store submission, not a generic platform.

## What's pending before App Store submission

Verify each with the actual repo state — this list ages.

1. [`app.json`](../app.json) needs `expo.ios.infoPlist` with `NSPhotoLibraryUsageDescription`, `NSCameraUsageDescription`, `ITSAppUsesNonExemptEncryption: false`. Without these the app crashes when iOS requests permission.
2. No [`eas.json`](../eas.json) yet — `eas build:configure` is the next step for producing an `.ipa`.
3. Privacy policy URL + EULA are required by Apple for any UGC/login app. Not in repo.
4. Version is `0.1.0` in `app.json` — bump to `1.0.0`.
5. [`supabase/05_seed.sql`](../supabase/05_seed.sql) contains placeholder profiles (Sam, Riley, Morgan, Casey, Drew, Taylor). Remove before production launch — real users would see fake people in their deck.
6. Custom SMTP for magic-link email (currently Supabase's default → spam risk).
7. [`supabase/16_drop_intent.sql`](../supabase/16_drop_intent.sql) is a one-time migration the user needs to paste into the Supabase SQL editor. Check whether it's been applied before assuming the columns are gone.

## Communication preferences

Terse. Direct. No emojis in chat output or in code. One- or two-sentence end-of-turn summaries — no bullet recaps. Honest about scope, cost, and risk. Don't ask "want me to continue?" mid-plan — if executing, run to completion or to a blocker. Don't invent autonomous overnight work without a directive.

## Recent history

Check `git log --oneline -25` for the latest. Most recent threads:
- Removed the entire "what are you looking for" intent concept (enum + free-text + DB columns + onboarding screen). The DB migration is `supabase/16_drop_intent.sql` and may or may not have been applied.
- Full brand refresh from dark mode + purple/pink to light mode + warm cream + single warm orange accent. Geist + Lucide. App icon and splash now feature a classical serif-italic α and αrete wordmark on cream.
- Brand asset PNGs at `assets/images/icon.png` (1024×1024) and `assets/images/splash-icon.png` (2400×700).
