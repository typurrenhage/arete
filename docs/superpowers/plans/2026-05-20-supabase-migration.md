# Supabase Backend Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Swap the in-memory mock service layer for a real Supabase backend so multiple users on multiple devices can use the app together.

**Architecture:** Supabase Postgres + Auth + Storage + Realtime. Three new classes (`SupabaseAuth`, `SupabaseMatching`, `SupabaseMessaging`) implement the existing service interfaces. Magic-link email auth via OTP code (works in Expo Go, no native build needed). Cap enforcement and match creation live in a server-side Postgres function so they can't be cheated.

**Tech Stack:** Supabase (`@supabase/supabase-js`), `expo-file-system`, `base64-arraybuffer`. Existing: Expo SDK 54, React Native 0.81, expo-router, AsyncStorage.

---

## How to read this plan

Tasks alternate between **dashboard work** (clicking around supabase.com) and **code work** (editing files). Both are spelled out click-by-click and line-by-line. Don't skip steps.

Wherever a step says "paste this SQL into the SQL Editor and click Run," that's literal — open the Supabase SQL Editor tab and paste the entire code block.

---

## File Map

```
arete_rn/
├── .env                              # NEW: Supabase URL + anon key
├── supabase/                         # NEW: SQL scripts (for reference; runs via dashboard)
│   ├── 01_schema.sql
│   ├── 02_policies.sql
│   ├── 03_functions.sql
│   ├── 04_storage.sql
│   └── 05_seed.sql
├── src/
│   ├── services/
│   │   ├── supabase.ts              # NEW: shared client
│   │   ├── supabaseAuth.ts          # NEW
│   │   ├── supabaseMatching.ts      # NEW
│   │   ├── supabaseMessaging.ts     # NEW
│   │   ├── photoUpload.ts           # NEW
│   │   ├── types.ts                 # MODIFY: getPendingLikeCount → Promise, add subscribeToMessages, remove addConversation
│   │   ├── ServicesContext.tsx      # MODIFY: instantiate Supabase classes
│   │   ├── mockAuth.ts              # DELETE
│   │   ├── mockMatching.ts          # DELETE
│   │   ├── mockMessaging.ts         # DELETE
│   │   └── mockData.ts              # DELETE
│   └── features/
│       ├── discover/useDiscover.ts  # MODIFY: await pending count
│       └── conversations/useChat.ts # MODIFY: realtime subscription
├── app/
│   ├── index.tsx                    # MODIFY: route by Supabase auth state, remove dev re-onboard flag
│   ├── signin.tsx                   # NEW: magic-link OTP screen
│   └── onboarding/preview.tsx       # MODIFY: upload photos, insert profile via Supabase
```

---

## Task 1 — Create Supabase Project

This is all in the browser, no code.

- [ ] **Step 1: Sign up at supabase.com**

Go to https://supabase.com → click "Start your project" → sign up with GitHub or email. Free tier is fine.

- [ ] **Step 2: Create a new project**

