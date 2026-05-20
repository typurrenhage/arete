-- Update block_user to also delete swipes between the two parties, so unblocking
-- gives a clean slate (neither party is excluded from the other's deck by old swipes).
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  pair_a uuid;
  pair_b uuid;
begin
  if me is null then raise exception 'Not authenticated'; end if;
  if target = me then raise exception 'Cannot block yourself'; end if;

  -- Insert the block (no-op if already blocked).
  insert into public.blocks (blocker_id, blocked_id) values (me, target)
    on conflict (blocker_id, blocked_id) do nothing;

  -- Delete the conversation(s) between the two, which cascades to matches and messages.
  if me < target then pair_a := me; pair_b := target;
  else pair_a := target; pair_b := me; end if;

  delete from public.conversations
   where id in (
     select conversation_id from public.matches
      where user_a_id = pair_a and user_b_id = pair_b
   );

  -- Delete any swipes between the two parties so unblocking later starts fresh.
  delete from public.swipes
   where (swiper_id = me and target_id = target)
      or (swiper_id = target and target_id = me);
end;
$$;

-- unblock_user: deletes the block AND cleans up any leftover swipes (covers legacy
-- state from before block_user was updated to nuke swipes). After this resolves, both
-- users are eligible to appear in each other's decks again and must re-mutual-swipe
-- to chat.
create or replace function public.unblock_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Not authenticated'; end if;

  delete from public.blocks
   where blocker_id = me and blocked_id = target;

  -- Clean up leftover swipes from before this fix existed.
  delete from public.swipes
   where (swiper_id = me and target_id = target)
      or (swiper_id = target and target_id = me);
end;
$$;

grant execute on function public.unblock_user(uuid) to authenticated;
