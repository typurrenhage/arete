# Arete (React Native / Expo)

Networking/matching MVP. Develop on Windows, ship to iOS App Store via EAS Build — no Mac required.

## Run on your iPhone (live, with hot reload)

```bash
cd arete_rn
npm install        # if not already
npm start
```

In the terminal, scan the QR code with the **Expo Go** app on your iPhone (free, in the App Store). The app loads instantly; saved file changes hot-reload.

> First launch shows the 6-step onboarding flow. Subsequent launches go straight to the main tabs.

## Quick demo path
1. Complete onboarding (any name, ≥3 tags, pick an intent, ≥50-char bio).
2. Land on **Discover**. Swipe right on **Sam** — he's seeded to like you back, so you'll see the match overlay.
3. Tap **Connections** — you'll see the pre-existing convo with Sam, plus the newly created one.
4. Open any chat → prompt chips show on the empty one; type and send.
5. **Profile** tab shows your seed data.

## Ship to App Store (no Mac)

1. Create an Expo account at https://expo.dev (free).
2. `npm install -g eas-cli`
3. `eas login`
4. `eas build:configure`
5. `eas build --platform ios`
   - First time, EAS prompts for an Apple Developer account ($99/year, separate purchase) and walks through certificates.
   - Builds run on Expo's macOS servers; takes ~20 min.
6. `eas submit --platform ios --latest`

No Mac, no Xcode.

## Project structure

```
app/                    expo-router routes (file-based)
  ├─ index.tsx          splash → onboarding or tabs
  ├─ onboarding/        6-step profile setup
  ├─ (tabs)/            Discover, Connections, Profile
  └─ chat/[id].tsx      individual conversation
src/
  ├─ models/            TypeScript types
  ├─ constants/         theme, prompts, config
  ├─ services/          mock service layer + Context provider
  ├─ components/        reusable UI bits
  ├─ features/          per-feature hooks & components
  └─ utils/             time/date helpers
```

## Mock data

All data is in-memory and seeded from `src/services/mockData.ts`:
- 10 seed users
- Pre-existing match between Alex (current user) and Sam (swipe right on Sam to demo the match flow)
- 1 seed conversation visible in Connections

There is no backend. To wire one up (Firebase, Supabase, your own API), swap the `MockAuth` / `MockMatching` / `MockMessaging` classes in `src/services/ServicesContext.tsx` for live implementations of the same interfaces — no UI changes required.

## Reset the app state during testing

Onboarding completion is stored in AsyncStorage. To re-run onboarding without uninstalling:
1. Open Expo Go → shake your phone → **Reload**
2. Or bump the version suffix on `KEY` / `ONBOARDING_DONE_KEY` in `src/features/onboarding/useOnboarding.ts`

## Design + planning docs

- Spec: [docs/superpowers/specs/2026-05-18-arete-mvp-design.md](docs/superpowers/specs/2026-05-18-arete-mvp-design.md)
- Plan: [docs/superpowers/plans/2026-05-18-arete-rn-mvp.md](docs/superpowers/plans/2026-05-18-arete-rn-mvp.md)