Once logged in, click "New project." Fill in:
- **Name:** `arete`
- **Database password:** generate a strong one and save it to a password manager (you won't need it for app code, but Supabase uses it for direct DB access if you ever need it)
- **Region:** pick the closest one to you geographically
- **Pricing plan:** Free

Click "Create new project." Wait ~2 minutes for provisioning. You'll land on the project dashboard.

- [ ] **Step 3: Copy your project URL and anon key**

Once the project is ready, in the left sidebar, click the gear icon ("Project settings") → click "API" (under "Configuration").

Copy two values to a text file (you'll paste them into `.env` in Task 9):
- **Project URL** — looks like `https://abcdefghijkl.supabase.co`
- **anon public key** — long string starting with `eyJ...` (it's a JWT)

**Important:** the "anon" key is safe to embed in the app — it only allows operations RLS lets through. The "service_role" key below it is NOT safe to embed. Never use the service_role key in client code.

- [ ] **Step 4: Configure email auth**

In the left sidebar: click the "Authentication" icon (looks like a person silhouette) → click "Providers" in the sub-menu.

Find **"Email"** in the list. It should be enabled by default. Click it to expand. Make sure:
- "Enable email provider" is ON
- "Confirm email" is OFF (we want OTP, not confirmation links)
- "Secure email change" can stay default

Scroll down to the **"Email OTP"** section. Make sure "Email OTP" is enabled (it should be on by default).

Click "Save" at the bottom.

That's the entire dashboard setup for now. The rest is SQL.

---

## Task 2 — Database Schema

We'll create the schema by pasting SQL into Supabase's SQL Editor.

**Files:**
- Create: `supabase/01_schema.sql`

- [ ] **Step 1: Save the SQL locally**

Create the file `supabase/01_schema.sql` with this exact content:

```sql
-- Profiles: one row per user (does NOT FK to auth.users so we can seed placeholder users).
-- RLS enforces that real users can only insert/update their own row.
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

-- Swipes: one row per (swiper, target) pair. Right-swipes use action='like'; left-swipes use 'pass'.
create table public.swipes (
  swiper_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  action text not null check (action in ('like', 'pass')),
  created_at timestamptz not null default now(),
  primary key (swiper_id, target_id)
);
create index swipes_target_action_idx on public.swipes (target_id, action);

-- Conversations: one row per matched pair's chat.
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  assigned_prompts text[] not null default '{}',
  last_message text not null default '',
  last_message_timestamp timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Matches: one row per mutual match. Canonical user_a_id < user_b_id keeps it unique.
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.profiles(id) on delete cascade,
  user_b_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_a_id < user_b_id),
  unique (user_a_id, user_b_id)
);
create index matches_user_a_idx on public.matches (user_a_id);
create index matches_user_b_idx on public.matches (user_b_id);

-- Messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create index messages_conv_created_idx on public.messages (conversation_id, created_at);

-- Trigger: bump conversations.last_message and timestamp on each new message.
create or replace function public.update_conversation_last_message()
returns trigger
language plpgsql
as $$
begin
  update public.conversations
  set last_message = new.text,
      last_message_timestamp = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_update_conversation
after insert on public.messages
for each row execute function public.update_conversation_last_message();

-- Prompts: pool of 20 conversation prompts. swipe_right() pulls 3 at random per match.
create table public.prompts (
  id serial primary key,
  text text not null
);
insert into public.prompts (text) values
  ('What''s the most contrarian belief you hold that most people would disagree with?'),
  ('What''s the thing you''re working on that you can''t stop thinking about?'),
  ('What''s one thing you''ve changed your mind on in the last year?'),
  ('What does your ideal collaboration look like day-to-day?'),
  ('What problem are you most obsessed with solving right now?'),
  ('What''s the best thing you''ve read or listened to recently?'),
  ('What''s something you''re trying to get better at?'),
  ('What''s the project or idea you keep coming back to but haven''t started yet?'),
  ('What would you work on if you knew it couldn''t fail?'),
  ('How do you like to structure your work — are you a sprinter or a marathoner?'),
  ('What''s your biggest current bottleneck?'),
  ('What''s a skill you have that most people don''t know about?'),
  ('What does success look like for you in the next 12 months?'),
  ('What kind of people bring out the best in you?'),
  ('What''s the most useful framework you use to make decisions?'),
  ('What rabbit hole have you gone down recently?'),
  ('What''s something you believe about your industry that most insiders wouldn''t say out loud?'),
  ('What''s your current morning/work routine?'),
  ('What are you trying to figure out right now?'),
  ('What''s the conversation you wish someone would start with you?');

-- Enable Realtime publication on messages so clients can subscribe to new ones.
alter publication supabase_realtime add table public.messages;
```

- [ ] **Step 2: Run it in Supabase**

In the Supabase dashboard, click the **"SQL Editor"** icon in the left sidebar (looks like a `>_` prompt).

Click **"+ New query"** in the top-left. Paste the entire content of `supabase/01_schema.sql` into the editor. Click **"Run"** (bottom-right, or `Ctrl+Enter`).

Expected: green "Success. No rows returned" message at the bottom.

If you see an error, paste the error here and I'll help fix it.

- [ ] **Step 3: Verify the tables**

In the sidebar, click **"Table Editor"**. You should see six tables in the `public` schema: `profiles`, `swipes`, `conversations`, `matches`, `messages`, `prompts`. Click `prompts` — you should see 20 rows.

- [ ] **Step 4: Commit**

```bash
cd arete_rn
git add supabase/01_schema.sql
git commit -m "feat: add Supabase database schema"
```

---

## Task 3 — Row-Level Security Policies

Without these, anyone with the anon key could read every user's swipes and messages.

**Files:**
- Create: `supabase/02_policies.sql`

- [ ] **Step 1: Save the SQL locally**

Create `supabase/02_policies.sql`:

```sql
-- Enable RLS on every table.
alter table public.profiles enable row level security;
alter table public.swipes enable row level security;
alter table public.conversations enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;

-- profiles: anyone authenticated can read any active profile (needed for the deck).
create policy profiles_select on public.profiles
  for select to authenticated
  using (is_active = true);

-- profiles: user can only insert their own row (id must equal their auth uid).
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

-- profiles: user can only update their own row.
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- swipes: a user can only read swipes they made (their own outgoing).
create policy swipes_select on public.swipes
  for select to authenticated
  using (swiper_id = auth.uid());

-- swipes: a user can only insert swipes where they are the swiper.
create policy swipes_insert on public.swipes
  for insert to authenticated
  with check (swiper_id = auth.uid());

-- matches: a user can read matches they're part of.
create policy matches_select on public.matches
  for select to authenticated
  using (user_a_id = auth.uid() or user_b_id = auth.uid());

-- conversations: visible if the user is part of the linked match.
create policy conversations_select on public.conversations
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.conversation_id = conversations.id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- messages: readable if the user is part of the conversation's match.
create policy messages_select on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.conversation_id = messages.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- messages: insertable only when the user is the sender AND part of the conversation.
create policy messages_insert on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.conversation_id = messages.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- prompts: read-only to all authenticated users.
alter table public.prompts enable row level security;
create policy prompts_select on public.prompts
  for select to authenticated
  using (true);
```

- [ ] **Step 2: Run it in Supabase**

Back to SQL Editor → New query → paste the file content → Run.

Expected: "Success. No rows returned."

- [ ] **Step 3: Commit**

```bash
git add supabase/02_policies.sql
git commit -m "feat: add Supabase RLS policies"
```

---

## Task 4 — Stored Functions (Cap Enforcement)

The `swipe_right` function is the only place the match cap is enforced. Client code calls it via RPC.

**Files:**
- Create: `supabase/03_functions.sql`

- [ ] **Step 1: Save the SQL locally**

Create `supabase/03_functions.sql`:

```sql
-- swipe_right: the only safe way to attempt a match. Enforces the 3-match weekly cap
-- atomically on the server. Returns JSON describing what happened.
create or replace function public.swipe_right(target uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_count int;
  target_count int;
  reciprocal text;
  new_conv_id uuid;
  new_match record;
  user_a uuid;
  user_b uuid;
begin
  if caller is null then
    raise exception 'Not authenticated';
  end if;
  if target = caller then
    raise exception 'Cannot swipe on yourself';
  end if;

  -- Caller's match count.
  select weekly_match_count into caller_count from public.profiles where id = caller;
  if caller_count is null then
    raise exception 'Caller profile not found';
  end if;
  if caller_count >= 3 then
    -- At cap: swipe is fully blocked, not even recorded.
    return json_build_object('match', null, 'queued', false, 'blocked', true);
  end if;

  -- Record the swipe (upsert so the user can retry without duplicate-key errors).
  insert into public.swipes (swiper_id, target_id, action)
  values (caller, target, 'like')
  on conflict (swiper_id, target_id) do update set action = 'like', created_at = now();

  -- Target's cap. If target is capped, swipe is queued but no match created yet.
  select weekly_match_count into target_count from public.profiles where id = target;
  if target_count is null then
    return json_build_object('match', null, 'queued', false, 'blocked', false);
  end if;
  if target_count >= 3 then
    return json_build_object('match', null, 'queued', true, 'blocked', false);
  end if;

  -- Mutual check: did target previously right-swipe me?
  select action into reciprocal from public.swipes
   where swiper_id = target and target_id = caller;
  if reciprocal is null or reciprocal <> 'like' then
    return json_build_object('match', null, 'queued', false, 'blocked', false);
  end if;

  -- Mutual match! Create conversation with 3 random prompts, create match row, bump both counts.
  insert into public.conversations (assigned_prompts)
  values ((select array(select text from public.prompts order by random() limit 3)))
  returning id into new_conv_id;

  if caller < target then
    user_a := caller;
    user_b := target;
  else
    user_a := target;
    user_b := caller;
  end if;

  insert into public.matches (user_a_id, user_b_id, conversation_id)
  values (user_a, user_b, new_conv_id)
  returning * into new_match;

  update public.profiles set weekly_match_count = weekly_match_count + 1
   where id in (caller, target);

  return json_build_object(
    'match', row_to_json(new_match),
    'queued', false,
    'blocked', false,
    'conversation_id', new_conv_id
  );
end;
$$;

-- swipe_left: simple pass. Could be done via direct insert+RLS but wrapping keeps API symmetric.
create or replace function public.swipe_left(target uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.swipes (swiper_id, target_id, action)
  values (auth.uid(), target, 'pass')
  on conflict (swiper_id, target_id) do update set action = 'pass', created_at = now();
$$;

-- pending_like_count: number of users who right-swiped me but I haven't responded to yet.
-- Powers the "X people are waiting" retention hook.
create or replace function public.pending_like_count(for_user uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.swipes s
  where s.target_id = for_user
    and s.action = 'like'
    and not exists (
      select 1 from public.swipes s2
      where s2.swiper_id = for_user
        and s2.target_id = s.swiper_id
    );
$$;

-- Grant execute to authenticated role.
grant execute on function public.swipe_right(uuid) to authenticated;
grant execute on function public.swipe_left(uuid) to authenticated;
grant execute on function public.pending_like_count(uuid) to authenticated;
```

- [ ] **Step 2: Run it in Supabase**

SQL Editor → New query → paste → Run. Expected: "Success."

- [ ] **Step 3: Commit**

```bash
git add supabase/03_functions.sql
git commit -m "feat: add Supabase RPC functions (swipe_right with cap enforcement)"
```

---

## Task 5 — Storage Bucket for Photos

- [ ] **Step 1: Create the bucket**

In the Supabase dashboard sidebar, click **"Storage"** (bucket icon).

Click **"New bucket"**. Fill in:
- **Name:** `profile-photos`
- **Public bucket:** ON (toggle the switch)
- Leave other options default

Click **"Create bucket"**.

- [ ] **Step 2: Save storage policies SQL locally**

Create `supabase/04_storage.sql`:

```sql
-- Anyone (even unauthenticated) can view profile photos. Path includes the user's uuid
-- so security relies on hard-to-guess URLs.
create policy "Public profile photos read"
on storage.objects for select
to public
using (bucket_id = 'profile-photos');

-- Authenticated users can only upload to a folder named after their own user id.
create policy "Users upload to own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users update own folder"
on storage.objects for update
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users delete own folder"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
```

- [ ] **Step 3: Run it**

SQL Editor → New query → paste → Run. Expected: "Success."

- [ ] **Step 4: Commit**

```bash
git add supabase/04_storage.sql
git commit -m "feat: add Supabase storage policies"
```

---

## Task 6 — Seed Placeholder Profiles

So the deck isn't empty when you first sign in.

**Files:**
- Create: `supabase/05_seed.sql`

- [ ] **Step 1: Save the SQL locally**

Create `supabase/05_seed.sql`:

```sql
-- Six placeholder profiles. Their uuids are not tied to auth.users, so they can't sign in.
-- They exist purely as deck content. weekly_match_count is fixed; real users right-swiping
-- them will create one-sided pending likes that never resolve to a match (acceptable for MVP).
insert into public.profiles (id, name, bio, intent, intent_category, tags, weekly_match_count, is_active) values
  ('11111111-1111-1111-1111-111111111111', 'Sam',
   'Indie hacker, 3 profitable products. Currently working on an AI writing tool. Distribution matters more than product 90% of the time.',
   'Want to trade notes weekly with another operator', 'accountability',
   ARRAY['AI', 'Marketing', 'Writing', 'Startups', 'Productivity'], 0, true),

  ('22222222-2222-2222-2222-222222222222', 'Riley',
   'VC-backed founder, first company failed, second getting traction. Philosophy major who somehow ended up in tech.',
   'Brainstorming partner for a new category in B2B SaaS', 'brainstorm',
   ARRAY['Philosophy', 'Startups', 'Leadership', 'Mindset', 'Investing'], 0, true),

  ('33333333-3333-3333-3333-333333333333', 'Morgan',
   'Growth lead at a unicorn, thinking about going independent. Obsessed with retention mechanics and community-led growth.',
   'Just want interesting conversations with interesting people', 'justChat',
   ARRAY['Marketing', 'Startups', 'Meditation', 'Psychology', 'Leadership'], 0, true),

  ('44444444-4444-4444-4444-444444444444', 'Casey',
   '10 years in product, now advising early-stage startups. Looking for ambitious peers to trade notes and push each other.',
   'Ambitious peers to push each other', 'friends',
   ARRAY['Startups', 'Leadership', 'Productivity', 'Design', 'Mindset'], 0, true),

  ('55555555-5555-5555-5555-555555555555', 'Drew',
   'Full-stack engineer, previously CTO at an acquired startup. Now consulting and building small tools. Into Web3 infrastructure.',
   'Looking for a product-minded cofounder for a Web3 idea', 'cofounder',
   ARRAY['Web3', 'AI', 'Startups', 'Investing', 'Creativity'], 0, true),

  ('66666666-6666-6666-6666-666666666666', 'Taylor',
   'Researcher turned entrepreneur. Working on biotech + AI intersection. Think often about how incentive structures shape behavior.',
   'Collaborate on research or early-stage science startups', 'collaboration',
   ARRAY['AI', 'Writing', 'Philosophy', 'Psychology', 'Investing'], 0, true);
```

- [ ] **Step 2: Run it**

SQL Editor → New query → paste → Run. Expected: "Success. 6 rows affected."

- [ ] **Step 3: Verify**

Table Editor → `profiles` table → you should see the 6 rows.

- [ ] **Step 4: Commit**

```bash
git add supabase/05_seed.sql
git commit -m "feat: seed placeholder profiles"
```

---

## Task 7 — Install Supabase Client + Supporting Packages

Back to local development.

**Files:**
- Modify: `package.json` (via npm install)

- [ ] **Step 1: Install packages**

In your terminal (Windows PowerShell or Bash), from the project root:

```bash
cd arete_rn
npx expo install @supabase/supabase-js react-native-url-polyfill expo-file-system
npm install base64-arraybuffer
```

Expected: packages added to `package.json`, no install errors.

- [ ] **Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add Supabase + photo upload deps"
```

---

## Task 8 — Set Up Environment Variables

**Files:**
- Create: `.env`
- Create: `.env.example`
- Modify: `.gitignore` (ensure `.env` is excluded)

- [ ] **Step 1: Create `.env`**

In the project root, create `arete_rn/.env` with the values you copied in Task 1 Step 3:

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...your_full_anon_key...
```

Replace both placeholder lines with your real values. **No quotes**, no spaces around the `=`.

- [ ] **Step 2: Create `.env.example`**

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

This is a template committed to git; your actual `.env` is not.

- [ ] **Step 3: Verify `.gitignore` excludes `.env`**

Open `.gitignore` and confirm there's a line `*.env*.local` or `.env` in there. Expo's default `.gitignore` includes `.env*.local` but NOT `.env` — add it. Open `arete_rn/.gitignore` and look for the line:

```
# local env files
.env*.local
```

If you see only `.env*.local`, add this line right below it:

```
.env
```

So the section becomes:
```
# local env files
.env*.local
.env
```

- [ ] **Step 4: Commit**

```bash
git add .env.example .gitignore
git commit -m "chore: add env config for Supabase"
```

Do NOT `git add .env` — it contains a secret-ish key (anon is technically public but it's still cleaner not to commit it).

---

## Task 9 — Create the Supabase Client

**Files:**
- Create: `src/services/supabase.ts`

- [ ] **Step 1: Create the file**

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env',
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/services/supabase.ts
git commit -m "feat: add Supabase client"
```

---

## Task 10 — Update the Service Interfaces

**Files:**
- Modify: `src/services/types.ts`

- [ ] **Step 1: Replace the file contents**

```typescript
import type { Conversation, Match, Message, User } from '@/src/models/types';

export interface AuthService {
  getCurrentUser(): User | null;
  signIn(): Promise<User>;
  updateCurrentUser(user: User): Promise<void>;
}

export interface MatchingService {
  registerCurrentUser(user: User): Promise<void>;
  fetchCandidates(forUser: User): Promise<User[]>;
  // Returns a Match if both users have right-swiped each other AND neither is at the cap.
  // Returns null and skips recording the swipe if currentUser is at cap.
  // Returns null but records the swipe if candidate is at cap (queued for next reset).
  swipeRight(candidateID: string, currentUserID: string): Promise<Match | null>;
  swipeLeft(candidateID: string, currentUserID: string): Promise<void>;
  // Number of users who right-swiped on this user AND this user hasn't responded yet.
  getPendingLikeCount(userID: string): Promise<number>;
}

export interface MessagingService {
  fetchConversations(userID: string): Promise<Conversation[]>;
  fetchMessages(conversationID: string): Promise<Message[]>;
  sendMessage(text: string, conversationID: string, senderID: string): Promise<Message>;
  // Subscribes to new messages in this conversation. Returns an unsubscribe function.
  subscribeToMessages(conversationID: string, onMessage: (m: Message) => void): () => void;
}
```

> **Note:** Three signature changes from the mock interface:
> - `updateCurrentUser` is now `Promise<void>` (writes to DB)
> - `registerCurrentUser` is now `Promise<void>` (writes to DB)
> - `getPendingLikeCount` is now `Promise<number>` (DB roundtrip)
> - `subscribeToMessages` is new
> - `addConversation` is removed (conversations are created server-side now)

- [ ] **Step 2: Commit**

```bash
git add src/services/types.ts
git commit -m "refactor: update service interfaces for async + realtime"
```

---

## Task 11 — Implement SupabaseAuth

**Files:**
- Create: `src/services/supabaseAuth.ts`

- [ ] **Step 1: Create the file**

```typescript
import type { User } from '@/src/models/types';
import type { AuthService } from './types';
import { supabase } from './supabase';

export class SupabaseAuth implements AuthService {
  private current: User | null = null;

  setCurrentUser(user: User | null) {
    this.current = user;
  }

  getCurrentUser(): User | null {
    return this.current;
  }

  // Magic-link sign-in is handled in the sign-in screen via signInWithOtp + verifyOtp.
  // This method satisfies the interface; in practice the ServicesContext handles auth flow.
  async signIn(): Promise<User> {
    throw new Error('Use signInWithOtp / verifyOtp via the sign-in screen, not auth.signIn()');
  }

  async updateCurrentUser(user: User): Promise<void> {
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      name: user.name,
      bio: user.bio,
      intent: user.intent,
      intent_category: user.intentCategory,
      tags: user.tags,
      photo_urls: user.profileImageURLs,
      weekly_match_count: user.weeklyMatchCount,
      is_active: user.isActive,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    this.current = user;
  }

  // Fetch the profile row for the given auth user id. Returns null if no profile yet
  // (user signed up but hasn't completed onboarding).
  async fetchProfile(userID: string): Promise<User | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userID)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return rowToUser(data);
  }
}

// Convert a DB row to the User model used by the app.
export function rowToUser(row: any): User {
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    intent: row.intent,
    intentCategory: row.intent_category,
    tags: row.tags ?? [],
    profileImageURLs: row.photo_urls ?? [],
    weeklyMatchCount: row.weekly_match_count,
    matchedUserIDs: [], // populated separately when needed
    passedUserIDs: [],
    isActive: row.is_active,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/supabaseAuth.ts
git commit -m "feat: add SupabaseAuth implementation"
```

---

## Task 12 — Photo Upload Helper

**Files:**
- Create: `src/services/photoUpload.ts`

- [ ] **Step 1: Create the file**

```typescript
import { decode as decodeBase64 } from 'base64-arraybuffer';
// Legacy import: the new expo-file-system API in SDK 54 doesn't expose readAsStringAsync
// at the root; that helper lives under /legacy.
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './supabase';

const BUCKET = 'profile-photos';

// Uploads a local file URI (from expo-image-picker) to Supabase Storage.
// Returns the public URL. Path: {userID}/{timestamp}-{random}.jpg
export async function uploadPhoto(localURI: string, userID: string): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(localURI, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const arrayBuffer = decodeBase64(base64);

  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const path = `${userID}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, arrayBuffer, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

// Uploads multiple photos sequentially. Returns array of public URLs in input order.
// Local URIs (file://) are uploaded; existing https:// URLs are left as-is (already uploaded).
export async function uploadPhotos(uris: string[], userID: string): Promise<string[]> {
  const out: string[] = [];
  for (const uri of uris) {
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      out.push(uri);
    } else {
      out.push(await uploadPhoto(uri, userID));
    }
  }
  return out;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/photoUpload.ts
git commit -m "feat: add photo upload helper for Supabase Storage"
```

---

## Task 13 — Implement SupabaseMatching

**Files:**
- Create: `src/services/supabaseMatching.ts`

- [ ] **Step 1: Create the file**

```typescript
import type { Match, User } from '@/src/models/types';
import type { MatchingService } from './types';
import { rowToUser } from './supabaseAuth';
import { supabase } from './supabase';

export class SupabaseMatching implements MatchingService {
  async registerCurrentUser(user: User): Promise<void> {
    // Profile creation is handled by SupabaseAuth.updateCurrentUser; this is a no-op shim.
    // The interface keeps this method so the rest of the app doesn't change.
    return;
  }

  async fetchCandidates(forUser: User): Promise<User[]> {
    // 1. All active profiles except the user.
    const { data: profiles, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('is_active', true)
      .neq('id', forUser.id);
    if (profErr) throw profErr;
    if (!profiles) return [];

    // 2. IDs the user has already swiped on (any action).
    const { data: swipes, error: swipeErr } = await supabase
      .from('swipes')
      .select('target_id')
      .eq('swiper_id', forUser.id);
    if (swipeErr) throw swipeErr;

    const swiped = new Set((swipes ?? []).map((s) => s.target_id));
    const candidates = profiles
      .filter((p) => !swiped.has(p.id))
      .map(rowToUser);

    // 3. Sort client-side by tag-overlap score (+5 for matching intent category).
    candidates.sort((a, b) => score(b, forUser) - score(a, forUser));
    return candidates;
  }

  async swipeRight(candidateID: string, _currentUserID: string): Promise<Match | null> {
    const { data, error } = await supabase.rpc('swipe_right', { target: candidateID });
    if (error) throw error;
    if (!data || !data.match) return null;
    const m = data.match;
    return {
      id: m.id,
      userIDs: [m.user_a_id, m.user_b_id],
      createdAt: new Date(m.created_at).getTime(),
      conversationID: m.conversation_id,
    };
  }

  async swipeLeft(candidateID: string, _currentUserID: string): Promise<void> {
    const { error } = await supabase.rpc('swipe_left', { target: candidateID });
    if (error) throw error;
  }

  async getPendingLikeCount(userID: string): Promise<number> {
    const { data, error } = await supabase.rpc('pending_like_count', { for_user: userID });
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  }
}

function score(candidate: User, current: User): number {
  const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
  let s = shared * 10;
  if (candidate.intentCategory === current.intentCategory) s += 5;
  return s;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/supabaseMatching.ts
git commit -m "feat: add SupabaseMatching with RPC-based cap enforcement"
```

---

## Task 14 — Implement SupabaseMessaging

**Files:**
- Create: `src/services/supabaseMessaging.ts`

- [ ] **Step 1: Create the file**

```typescript
import type { Conversation, Message } from '@/src/models/types';
import type { MessagingService } from './types';
import { supabase } from './supabase';

export class SupabaseMessaging implements MessagingService {
  async fetchConversations(userID: string): Promise<Conversation[]> {
    // Conversations the user is part of, joined via matches.
    const { data, error } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id, conversation_id, conversations(*)')
      .or(`user_a_id.eq.${userID},user_b_id.eq.${userID}`);
    if (error) throw error;
    if (!data) return [];

    return data
      .map((row: any): Conversation | null => {
        const c = row.conversations;
        if (!c) return null;
        return {
          id: c.id,
          participantIDs: [row.user_a_id, row.user_b_id],
          lastMessage: c.last_message ?? '',
          lastMessageTimestamp: new Date(c.last_message_timestamp).getTime(),
          assignedPrompts: c.assigned_prompts ?? [],
        };
      })
      .filter((c): c is Conversation => c !== null)
      .sort((a, b) => b.lastMessageTimestamp - a.lastMessageTimestamp);
  }

  async fetchMessages(conversationID: string): Promise<Message[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationID)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToMessage);
  }

  async sendMessage(text: string, conversationID: string, senderID: string): Promise<Message> {
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationID, sender_id: senderID, text })
      .select()
      .single();
    if (error) throw error;
    return rowToMessage(data);
  }

  subscribeToMessages(
    conversationID: string,
    onMessage: (m: Message) => void,
  ): () => void {
    const channel = supabase
      .channel(`messages:${conversationID}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationID}`,
        },
        (payload) => {
          onMessage(rowToMessage(payload.new));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }
}

function rowToMessage(row: any): Message {
  return {
    id: row.id,
    senderID: row.sender_id,
    text: row.text,
    timestamp: new Date(row.created_at).getTime(),
    isPrompt: false,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/supabaseMessaging.ts
git commit -m "feat: add SupabaseMessaging with realtime subscription"
```

---

## Task 15 — Wire Supabase into ServicesContext

**Files:**
- Modify: `src/services/ServicesContext.tsx`

- [ ] **Step 1: Replace the file contents**

```typescript
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@/src/models/types';
import type { AuthService, MatchingService, MessagingService } from './types';
import { SupabaseAuth } from './supabaseAuth';
import { SupabaseMatching } from './supabaseMatching';
import { SupabaseMessaging } from './supabaseMessaging';
import { supabase } from './supabase';

interface ServicesValue {
  auth: AuthService;
  matching: MatchingService;
  messaging: MessagingService;
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;
  authReady: boolean;
  authUserID: string | null;
  // Helper kept for source compatibility — conversation creation now happens server-side.
  createConversationForMatch(participantIDs: string[], conversationID: string, prompts: string[]): void;
  // Active profiles cached at first load. Used by MatchSuccessOverlay etc.
  allUsers: User[];
  refreshAllUsers: () => Promise<void>;
}

const ServicesCtx = createContext<ServicesValue | null>(null);

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const authRef = useRef<SupabaseAuth>(new SupabaseAuth());
  const matchingRef = useRef<SupabaseMatching>(new SupabaseMatching());
  const messagingRef = useRef<SupabaseMessaging>(new SupabaseMessaging());

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUserID, setAuthUserID] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);

  const refreshAllUsers = async () => {
    const { data } = await supabase.from('profiles').select('*').eq('is_active', true);
    if (data) {
      const { rowToUser } = await import('./supabaseAuth');
      setAllUsers(data.map(rowToUser));
    }
  };

  useEffect(() => {
    // On mount: check current session, then subscribe to auth changes.
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      setAuthUserID(uid);
      if (uid) {
        const profile = await authRef.current.fetchProfile(uid);
        if (profile) {
          authRef.current.setCurrentUser(profile);
          setCurrentUser(profile);
        }
      }
      setAuthReady(true);
      await refreshAllUsers();
    })();

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const uid = session?.user?.id ?? null;
      setAuthUserID(uid);
      if (!uid) {
        authRef.current.setCurrentUser(null);
        setCurrentUser(null);
        return;
      }
      const profile = await authRef.current.fetchProfile(uid);
      if (profile) {
        authRef.current.setCurrentUser(profile);
        setCurrentUser(profile);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<ServicesValue>(
    () => ({
      auth: authRef.current,
      matching: matchingRef.current,
      messaging: messagingRef.current,
      currentUser,
      setCurrentUser: (u) => {
        authRef.current.setCurrentUser(u);
        setCurrentUser(u);
      },
      authReady,
      authUserID,
      createConversationForMatch: () => {
        // Server-side now. Kept as a no-op so existing callers don't need changes.
      },
      allUsers,
      refreshAllUsers,
    }),
    [currentUser, authReady, authUserID, allUsers],
  );

  return <ServicesCtx.Provider value={value}>{children}</ServicesCtx.Provider>;
}

export function useServices(): ServicesValue {
  const v = useContext(ServicesCtx);
  if (!v) throw new Error('useServices must be used inside <ServicesProvider>');
  return v;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/services/ServicesContext.tsx
git commit -m "feat: wire Supabase services into context with auth state subscription"
```

---

## Task 16 — Create the Sign-In Screen

Magic-link via OTP code (no deep-linking needed; user pastes 6-digit code).

**Files:**
- Create: `app/signin.tsx`

- [ ] **Step 1: Create the file**

```typescript
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { supabase } from '@/src/services/supabase';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    setError(null);
    if (!email.includes('@')) {
      setError('Please enter a valid email.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setStage('otp');
  };

  const verifyCode = async () => {
    setError(null);
    if (code.length !== 6) {
      setError('Code is 6 digits.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.replace('/');
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <View style={styles.content}>
          <Text style={styles.title}>Welcome to Arete</Text>
          <Text style={styles.subtitle}>
            {stage === 'email' ? 'Enter your email to sign in or sign up' : `Enter the 6-digit code we sent to ${email}`}
          </Text>

          {stage === 'email' ? (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={Colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={sendCode}
              />
              {error && <Text style={styles.error}>{error}</Text>}
              <PrimaryButton title={loading ? 'Sending…' : 'Send code'} onPress={sendCode} disabled={loading} />
            </>
          ) : (
            <>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(t.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="6-digit code"
                placeholderTextColor={Colors.textSecondary}
                keyboardType="number-pad"
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={verifyCode}
              />
              {error && <Text style={styles.error}>{error}</Text>}
              {loading ? (
                <ActivityIndicator color={Colors.accent} />
              ) : (
                <>
                  <PrimaryButton title="Verify" onPress={verifyCode} />
                  <PrimaryButton title="Use a different email" onPress={() => setStage('email')} variant="outlined" />
                </>
              )}
            </>
          )}
        </View>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { flex: 1, padding: Spacing.md, justifyContent: 'center', gap: Spacing.sm },
  title: { ...Type.headline(32), color: Colors.textPrimary, textAlign: 'center' },
  subtitle: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center', marginBottom: Spacing.md },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
  },
  error: { ...Type.micro(), color: Colors.accentSecondary },
});
```

- [ ] **Step 2: Register the screen in root layout**

The screen is auto-picked up by expo-router since it's at `app/signin.tsx`. No `_layout.tsx` change needed if root layout uses a typed Stack.

- [ ] **Step 3: Commit**

```bash
git add app/signin.tsx
git commit -m "feat: add magic-link sign-in screen"
```

---

## Task 17 — Update Splash Routing (app/index.tsx)

The auth-gating logic. Routes to: sign-in / onboarding / tabs based on auth + profile state.

**Files:**
- Modify: `app/index.tsx`

- [ ] **Step 1: Replace the file contents**

```typescript
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Colors } from '@/src/constants/theme';
import { useServices } from '@/src/services/ServicesContext';

export default function Index() {
  const router = useRouter();
  const { authReady, authUserID, currentUser } = useServices();

  useEffect(() => {
    if (!authReady) return;
    if (!authUserID) {
      router.replace('/signin');
    } else if (!currentUser) {
      // Signed in but no profile row yet → finish onboarding.
      router.replace('/onboarding/welcome');
    } else {
      router.replace('/(tabs)/discover');
    }
  }, [authReady, authUserID, currentUser, router]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <ActivityIndicator color={Colors.accent} />
    </View>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/index.tsx
git commit -m "feat: route by Supabase auth state, remove dev re-onboard flag"
```

---

## Task 18 — Update preview.tsx (Upload Photos + Write Profile)

**Files:**
- Modify: `app/onboarding/preview.tsx`

- [ ] **Step 1: Replace the file contents**

```typescript
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import { useOnboarding } from '@/src/features/onboarding/useOnboarding';
import { OnboardingProgress } from '@/src/features/onboarding/OnboardingProgress';
import { useServices } from '@/src/services/ServicesContext';
import { uploadPhotos } from '@/src/services/photoUpload';
import type { User } from '@/src/models/types';

export default function Preview() {
  const router = useRouter();
  const { state, reset } = useOnboarding();
  const { auth, setCurrentUser, authUserID, refreshAllUsers } = useServices();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUser: User = {
    id: authUserID ?? 'preview',
    name: state.name,
    profileImageURLs: state.profileImageURLs,
    bio: state.bio,
    tags: state.tags,
    intent: state.intent,
    intentCategory: state.intentCategory ?? 'justChat',
    weeklyMatchCount: 0,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: true,
  };

  const submit = async () => {
    if (!authUserID) {
      setError('Not signed in. Please restart the app.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const uploadedURLs = await uploadPhotos(state.profileImageURLs, authUserID);
      const real: User = { ...previewUser, id: authUserID, profileImageURLs: uploadedURLs };
      await auth.updateCurrentUser(real);
      setCurrentUser(real);
      await refreshAllUsers();
      await reset();
      router.replace('/(tabs)/discover');
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong.');
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <OnboardingProgress step={5} />
      <Text style={styles.helper}>This is how you&apos;ll appear to others</Text>
      <View style={styles.cardWrap}>
        <DiscoverCard user={previewUser} />
      </View>
      <Text style={styles.cue}>People with complete profiles get 3x more matches.</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={{ flex: 1 }} />
      <View style={{ gap: Spacing.xs }}>
        {submitting ? (
          <ActivityIndicator color={Colors.accent} />
        ) : (
          <>
            <PrimaryButton title="Looks good →" onPress={submit} />
            <PrimaryButton title="Edit" onPress={() => router.back()} variant="outlined" />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  helper: { ...Type.micro(), color: Colors.textSecondary, textAlign: 'center', marginVertical: Spacing.sm },
  cardWrap: {},
  cue: { ...Type.micro(), color: Colors.accent, textAlign: 'center', marginTop: Spacing.sm },
  error: { ...Type.micro(), color: Colors.accentSecondary, textAlign: 'center', marginTop: Spacing.sm },
});
```

- [ ] **Step 2: Commit**

```bash
git add app/onboarding/preview.tsx
git commit -m "feat: upload photos and write profile via Supabase on onboarding submit"
```

---

## Task 19 — Update useDiscover for Async Pending Count

**Files:**
- Modify: `src/features/discover/useDiscover.ts`

- [ ] **Step 1: Replace the file contents**

```typescript
import { useEffect, useState } from 'react';
import type { Match, User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import { useServices } from '@/src/services/ServicesContext';

export function useDiscover() {
  const { matching, currentUser } = useServices();
  const [candidates, setCandidates] = useState<User[]>([]);
  const [index, setIndex] = useState(0);
  const [weekly, setWeekly] = useState(currentUser?.weeklyMatchCount ?? 0);
  const [pendingCount, setPendingCount] = useState(0);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshPendingCount = async () => {
    if (!currentUser) return;
    try {
      const n = await matching.getPendingLikeCount(currentUser.id);
      setPendingCount(n);
    } catch {}
  };

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    setWeekly(currentUser.weeklyMatchCount);
    matching.fetchCandidates(currentUser).then((c) => {
      setCandidates(c);
      setLoading(false);
    });
    refreshPendingCount();
  }, [currentUser, matching]);

  const isAtLimit = weekly >= MatchingConfig.weeklyLimit;
  const isDeckEmpty = !loading && index >= candidates.length;

  const swipeRight = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      setNewMatch(match);
      setWeekly((w) => w + 1);
    }
    refreshPendingCount();
  };

  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
    refreshPendingCount();
  };

  return {
    candidates,
    index,
    weekly,
    pendingCount,
    newMatch,
    loading,
    isAtLimit,
    isDeckEmpty,
    swipeRight,
    swipeLeft,
    dismissMatch: () => setNewMatch(null),
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/features/discover/useDiscover.ts
git commit -m "refactor: useDiscover handles async pending count, server-side match creation"
```

---

## Task 20 — Update useChat for Realtime

**Files:**
- Modify: `src/features/conversations/useChat.ts`

- [ ] **Step 1: Replace the file contents**

```typescript
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { Conversation, Message } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export function useChat(conversationID: string) {
  const { messaging, currentUser } = useServices();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!currentUser) return;
    messaging.fetchConversations(currentUser.id).then((all) => {
      const conv = all.find((c) => c.id === conversationID) ?? null;
      setConversation(conv);
    });
    messaging.fetchMessages(conversationID).then(setMessages);
  }, [conversationID, currentUser, messaging]);

  // Realtime subscription — receive other party's messages live.
  useEffect(() => {
    if (!currentUser) return;
    const unsub = messaging.subscribeToMessages(conversationID, (m) => {
      // Avoid duplicating our own optimistic insert.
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

  return { conversation, messages, input, setInput, send, showPrompts, prompts };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/features/conversations/useChat.ts
git commit -m "refactor: useChat subscribes to realtime messages"
```

---

## Task 21 — Delete Mock Files

**Files:**
- Delete: `src/services/mockAuth.ts`
- Delete: `src/services/mockMatching.ts`
- Delete: `src/services/mockMessaging.ts`
- Delete: `src/services/mockData.ts`

- [ ] **Step 1: Delete the files**

```bash
cd arete_rn
rm src/services/mockAuth.ts src/services/mockMatching.ts src/services/mockMessaging.ts src/services/mockData.ts
```

(On Windows PowerShell: `Remove-Item src/services/mockAuth.ts, src/services/mockMatching.ts, src/services/mockMessaging.ts, src/services/mockData.ts`)

- [ ] **Step 2: Search for leftover imports**

```bash
git grep -n "mockData\|MockAuth\|MockMatching\|MockMessaging" -- ':!docs/'
```

Expected: no results. If anything matches, fix that file to remove the import / reference.

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

Expected: `EXIT=0` (no errors). If there are errors, fix them — likely just leftover imports.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: delete mock service implementations"
```

---

## Task 22 — End-to-End Test on Expo Go

- [ ] **Step 1: Start the dev server**

```bash
cd arete_rn
npm start
```

Scan the QR with Expo Go on your iPhone.

- [ ] **Step 2: First sign-in**

App should land on the sign-in screen. Enter your email → "Send code." Check your inbox (within 30 sec) for an email from Supabase with a 6-digit code. Paste the code → "Verify."

Expected: redirected to onboarding/welcome (you have no profile yet).

- [ ] **Step 3: Complete onboarding**

Go through all 6 steps. On the Name step, add 1–2 photos from your camera roll. Submit.

Expected: After ~5 seconds (upload + insert), you land on Discover. You see 6 seed users (Sam, Riley, Morgan, Casey, Drew, Taylor) in the deck.

- [ ] **Step 4: Verify in Supabase dashboard**

Open the Supabase dashboard → Table Editor → `profiles`. You should see your new row with your name, bio, and `photo_urls` (array of `https://...supabase.co/.../profile-photos/{your-uuid}/...jpg`).

Open Storage → `profile-photos` bucket → there's a folder named with your uuid containing your uploaded images.

- [ ] **Step 5: Test swiping**

Right-swipe one of the seed users. The candidate doesn't have an auth account so no mutual match will fire — but the swipe should be recorded in Supabase. Check Table Editor → `swipes` → there's your row.

Left-swipe another. Verify in `swipes`.

- [ ] **Step 6: Test two-user matching**

Get a friend (or use a second email of yours) to install Expo Go, scan the same QR, sign up with a different email, complete onboarding. Now you should see each other in your respective decks.

Both of you right-swipe each other → mutual match → match overlay fires → check Table Editor → `matches` has the new row, `conversations` has a new row with `assigned_prompts`, and your Connections tab on both phones shows the chat.

Open the chat from both phones. Send messages back and forth. **Realtime check:** messages from the other person should appear within ~1 sec without reloading.

- [ ] **Step 7: Test the cap**

If you can get to 3 mutual matches, the right-swipe should silently no-op and the cap banner should appear. Also verify the `weekly_match_count` in your `profiles` row is 3.

- [ ] **Step 8: If anything fails**

Note exactly where it broke and paste the error message. Common issues:
- **"relation public.profiles does not exist"** — SQL didn't run; rerun Task 2.
- **"new row violates row-level security policy"** — RLS issue; check that the `id = auth.uid()` policy on profiles is in place from Task 3.
- **Photos don't upload** — check storage bucket exists and is public; check storage policies from Task 5.
- **No magic-link email arrives** — check spam folder; verify email auth is enabled in Authentication → Providers.

---

## Task 23 — Update README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Replace `## Mock data` section**

Find the `## Mock data` section in `README.md` and replace it with:

```markdown
## Backend (Supabase)

The app uses Supabase for auth, database, file storage, and realtime. You need a `.env` file with:

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

The `.env.example` shows the expected format.

Database schema, RLS policies, and stored functions live in `supabase/*.sql`. To recreate the backend from scratch, paste each `.sql` file (in numeric order) into the Supabase SQL Editor.

Six placeholder profiles (Sam, Riley, Morgan, Casey, Drew, Taylor) are seeded so the deck isn't empty on day 1. They can't sign in or respond to right-swipes; remove via `delete from profiles where id like '%-%-%-%-1%'` once you have real users.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: update README for Supabase backend"
```

---

## What's Done When This Plan Completes

- [ ] You can sign in with email magic-link OTP from any device
- [ ] Your profile + photos persist across reloads, app closes, and devices
- [ ] You and a friend on separate phones can match and chat in realtime
- [ ] The 3-match cap is enforced server-side and can't be cheated
- [ ] Storage is RLS-protected: nobody can read your swipes or messages
- [ ] Mock code is fully removed; one source of truth (Supabase)
- [ ] You're ready to take the next step: EAS Build → TestFlight → App Store
