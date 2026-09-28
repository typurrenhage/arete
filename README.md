# Arete — Archived

> **Archived September 28, 2026.** This repository preserves the original Arete prototype and its planning history. It is no longer under development, is not accepting users, and should not be treated as an active product or deployment. See [ARCHIVED.md](ARCHIVED.md) for the archive record.

# Arete (React Native / Expo)

Networking/matching app. Real Supabase backend, develops on Windows, ships to iOS App Store via EAS Build — no Mac required.

## Setup

```bash
cd arete_rn
npm install
```

Then create a `.env` file in the project root (use `.env.example` as a template):

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## Run on your iPhone (live, with hot reload)

```bash
npm start
```

Scan the QR code with the **Expo Go** app (free, App Store) on your iPhone.

> First launch shows a sign-in screen. Enter your email → check inbox for a 6-digit code → paste it → complete onboarding. Subsequent launches go straight to the main tabs.

## Backend (Supabase)

All app data lives in a Supabase project: auth (magic-link email), Postgres tables (`profiles`, `swipes`, `matches`, `conversations`, `messages`, `prompts`), Storage bucket for profile photos, Realtime for chat updates.

Database schema, RLS policies, and stored functions live in `supabase/*.sql`. To recreate the backend from scratch in a new Supabase project, paste each `.sql` file (in numeric order) into the Supabase SQL Editor. Then create a Storage bucket named `profile-photos` (public) before running `04_storage.sql`.

Six placeholder profiles (Sam, Riley, Morgan, Casey, Drew, Taylor) are seeded so the deck isn't empty on day 1. They can't sign in or respond to right-swipes; remove them once you have real users:

```sql
delete from public.profiles where id::text like '_________1%';
```

## Ship to App Store (no Mac)

1. Create an Expo account at https://expo.dev (free).
2. `npm install -g eas-cli`
3. `eas login`
4. `eas build:configure`
5. `eas build --platform ios`
   - First time, EAS prompts for an Apple Developer account ($99/year, separate) and walks through certificates.
   - Builds run on Expo's macOS servers; takes ~20 min.
6. `eas submit --platform ios --latest`

No Mac, no Xcode.

## Project structure

```
app/                    expo-router routes (file-based)
  ├─ index.tsx          splash; routes to /signin, /onboarding, or /(tabs) based on auth state
  ├─ signin.tsx         magic-link OTP sign-in
  ├─ onboarding/        6-step profile setup
  ├─ (tabs)/            Discover, Connections, Profile
  └─ chat/[id].tsx      individual conversation
src/
  ├─ models/            TypeScript types
  ├─ constants/         theme, prompts, config
  ├─ services/          Supabase client + service layer + Context provider
  ├─ components/        reusable UI bits
  ├─ features/          per-feature hooks & components
  └─ utils/             time/date helpers
supabase/               SQL scripts for the backend
```

## Reset auth state during testing

Easiest: sign in with a different email (each one becomes a new user). Or to fully reset:
1. Delete the `profiles` row in the Supabase dashboard → Table Editor
2. Delete the matching `auth.users` row in Authentication → Users (this also cascades to swipes/matches via the foreign keys)

## Design + planning docs

- Initial MVP spec: [docs/superpowers/specs/2026-05-18-arete-mvp-design.md](docs/superpowers/specs/2026-05-18-arete-mvp-design.md)
- Supabase migration spec: [docs/superpowers/specs/2026-05-20-supabase-migration-design.md](docs/superpowers/specs/2026-05-20-supabase-migration-design.md)
- Supabase migration plan: [docs/superpowers/plans/2026-05-20-supabase-migration.md](docs/superpowers/plans/2026-05-20-supabase-migration.md)
