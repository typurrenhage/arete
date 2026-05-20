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
