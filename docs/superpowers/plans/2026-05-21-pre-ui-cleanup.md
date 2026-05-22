# Pre-UI Cleanup & App Store Prep Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish all autonomous pre-launch work — config, cleanup, audits, and a written App Store submission checklist — so the next session can focus on UI/UX changes without distraction.

**Architecture:** Five sequential tasks, each producing one of: a file change, a verification report, or a written plan. No new product features. Block/report and push notifications are already wired (verified at planning time), so they're explicitly out of scope.

**Tech Stack:** Existing — Expo SDK 54, TypeScript strict, Supabase. New artifacts — Markdown audit/plan docs in `docs/`.

---

## What's Already Done (Verified 2026-05-21)

Confirmed by Grep before writing this plan — do not re-implement:
- **Block/report:** [src/services/supabaseModeration.ts](../../src/services/supabaseModeration.ts) (`blockUser`, `unblockUser`, `fetchBlockedUserIDs`, `fetchMyBlocks`, `reportUser`); wired in [src/services/ServicesContext.tsx:33](../../src/services/ServicesContext.tsx#L33); UI in [app/profile/[id].tsx](../../app/profile/[id].tsx), [app/report/[id].tsx](../../app/report/[id].tsx), [app/blocked.tsx](../../app/blocked.tsx); candidate + conversation filtering in [src/services/supabaseMatching.ts:21](../../src/services/supabaseMatching.ts#L21) and [src/services/supabaseMessaging.ts:12](../../src/services/supabaseMessaging.ts#L12).
- **Push notifications:** [src/services/pushNotifications.ts](../../src/services/pushNotifications.ts) (request permission + register Expo token); wired in [src/services/ServicesContext.tsx:85](../../src/services/ServicesContext.tsx#L85); SQL triggers in [supabase/08_push_notifications.sql](../../supabase/08_push_notifications.sql). Gated only on `eas init` populating `extra.eas.projectId` in `app.json` — covered in Task 5.
- **Intent removal in code:** no `intent` references remain in `src/` or `app/`. The DB migration [supabase/16_drop_intent.sql](../../supabase/16_drop_intent.sql) exists; whether it's been applied to the live DB is a user-side check covered in Task 4.

---

## File Map

```
arete_rn/
├── app.json                                        # MODIFY (Task 2)
├── docs/
│   └── superpowers/
│       ├── audits/                                 # NEW directory
│       │   ├── 2026-05-21-rls-coverage.md          # NEW (Task 4)
│       │   └── 2026-05-21-pre-launch-state.md      # NEW (Task 1)
│       └── plans/
│           ├── 2026-05-21-pre-ui-cleanup.md        # THIS PLAN
│           └── 2026-05-21-app-store-submission.md  # NEW (Task 5)
└── (src/ and app/ — touched only by Task 3 if dead code is found)
```

---

## Task 1 — Pre-launch state audit

**Why:** Lock in the truth about what's done so future sessions don't re-confuse "wired" with "incomplete" the way memory did. Produces a dated reference doc.

**Files:**
- Create: `docs/superpowers/audits/2026-05-21-pre-launch-state.md`

- [ ] **Step 1: Grep for any remaining intent references in src/ and app/**

```bash
cd C:\Users\typur\arete_rn
```

Use the Grep tool with `pattern: intent`, `path: src`, `output_mode: files_with_matches`, `-i: true`.
Repeat with `path: app`.
Expected: "No matches found" for both. If matches appear, list them in the audit doc.

- [ ] **Step 2: Verify push notifications wiring**

Use the Grep tool with `pattern: registerForPushNotifications`, `path: src`, `output_mode: content`, `-n: true`.
Expected: declaration in `src/services/pushNotifications.ts` and call site in `src/services/ServicesContext.tsx`.

- [ ] **Step 3: Verify block/report wiring**

Use the Grep tool with `pattern: moderation\\.|blockUser|reportUser|unblockUser`, `path: app`, `output_mode: content`, `-n: true`.
Expected: `app/blocked.tsx` (unblockUser, fetchMyBlocks), `app/profile/[id].tsx` (blockUser), `app/report/[id].tsx` (reportUser).

- [ ] **Step 4: Verify SQL migration order is intact**

```powershell
Get-ChildItem c:\Users\typur\arete_rn\supabase -Filter *.sql | Select-Object -ExpandProperty Name
```

Expected output:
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

Note: the gap between `10` and `16` is intentional (no `11`–`15` exist). Don't renumber.

- [ ] **Step 5: Write the audit doc**

Create `docs/superpowers/audits/2026-05-21-pre-launch-state.md` with this exact structure:

```markdown
# Pre-Launch State Audit — 2026-05-21

Snapshot of what's implemented vs. pending before App Store submission. Verified via Grep + filesystem inspection at planning time.

## Implemented & Wired

### Block / Report (Apple Guideline 1.2)
- Service: `src/services/supabaseModeration.ts` — blockUser, unblockUser, fetchBlockedUserIDs, fetchMyBlocks, reportUser.
- Context: registered in `src/services/ServicesContext.tsx` (`moderationRef`).
- UI: `app/profile/[id].tsx` block flow, `app/report/[id].tsx` report form, `app/blocked.tsx` blocked-users management.
- Filtering: `src/services/supabaseMatching.ts` excludes blocked from deck; `src/services/supabaseMessaging.ts` excludes blocked conversations.
- DB: `supabase/07_block_report.sql` (tables + RLS + block_user RPC), `supabase/09_block_swipe_cleanup.sql` (cascade refinement).

### Push Notifications
- Service: `src/services/pushNotifications.ts` — Expo permissions + token registration.
- Context: registered in `src/services/ServicesContext.tsx` (effect on `currentUser`).
- DB: `supabase/08_push_notifications.sql` — triggers on `messages` and `matches` calling `send_expo_push` via `pg_net` → Expo Push API.
- Gating: needs `extra.eas.projectId` in `app.json` (populated by `eas init`). Without it the service bails with a console warn — see `src/services/pushNotifications.ts:47-56`.

### Intent Removal
- Zero references to `intent` in `src/` or `app/`.
- Migration `supabase/16_drop_intent.sql` exists. Whether it's been applied to the live DB is a Supabase-side check — see App Store submission plan.

## Pending (user-side / out of scope here)

- `eas init` — populates EAS projectId, enables push, enables `eas build`.
- iOS infoPlist strings — covered in Task 2 of this plan.
- Custom SMTP for magic-link emails — requires DNS / domain ownership.
- Privacy policy + EULA URLs — requires hosting.
- Production seed cleanup — user has explicitly deferred this.
- TestFlight build + App Store Connect submission.
```

- [ ] **Step 6: Commit**

```powershell
cd C:\Users\typur\arete_rn
git add docs/superpowers/audits/2026-05-21-pre-launch-state.md
git commit -m "docs: add pre-launch state audit (2026-05-21)"
```

---

## Task 2 — Update app.json for iOS submission

**Why:** Apple requires `NSPhotoLibraryUsageDescription` and `NSCameraUsageDescription` for any app that touches photos or camera (photo upload uses both). `ITSAppUsesNonExemptEncryption: false` skips an export-compliance question per submission. Push needs `expo-notifications` registered as a plugin. Version `0.1.0` is below the App Store norm of `1.0.0` for a launch build.

**Files:**
- Modify: `app.json`

- [ ] **Step 1: Read current app.json**

Already inspected during planning — current contents are 45 lines, `version: "0.1.0"`, no `infoPlist`, plugins are `expo-router`, `expo-font`, `expo-splash-screen` (no `expo-notifications`).

- [ ] **Step 2: Apply edits**

Make the following changes to `app.json` (a single Write that replaces the file is fine — the entire file fits in one screen):

Replacement contents:

```json
{
  "expo": {
    "name": "Arete",
    "slug": "arete",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "arete",
    "userInterfaceStyle": "light",
    "newArchEnabled": true,
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.arete.app",
      "infoPlist": {
        "NSPhotoLibraryUsageDescription": "Arete needs access to your photos so you can add them to your profile.",
        "NSCameraUsageDescription": "Arete uses the camera so you can take a profile photo directly.",
        "ITSAppUsesNonExemptEncryption": false
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon.png",
        "backgroundColor": "#F8F5EF"
      },
      "package": "com.arete.app",
      "edgeToEdgeEnabled": true
    },
    "web": {
      "bundler": "metro",
      "output": "static"
    },
    "notification": {
      "icon": "./assets/images/icon.png",
      "color": "#C66B3D"
    },
    "plugins": [
      "expo-router",
      "expo-font",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 320,
          "resizeMode": "contain",
          "backgroundColor": "#F8F5EF"
        }
      ],
      "expo-notifications"
    ],
    "experiments": {
      "typedRoutes": true,
      "reactCompiler": true
    }
  }
}
```

Notes on each change:
- `version`: `0.1.0` → `1.0.0` (launch build).
- `ios.infoPlist`: three new keys — photo library + camera permission strings (user-facing copy), encryption-exempt flag.
- `notification`: top-level Expo config. `color` is the Android tint, set to the warm orange brand accent (`Colors.accent` is `#C66B3D` per the brand-refresh plan). On iOS this key is harmless.
- `plugins`: append `"expo-notifications"` as a bare string entry.

- [ ] **Step 3: Verify the JSON parses**

```powershell
cd C:\Users\typur\arete_rn
node -e "JSON.parse(require('fs').readFileSync('app.json','utf8')); console.log('ok')"
```

Expected: `ok`.

- [ ] **Step 4: Verify Expo can still load the config**

```powershell
cd C:\Users\typur\arete_rn
npx expo config --type public --json 2>&1 | Select-String -Pattern '"name"|"version"|"bundleIdentifier"|"infoPlist"' -Context 0,1
```

Expected: shows the four substrings; no errors. If Expo complains about a missing image referenced in `notification.icon`, leave it pointing at `./assets/images/icon.png` (already used as app icon).

- [ ] **Step 5: Commit**

```powershell
cd C:\Users\typur\arete_rn
git add app.json
git commit -m "chore: add iOS infoPlist permissions, register expo-notifications plugin, bump to 1.0.0"
```

---

## Task 3 — Typecheck, lint, and dead-code sweep

**Why:** Lock in a clean baseline before UI/UX work begins. Two recent refactors (brand refresh, intent removal) may have left orphaned files or unused imports.

**Files:**
- Modify: any `src/` or `app/` files where issues surface
- No new files

- [ ] **Step 1: Run TypeScript check**

```powershell
cd C:\Users\typur\arete_rn
npx tsc --noEmit
```

Expected: exit code 0, no output. If errors appear, list each one and fix it before continuing. Common post-refactor issues: imports of deleted modules, types referencing dropped fields (`intent`, `intentCategory`).

- [ ] **Step 2: Run ESLint**

```powershell
cd C:\Users\typur\arete_rn
npm run lint
```

If the script doesn't exist, fall back to:
```powershell
npx eslint .
```

Expected: zero errors. Warnings about unused vars/imports — fix them in place. Don't suppress with `eslint-disable` comments; just remove the offending code.

- [ ] **Step 3: Find orphaned files in src/**

For each file in `src/`, check if any other file imports it. Use Grep to find references for a representative sample:

```
For each file F in src/**/*.ts and src/**/*.tsx:
  basename = filename without extension
  Grep pattern: "from.*['\"].*${basename}['\"]"
  If no matches outside F itself → flag as candidate for deletion
```

Limit scope: only investigate files under `src/`. App routes under `app/` are file-based-routing entries — even if nothing imports them, expo-router uses them.

- [ ] **Step 4: For each flagged file, confirm it's truly orphaned**

Before deleting, also Grep for the file's exported identifiers (function/class/component names). If those names appear anywhere, the file isn't dead. Only proceed to delete if both filename and exported names have zero hits.

- [ ] **Step 5: Delete confirmed-orphaned files; rerun typecheck**

```powershell
cd C:\Users\typur\arete_rn
npx tsc --noEmit
```

Expected: still exit code 0.

- [ ] **Step 6: Commit**

```powershell
cd C:\Users\typur\arete_rn
git add -A
git status   # confirm what's staged
git commit -m "chore: clean up unused imports + orphaned files after brand-refresh + intent-removal refactors"
```

If nothing changed (no orphans, no lint issues), skip the commit and note "no dead code found" in the next task's audit doc.

---

## Task 4 — RLS coverage audit

**Why:** RLS-first design means the DB enforces all access rules. Before submission it's worth a one-pass review to confirm every user-touching table has policies covering the four operations (select, insert, update, delete) appropriately. Produces a written audit; doesn't modify SQL.

**Files:**
- Create: `docs/superpowers/audits/2026-05-21-rls-coverage.md`

- [ ] **Step 1: List all `create table` statements across migrations**

Use Grep with `pattern: create table public\\.`, `path: supabase`, `output_mode: content`, `-n: true`.
Capture the table list (profiles, swipes, matches, conversations, messages, blocks, reports, plus any extras).

- [ ] **Step 2: List all `create policy` statements**

Use Grep with `pattern: create policy`, `path: supabase`, `output_mode: content`, `-n: true`.
For each policy, capture: table, operation (`for select|insert|update|delete`), role (`to authenticated|anon`), and condition.

- [ ] **Step 3: For each table, check `alter table ... enable row level security`**

Use Grep with `pattern: enable row level security`, `path: supabase`, `output_mode: content`, `-n: true`.
Every public-facing table should appear. Flag any that don't.

- [ ] **Step 4: Write the audit doc**

Create `docs/superpowers/audits/2026-05-21-rls-coverage.md` with this structure:

```markdown
# RLS Coverage Audit — 2026-05-21

Every public table and its row-level security posture. Read directly from `supabase/*.sql`.

## Table-by-table

### `public.profiles`
- RLS enabled: yes (`supabase/02_policies.sql` line N)
- Policies:
  - SELECT — <condition> (file:line)
  - INSERT — <condition>
  - UPDATE — <condition>
  - DELETE — <condition or "none — handled by auth.users cascade">
- Notes: <anything noteworthy, e.g. push token column is updatable>

### `public.swipes`
- (same structure)

(... one section per table — profiles, swipes, matches, conversations, messages, blocks, reports ...)

## Gaps / Risks

- <Any table missing a policy that the app actually exercises>
- <Any policy that's broader than needed (e.g. `using (true)` on a sensitive table)>
- <Any policy referencing a column that no longer exists, e.g. dropped `intent`>

## Definer functions

List of `security definer` functions and whether their `set search_path` is locked (a missing search_path on definer functions is a known privilege-escalation foot-gun).

- `public.block_user(uuid)` — search_path locked: yes/no
- `public.unblock_user(uuid)` — ...
- `public.send_expo_push(uuid, text, text, jsonb)` — ...
- (etc.)

## Conclusion

One sentence — "ready to ship" or "fix X before ship."
```

Fill in real values from the Grep results. Don't leave `<...>` placeholders.

- [ ] **Step 5: Commit**

```powershell
cd C:\Users\typur\arete_rn
git add docs/superpowers/audits/2026-05-21-rls-coverage.md
git commit -m "docs: add RLS coverage audit (2026-05-21)"
```

---

## Task 5 — Write the App Store submission plan

**Why:** No written plan exists for the submission process itself. This task produces one, so the user has an ordered checklist when they're ready to ship (and so future sessions can pick up exactly where things stand).

**Files:**
- Create: `docs/superpowers/plans/2026-05-21-app-store-submission.md`

- [ ] **Step 1: Draft the submission plan**

Create `docs/superpowers/plans/2026-05-21-app-store-submission.md` with this exact structure (this is the deliverable — fill it out fully, no `TBD`):

```markdown
# App Store Submission Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Get Arete v1.0.0 onto the App Store. Code-side prep is done (Plan 2026-05-21-pre-ui-cleanup) — this plan covers the user-side steps that require accounts, DNS, payment, and Apple-side review.

**Architecture:** Three phases — (A) external accounts + infra, (B) Supabase production hardening, (C) build + submit. Each phase is sequential; phase A and B can run in parallel if multiple sessions are available.

**Tech Stack:** EAS Build, App Store Connect, Apple Developer Program, Supabase Pro (recommended for production), custom SMTP provider (Resend / Postmark / SES).

---

## Phase A — External accounts & infrastructure

### Task A1 — Apple Developer Program enrollment
- [ ] Sign up at developer.apple.com ($99/year). Approval can take 24–48h for individual accounts; longer for organizations.
- [ ] Capture the resulting Team ID.

### Task A2 — App Store Connect record
- [ ] In App Store Connect → My Apps → New App.
  - Platform: iOS
  - Name: Arete
  - Primary language: English (US)
  - Bundle ID: `com.arete.app` (must match `app.json`)
  - SKU: `arete-1`
- [ ] Add Privacy Policy URL and Support URL (Phase A3 produces these).

### Task A3 — Privacy policy + EULA hosting
- [ ] Generate a privacy policy covering: profile data, photos, magic-link auth, push tokens, blocks/reports. Tools: privacypolicies.com or termly.io produce one for free.
- [ ] Host it. Options: a single static page on the marketing domain, or a GitHub Pages site.
- [ ] Use Apple's standard EULA unless you have a reason to customize.

### Task A4 — Custom SMTP for magic-link emails
- [ ] Pick a provider: Resend (free tier 100/day, simplest), Postmark (paid, best deliverability), or AWS SES (cheapest at scale).
- [ ] Verify the sending domain (DKIM + SPF records in DNS).
- [ ] In Supabase dashboard → Authentication → Email → SMTP Settings — paste the provider's host, port, user, password.
- [ ] Customize the magic-link email template (subject, from name). Default Supabase templates land in spam.
- [ ] Send a test magic link to a Gmail address; confirm inbox delivery (not spam).

### Task A5 — EAS project init
- [ ] `cd C:\Users\typur\arete_rn`
- [ ] `npx eas login`
- [ ] `npx eas init` — confirm the project. This writes `extra.eas.projectId` into `app.json`. Commit that change with message `chore: eas init`.
- [ ] After this lands, push notifications will start working in production builds (the gating check in `src/services/pushNotifications.ts:47-56` clears).

---

## Phase B — Supabase production hardening

### Task B1 — Apply pending migrations to production
- [ ] Confirm which migrations have been applied to the live DB. The numbering is: 01–10 and 16. Skipping the SQL editor history, run a check query:
  ```sql
  select column_name from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name = 'intent';
  ```
  Expected: zero rows (column dropped by `16_drop_intent.sql`). If a row comes back, the migration hasn't been applied — paste `supabase/16_drop_intent.sql` into the SQL Editor and run it.
- [ ] Same check for `expo_push_token`:
  ```sql
  select column_name from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name = 'expo_push_token';
  ```
  Expected: one row. If zero, run `supabase/08_push_notifications.sql`.

### Task B2 — Production seed cleanup
- [ ] **Deferred per user instruction (2026-05-21).** When ready: remove placeholder profiles (Sam, Riley, Morgan, etc.) from `supabase/05_seed.sql`, then delete the corresponding rows in the live DB:
  ```sql
  delete from public.profiles where id in (
    -- list the UUIDs from 05_seed.sql here
  );
  ```

### Task B3 — Backup + monitoring
- [ ] Upgrade Supabase to Pro tier ($25/mo) if still on free. Free tier pauses after 7 days idle — not acceptable for production.
- [ ] Enable Point-in-Time Recovery in dashboard → Database → Backups.
- [ ] Add a billing alert at $50/mo to catch runaway pg_net usage.

### Task B4 — pg_net rate-limit sanity
- [ ] Confirm `pg_net` extension is enabled (Database → Extensions). Push triggers need it.
- [ ] No additional config — pg_net handles outbound POSTs in the background.

---

## Phase C — Build & submit

### Task C1 — Configure EAS Build
- [ ] `npx eas build:configure` — creates `eas.json`. Pick "production" profile for the App Store build.
- [ ] Commit `eas.json` with message `chore: add eas.json`.

### Task C2 — Generate icons + screenshots
- [ ] Confirm `assets/images/icon.png` is 1024×1024, opaque, no transparency, no alpha channel (App Store rejects transparent icons).
- [ ] Screenshots: take 5 from the iPhone simulator at the required sizes (App Store Connect lists the exact dimensions). Suggested screens to capture: splash, signin, discover (mid-swipe), match overlay, conversation.

### Task C3 — First production build
- [ ] `npx eas build --platform ios --profile production` — runs in EAS cloud; 15–25 minutes.
- [ ] When complete, EAS provides a link to download the `.ipa` and an option to "Submit to App Store."

### Task C4 — TestFlight
- [ ] Use EAS Submit or App Store Connect to push the build to TestFlight.
- [ ] Add at least one internal tester (yourself). Confirm magic-link sign-in, photo upload, swiping, matching, and push notifications all work on a real device pulled from TestFlight (not Expo Go).
- [ ] If push doesn't fire on the TestFlight build, double-check `expo_push_token` is populated in the `profiles` row for your TestFlight user.

### Task C5 — Submit for review
- [ ] In App Store Connect, add screenshots, description, keywords, support URL, privacy policy URL, age rating (17+ for any UGC/social app per Apple's rules).
- [ ] Answer the App Privacy questionnaire honestly: data collected, used for tracking? (No, unless you add analytics.)
- [ ] Submit. First review typically takes 24–48h; expect at least one rejection round on the first submission of a UGC app — Apple often asks for clarification on moderation, blocking, or terms.

### Task C6 — Post-launch monitoring
- [ ] Watch Supabase logs for trigger errors (pg_net failures, definer-function exceptions).
- [ ] Watch App Store Connect for crash reports.
- [ ] Have a plan for responding to reports submitted via the in-app report form — they pile up in `public.reports`; check daily for the first week.
```

- [ ] **Step 2: Commit**

```powershell
cd C:\Users\typur\arete_rn
git add docs/superpowers/plans/2026-05-21-app-store-submission.md
git commit -m "docs: add App Store submission plan"
```

---

## What's Done When This Plan Completes

- [ ] `docs/superpowers/audits/2026-05-21-pre-launch-state.md` exists and accurately reflects implementation status
- [ ] `app.json` has iOS permission strings, `expo-notifications` plugin, notification config, and version `1.0.0`
- [ ] `npx tsc --noEmit` passes with exit 0
- [ ] `npm run lint` passes with zero errors
- [ ] No orphaned files remain in `src/`
- [ ] `docs/superpowers/audits/2026-05-21-rls-coverage.md` exists and lists every public table with its policy coverage
- [ ] `docs/superpowers/plans/2026-05-21-app-store-submission.md` exists with concrete steps and no placeholders
- [ ] All five changes committed atomically with conventional-commit messages

After this plan: UI/UX work can begin on a clean baseline. The remaining App Store work is documented and entirely user-side (accounts, DNS, payment, Apple review).
