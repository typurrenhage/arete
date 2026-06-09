-- 23_meet_intents.sql
-- "Graduate" a warm connection to a real meet/call via a mutual, face-saving opt-in.
-- Mirrors the per-participant seen_at / unlock_answer column pattern on matches.
alter table public.matches
  add column if not exists user_a_meet_at timestamptz,
  add column if not exists user_b_meet_at timestamptz;

-- Participants can already UPDATE their own match row (migration 18), so these new
-- columns are covered by the existing matches_update policy. No new policy needed.

-- Push BOTH parties when the connection becomes mutually interested in meeting
-- (i.e. the row transitions into the both-set state on this update). Fires once.
create or replace function public.on_meet_mutual_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  name_a text;
  name_b text;
begin
  if new.user_a_meet_at is not null and new.user_b_meet_at is not null
     and (old.user_a_meet_at is null or old.user_b_meet_at is null) then
    select name into name_a from public.profiles where id = new.user_a_id;
    select name into name_b from public.profiles where id = new.user_b_id;
    perform public.send_expo_push(
      new.user_a_id,
      'You both want to meet',
      coalesce(name_b, 'Your connection') || ' is up for meeting too',
      jsonb_build_object('type', 'meet', 'conversation_id', new.conversation_id)
    );
    perform public.send_expo_push(
      new.user_b_id,
      'You both want to meet',
      coalesce(name_a, 'Your connection') || ' is up for meeting too',
      jsonb_build_object('type', 'meet', 'conversation_id', new.conversation_id)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_meet_mutual_push on public.matches;
create trigger trg_meet_mutual_push
after update on public.matches
for each row execute function public.on_meet_mutual_push();

-- Realtime so the reveal appears live for both. Guarded in case matches is already
-- a member of the publication (it is, for the connections-tab match listener).
do $$
begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null;
end $$;
