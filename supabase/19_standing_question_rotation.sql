-- 19_standing_question_rotation.sql
-- Grows the standing_questions pool and adds weekly rotation so the active row
-- (the "current conversation prompt") cycles on a set cadence. One active row is
-- still enforced by standing_questions_one_active_idx (from migration 17).

-- Seed additional prompts (active = false; the partial unique index only constrains
-- active = true rows, so multiple inactive rows are fine).
insert into public.standing_questions (text, active) values
  ('What are you building or working on right now?', false),
  ('What problem can you not stop thinking about this week?', false),
  ('What''s a belief you hold that most people in your field would push back on?', false),
  ('What would you work on if you knew it couldn''t fail?', false),
  ('What are you trying to figure out right now?', false);

-- Rotate the active question to the next one by created_at, wrapping to the earliest.
-- Two separate UPDATEs each satisfy the one-active partial unique index.
create or replace function public.rotate_standing_question()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cur_created timestamptz;
  next_id uuid;
begin
  select created_at into cur_created from public.standing_questions where active limit 1;

  select id into next_id
    from public.standing_questions
   where created_at > coalesce(cur_created, '-infinity'::timestamptz)
   order by created_at asc
   limit 1;

  if next_id is null then
    select id into next_id from public.standing_questions order by created_at asc limit 1;
  end if;

  update public.standing_questions set active = false where active;
  update public.standing_questions set active = true where id = next_id;
end;
$$;

-- Weekly rotation (Wednesdays 19:00 UTC, matching the match-cap reset cadence).
-- Prerequisite: pg_cron extension enabled (already enabled for migration 10).
do $$
begin
  perform cron.unschedule('weekly-standing-question-rotate');
exception when others then
  null;
end $$;

select cron.schedule(
  'weekly-standing-question-rotate',
  '0 19 * * 3',
  $$ select public.rotate_standing_question(); $$
);
