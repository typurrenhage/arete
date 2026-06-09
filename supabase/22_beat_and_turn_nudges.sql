-- 22_beat_and_turn_nudges.sql
-- Calm, event-based nudges. Reuses public.send_expo_push (migration 08).

-- (1) When the weekly prompt rotates, tell people in at least one match that this
-- week's question is live. Redefines rotate_standing_question (from migration 19)
-- to append the push.
create or replace function public.rotate_standing_question()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cur_created timestamptz;
  next_id uuid;
  next_text text;
  recipient uuid;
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

  select text into next_text from public.standing_questions where id = next_id;

  -- Notify everyone who is in at least one match. distinct keeps it one push per user.
  for recipient in
    select distinct uid from (
      select user_a_id as uid from public.matches
      union
      select user_b_id as uid from public.matches
    ) u
  loop
    perform public.send_expo_push(
      recipient,
      'This week''s question',
      next_text,
      jsonb_build_object('type', 'beat')
    );
  end loop;
end;
$$;

-- (2) Your-turn reminder: once, ~24h after the partner's last message if still
-- unanswered. The 24-25h window means an hourly cron sends exactly once.
create or replace function public.send_your_turn_nudges()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  recipient uuid;
  sender_name text;
begin
  for rec in
    select c.id as conversation_id, c.last_message_sender_id, c.last_message_timestamp,
           m.user_a_id, m.user_b_id
      from public.conversations c
      join public.matches m on m.conversation_id = c.id
     where c.last_message_sender_id is not null
       and c.last_message_timestamp <  now() - interval '24 hours'
       and c.last_message_timestamp >= now() - interval '25 hours'
  loop
    recipient := case when rec.user_a_id = rec.last_message_sender_id
                      then rec.user_b_id else rec.user_a_id end;
    select name into sender_name from public.profiles where id = rec.last_message_sender_id;
    perform public.send_expo_push(
      recipient,
      coalesce(sender_name, 'Your connection'),
      'It''s your turn to reply',
      jsonb_build_object('type', 'your_turn', 'conversation_id', rec.conversation_id)
    );
  end loop;
end;
$$;

-- Your-turn reminder cron is intentionally NOT scheduled here. Enable it after
-- testing send_your_turn_nudges() manually:
--   select cron.schedule('your-turn-nudges', '0 * * * *',
--     $$ select public.send_your_turn_nudges(); $$);
