-- 17_redesign_reset_and_standing_question.sql
-- Adds standing_questions table, saved_answer fields on profiles, unlock-answer +
-- seen-timestamp fields on matches, then wipes all match/conversation/message/swipe
-- state so every existing flow starts fresh against the new schema.

-- 1) Standing questions: pool of global prompts. Exactly one row has active = true.
create table public.standing_questions (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  created_at timestamptz not null default now(),
  active boolean not null default false
);

-- Enforce "at most one active question" via partial unique index.
create unique index standing_questions_one_active_idx
  on public.standing_questions ((true)) where active;

-- Seed: the v1 standing question.
insert into public.standing_questions (text, active) values
  ('What problem are you most obsessed with right now?', true);

-- 2) profiles: saved answer + FK to the question version it was written against.
alter table public.profiles
  add column saved_answer text,
  add column saved_answer_question_id uuid references public.standing_questions(id);

alter table public.profiles
  add constraint saved_answer_length
  check (saved_answer is null or char_length(saved_answer) <= 280);

-- 3) matches: each participant's unlock answer + seen timestamp.
alter table public.matches
  add column user_a_unlock_answer text,
  add column user_b_unlock_answer text,
  add column user_a_seen_at timestamptz,
  add column user_b_seen_at timestamptz;

-- 4) Wipe interaction state. Profiles/blocks/reports preserved.
delete from public.messages;
delete from public.conversations;
delete from public.matches;
delete from public.swipes;

update public.profiles
   set weekly_match_count = 0
 where weekly_match_count <> 0;

-- 5) RLS additions: anyone authenticated can read standing_questions; only service
-- role can write. Add to the existing RLS scheme rather than disabling RLS.
alter table public.standing_questions enable row level security;

create policy standing_questions_read_all
  on public.standing_questions
  for select
  to authenticated
  using (true);

grant select on public.standing_questions to authenticated;

-- profiles.saved_answer column is covered by the existing profiles RLS — users can
-- already update their own row. No new policy needed.

-- matches.user_*_unlock_answer + *_seen_at columns are covered by existing matches
-- RLS — both participants can read/update the match row. No new policy needed.
